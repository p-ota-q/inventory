# SMS の認証コードを E2E で受け取る

> - **結論**: 登録の 1 本だけ Custom SMS sender でコードを受け取り、ほかのテストは確認済みの利用者から始める。
> - **読むとき**: Cognito が送る SMS のコードを、E2E でどう扱うか選ぶとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

Cognito の SMS のコードを E2E で扱う案を並べ、自分の環境に合うものをチェックリストで選びます。
会員登録を最後まで通す作り方は [会員登録の E2E を実際の AWS で通す](signup-e2e-on-aws.md) にあります。

> **考察（推測を含む）**。
> 根拠の事実: [SMS の認証コードをテストする仕組み（事実）](../facts/sms-code-testing.md)、[会員登録の E2E に使う AWS の部品（事実）](../facts/aws-signup-e2e-services.md)
> 書いた日: 2026-12-21（4 つの案とチェックリストは 2027-01-02。同じ日に、2 つの文書にあった内容をここにまとめた）

## まとめ

- **会員登録の 1 本**: 案 1。
  Custom SMS sender が、決めた番号のコードだけをテストの読める所に置く
- **登録を確かめないテスト**: 案 3。
  確認済みの利用者を先に用意し、コードを通さない
- **本物の配送**: 案 2。
  リリースの前に、人が自分の端末で 1 回受ける
- **案 4 の AWS Emulator は補助**: 登録の API を MR で速く試す
- **番号**: 日本には架空用の番号が見つからない。
  自分の組織が契約している番号を使う
- **置き場**: Runner に読むロールを渡せるなら DynamoDB、渡せないなら Mailpit か読み取り API
- **本番には付けない**: Custom SMS sender は、そのプールのすべての SMS に効く

---

## 1. 選び方

```mermaid
flowchart TB
  Q1{"コードを入れる画面を<br/>確かめたいか"}
  Q1 -->|"いいえ"| P3["案 3<br/>利用者を用意する"]
  Q1 -->|"はい"| Q2{"テスト専用のプールに<br/>トリガーを付けられるか"}
  Q2 -->|"いいえ"| M["案 3 と、人の手での確認"]
  Q2 -->|"はい"| Q3{"Runner に読む<br/>ロールを渡せるか"}
  Q3 -->|"はい"| D["案 1<br/>DynamoDB に置く"]
  Q3 -->|"いいえ"| E["案 1<br/>Mailpit か読み取り API"]
```

細かい条件は [9 章のチェックリスト](#9-自分の環境でできるかのチェックリスト) で確かめます。

---

## 2. 案を比べる

| 見る点 | 1. 横取り | 2. 実番号 | 3. Admin API | 4. Emulator |
|---|---|---|---|---|
| コード入力の画面 | ○ | ○ | × | △ |
| 本物の SMS の配送 | × | ○ | × | × |
| 自動で回す | ○ | △ | ○ | ○ |
| 並列 | 番号の数まで | × | ○ | ○ |
| 導入の手間 | 中 | 小〜大 | 小 | 中 |
| AWS アカウント | 要る | 要る | 要る | 要らない |

案 1 と案 3 は、SMS を送らないので SMS の料金がかかりません。
案 2 は、AWS の SMS の料金に、端末や受信用のサービスの月額が足されます。

### Cognito では使えないもの

- **固定の番号とコード**: Firebase・Clerk・Supabase にはあるが、Cognito では見つからなかった（[一覧](../facts/sms-code-testing.md#6-ほかのサービスのテスト用の番号)）。
  コードは Cognito が作るので、テストの側で決められない
- **AWS の SMS シミュレーター**: コードを読めない。
  分かるのは、送れたかどうかのイベントだけ。
  送る側の設定（ロール・外部 ID・発信元）を、キャリアに出さずに確かめるのには使える。
  宛先は国ごとに数個なので、利用者ごとに番号を分けられない。
  Runner がイベントを読むなら、そのための権限か API も要る

### SMS をやめる

- AWS は、SMS での認証を安全の面で勧めておらず、TOTP の MFA を勧めている
- TOTP は、登録の時の秘密の値からテストの中でコードを計算できる
- パスキーは、Playwright の仮想認証器で試せる（[パスキーにしたら](cognito-email-link-e2e.md#8-パスキーにしたら)）
- SMS を本番で使うかが未定なら、SMS の部品は増やさない。
  案 3 で飛ばし、試すときだけ E2E のプールに案 1 を付ける

---

## 3. 使う番号

日本には、予約されたテスト用の番号が見つかりません。
形だけ正しい番号を適当に作ると、実在する人の番号に当たることがあります。

| アプリが受け付ける番号 | 使う番号 |
|---|---|
| 日本の番号だけ | 自分の組織が契約している番号 |
| 海外の番号も通る | 米国の架空の枠（555-0100〜0199） |

- **自分の組織の番号は、並列の数だけ用意する**。
  万一送られても、受けるのは自分たちになる
- 番号の一覧はリポジトリに書かず、CI の変数と関数の環境変数に置く
- 用意できない間は、Protect の設定で日本宛てを止め、確認する人の番号だけを例外で通す
- **まだ割り当てられていない番号も、安全とは言えない**。
  この先、だれかの番号になりうる
- 入力の検査を、テストの環境だけゆるめない。
  本番と違う動きを確かめることになる
- **番号は `parallelIndex` で割り当てる**。
  `workerIndex` は、ワーカーが作り直されるたびに増え、用意した数を超える（[Playwright の並列](https://playwright.dev/docs/test-parallel)）

架空の枠の一覧と出典は [予約された電話番号](../facts/sms-code-testing.md#4-予約された電話番号) にあります。

---

## 4. 案 1: SMS を横取りする

Cognito は SMS を送る代わりに、暗号化したコードを Lambda に渡します。
Lambda が KMS の鍵で復号し、テストが読める所に短い時間だけ置きます。
置き場の選び方は[下](#コードの置き場を選ぶ)にあります。

- **向く場面**: コードを入れる画面まで、毎回自動で通したい。
  テスト専用のプールがある
- **向かない場面**: 本番や、ほかの人が本物の SMS を受けるプールしかない。
  SMS の配送や、発信元の設定を確かめたい
- **前提条件**: 対称の KMS 鍵・Lambda・コードの置き場。
  プールを変えるロールに `kms:CreateGrant`、関数に `kms:Decrypt`
- **導入の手間**: 中（[SMS の送信者だけで 2〜3 人日の目安](e2e-playbook.md#会員登録)）。
  コンソールでは付けられず、CloudFormation・CLI・SDK で付ける

**架空の番号で試せるのは、関数が送らないからです。**
番号そのものが安全になるわけではありません。
プールに SMS の設定があれば、トリガーが外れた後は Cognito が本物の SMS を送ります。

- テスト専用のプールなら、関数は決めた番号のコードだけを置き、ほかは送らずに失敗させる。
  ほかの人も使うプールなら、[番号とメールで送り分ける形](signup-e2e-on-aws.md#送り先の決め方)にする
- 番号の選び方は [3 章](#3-使う番号) にある
- 保険として、開発環境の Protect の設定で日本宛ての SMS を止める

### コードの置き場を選ぶ

| 置き場 | 向く場面 | Runner に渡すもの |
|---|---|---|
| DynamoDB の表 | Runner に読むロールを渡せる | `dynamodb:Query` |
| VPC の Mailpit | メールも Mailpit で読む | Basic 認証のパスワード |
| 表と読み取り API | AWS の権限を渡せない | API キー |
| SNS からメール | 人が文面を目で見る | なし |

- **DynamoDB**: 会員登録を実際の AWS で通すときの形。
  コードは [会員登録の E2E](signup-e2e-on-aws.md#3-sms-コードだけを受け取る) にある
- **Mailpit**: 作り方は [5 章](#5-mailpit-に送る形)。
  部品が増えるので、メールで使わないなら選ばない
- **表と読み取り API**: [メールの A4](cognito-email-link-e2e.md#a4-送信者--表--読み取り-api) と同じ形で作れる
- **SNS からメール**: AWS の[公式のサンプル](https://github.com/aws-samples/amazon-cognito-user-pool-development-and-testing-with-sms-redirected-to-email)の形。
  全部のコードが同じ購読先に集まるので、並列の E2E には向かない

### トリガーはプール全体に効く

- **そのプールのすべての SMS が関数に回る**。
  登録・再送・パスワードの再設定・属性の確認・MFA・招待が対象
- アプリクライアントや利用者ごとに分ける設定は、公式の文書に見当たらない。
  分けるなら、関数の中で番号を見るか、プールを分ける
- 同じプールを使うほかの人には、関数が送らない限り SMS が届かない

### 本番の前に外す

AWS の公式のサンプルも、本番で使う前にトリガーを外すよう求めています。
いちばん安全なのは、**本番のプールには初めから付けない**ことです（[開発環境だけに置く](signup-e2e-on-aws.md#7-開発環境だけに置く)）。
同じプールを本番に使うなら、次の順で外します。

1. 今のプールの設定を `describe-user-pool` で控える
2. `UpdateUserPool` で、`CustomSMSSender` だけを除き、**ほかの設定は全部渡す**。
   渡さなかった設定は既定値に戻る
3. 変更が全部のリクエストに効くまで、最大 70 秒待つ
4. `LambdaConfig` に `CustomSMSSender` が無いことを確かめる
5. 自分の端末で、本物の SMS を 1 回受ける
6. 置き場に残ったコードと、テストの利用者を消す

`CustomEmailSender` も使っているなら、KMS の鍵は共通なので残します。

### コードの置き場の権限

置き場を読める人は、その番号の登録を完了でき、SMS の MFA も通せます。
**パスワードと同じ扱い**にします。

- **書く**: 関数だけ（DynamoDB なら `dynamodb:PutItem`）
- **読む**: E2E の Runner だけ（DynamoDB なら `dynamodb:Query`）。
  開発者に広く読ませない
- **短くする**: TTL を付ける。
  TTL は数日遅れるので、読む側で作った時刻も見る
- **漏らさない**: コードと番号を、関数のログ・Playwright のトレース・CI のログに残さない
- **E2E 以外のコードは置かない**: 番号の一覧に無ければ、書く前に止める

出典: [Custom SMS sender](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-sms-sender.html)、[Custom sender](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-sender-triggers.html)、[トリガーの一覧](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools-working-with-lambda-triggers.html)

---

## 5. Mailpit に送る形

Custom SMS sender が、E2E の環境だけ SMS の本文を Mailpit へメールとして送る。
[Cognito のメールのリンクを E2E で読む](cognito-email-link-e2e.md)で Mailpit を置いたなら、それに相乗りする。

```mermaid
sequenceDiagram
  participant P as Playwright（Runner）
  participant C as Cognito
  participant L as SMS 送信者の Lambda
  participant M as Mailpit（VPC）
  P->>C: 画面で電話番号を登録
  C->>L: CustomSMSSender_SignUp
  L->>L: KMS で復号
  L->>M: sms+番号@example.com へ SMTP
  P->>M: 宛先で検索（Basic 認証）
  M-->>P: 本文（コード）
  P->>C: 画面でコードを入れる
```

### 宛先の決め方

- **宛先**: `sms+<E.164 から + を除いた番号>@example.com`。
  例: `+12015550123` なら `sms+12015550123@example.com`
- **件名**: `triggerSource` をそのまま入れる。
  再送や MFA を見分けやすい
- **本文**: SMS の文面をそのまま `text/plain` で入れる
- **Mailpit の設定**: [Mailpit の設定](cognito-email-link-e2e.md#mailpit-の設定)の `MP_SMTP_ALLOWED_RECIPIENTS`（`@example\.com$`）のままで受けられる

### 送信者の Lambda

[メールの送信者](cognito-email-link-e2e.md#送信者の-lambda-の切り替え)と同じ形にする。
下は形を示す例で、試していない。

```ts
// infra/custom-sms-sender/handler.ts（例）
import {
  buildClient, CommitmentPolicy, KmsKeyringNode,
} from '@aws-crypto/client-node';
import type { CustomSMSSenderTriggerHandler } from 'aws-lambda';
import { sendWithEum, sendWithSmtp } from './transports';
import { renderSms } from './templates';

const { decrypt } = buildClient(
  CommitmentPolicy.REQUIRE_ENCRYPT_ALLOW_DECRYPT,
);
const keyring = new KmsKeyringNode({ keyIds: [process.env.KEY_ARN!] });

const TRANSPORT = process.env.SMS_TRANSPORT ?? 'eum'; // eum | smtp
const STAGE = process.env.STAGE!;                     // prod | stg | e2e
// テストで使ってよい番号（米国の架空の枠 555-01XX）
const TEST_NUMBER = /^\+1\d{3}55501\d{2}$/;

// 本番で SMTP に切り替わっていたら、起動の時点で止める
if (STAGE === 'prod' && TRANSPORT !== 'eum') {
  throw new Error('本番は End User Messaging でしか送らない');
}

export const handler: CustomSMSSenderTriggerHandler = async (event) => {
  const phone = event.request.userAttributes.phone_number;
  const code = event.request.code
    ? (await decrypt(keyring, Buffer.from(event.request.code, 'base64')))
        .plaintext.toString()
    : null;
  const text = renderSms(event.triggerSource, { code, user: event.userName });

  if (TRANSPORT === 'smtp') {
    // 架空の枠の番号でなければ、Mailpit にも送らない
    if (!TEST_NUMBER.test(phone)) {
      throw new Error('テストの番号ではない');
    }
    await sendWithSmtp(process.env.SMTP_HOST!, {
      to: `sms+${phone.slice(1)}@example.com`,
      subject: event.triggerSource,
      text,
    });
  } else {
    await sendWithEum({ to: phone, text });
  }
};
```

- **鍵は 1 つ**: `KMSKeyID` はメールと共有なので、鍵とその権限はメールの送信者と同じものを使う
- **本番の送信も自分で持つ**: 本番の `sendWithEum` は `SendTextMessage` を呼ぶ。
  関数のロールに `sms-voice:SendTextMessage` を付け、発信元・国ごとの規制も自分で扱う
- **ログに番号とコードを出さない**: AWS の例と同じく、出すなら伏せる

### Playwright のヘルパー

[メールを読む `Inbox`](cognito-email-link-e2e.md#受信箱を隠す) をそのまま使い、SMS 用の薄い関数を足す。

```ts
// tests/e2e/support/sms.ts
import type { Inbox } from './inbox';

// E.164 の番号を、Mailpit で受ける宛先に変える
export function smsAddress(phone: string): string {
  if (!/^\+\d{8,15}$/.test(phone)) {
    throw new Error(`E.164 ではない: ${phone}`);
  }
  return `sms+${phone.slice(1)}@example.com`;
}

// 並列のワーカーごとに、架空の枠の中で番号を分ける
export function fictionalPhone(parallelIndex: number): string {
  const tail = String(parallelIndex % 100).padStart(2, '0');
  return `+120155501${tail}`;
}

// 届いた SMS から、6 桁のコードを取り出す
export async function waitForSmsCode(
  inbox: Inbox,
  phone: string,
  opts: { subject?: string; timeoutMs?: number } = {},
): Promise<string> {
  const mail = await inbox.waitForMail(smsAddress(phone), opts);
  const m = mail.text.match(/\b(\d{6})\b/);
  if (!m) throw new Error(`SMS にコードが無い: ${phone}`);
  return m[1];
}
```

```ts
// tests/e2e/signup-phone.spec.ts（抜粋）
test('SMS のコードで電話番号を確かめる', async ({ page }, testInfo) => {
  const phone = fictionalPhone(testInfo.parallelIndex);
  await inbox.clear(smsAddress(phone)); // 前の実行の SMS を消す
  await page.goto('/signup');
  // …電話番号を入れて送る…

  const code = await waitForSmsCode(inbox, phone, {
    subject: 'CustomSMSSender_SignUp',
  });
  await page.getByLabel('確認コード').fill(code);
  await expect(page.getByText('電話番号を確認しました')).toBeVisible();
});
```

- **番号は 100 個しかない**: 架空の枠は市外局番ごとに 100 個。
  `parallelIndex` でワーカーごとに分け、テストの前に受信箱を消す
- **同じ番号を何度も使う**: 電話番号をサインインの別名にして pre sign-up で自動確認すると、同じ番号の別名は新しいユーザーへ移る（pre sign-up の文書）。
  別名にするなら、テストの後にユーザーを消す
- **コードの形**: 6 桁は例。
  文面のテンプレートに合わせる

### Mailpit に送る形の長所と短所

**長所**

- メールと同じ Mailpit・VPC・パスワードで済み、部品が増えない
- テストは `Inbox` だけを知る。
  メールでも SMS でも、待つ・消す・探すが同じ
- Runner は AWS の権限を持たない
- 本番の SMS の設定（サンドボックス・発信元）を待たずに、画面の流れを試せる

**短所**

- **SMS らしさは確かめない**: 文字数（140 字）・文字コード・届くまでの時間・国ごとの規制
- **Cognito の SMS の設定を通らない**: ロール・外部 ID・発信元の誤りは見つからない
- **本番も自分で送る**: CustomSMSSender を本番でも使うなら、SMS の送信を全部持つ

---

## 6. 案 2: 実番号で受ける

SMS のサンドボックスにいる間、確認済みの番号 **10 件まで**に本物の SMS を送れます。

- **向く場面**: リリースの前に、文面・発信元・配送を人が確かめる
- **向かない場面**: 毎回の E2E。
  並列に動かすテストや、回数の多いテスト
- **前提条件**: SMS を受けられる実番号と、発信元。
  番号の確認には、その端末に届いたコードが要る
- **導入の手間**: 人が読むなら小、自動で読むなら大

**コードを読む手段は、別に用意します。**
サンドボックスは宛先を絞るだけで、届いた SMS を読む API はありません。
端末を人が見るか、SMS を受けて API で読ませる外部のサービスを使います。
外部のサービスは、日本の番号で受けられるかを先に確かめます（[各サービスの番号と料金](../facts/sms-code-testing.md#7-受信用の実番号サービス)）。

リスクと上限:

- **月 1 USD まで**。
  日本宛ては 1 パート 0.07451 USD なので、月に 13 通ほどで止まる（計算による目安）
- **番号は入れ替えにくい**。
  足してから 24 時間は消せず、確認のたびに本物の端末でコードを受ける。
  CI で使い捨ての番号を毎回作る使い方はできない
- **サンドボックスはリージョンごと**。
  同じリージョンで本番の SMS を使っているアカウントなら、もう抜けていて、宛先は絞られない
- **Cognito は、サンドボックスでは利用者へ送れないと書かれている**。
  同じページに、確認済みの番号 10 件までは送れるともある。
  使う前に、自分のプールで 1 回送って確かめる
- **受信用のサービスは月額がかかる**。
  番号の数がプランで決まり、並列の数も縛られる
- 本物の配送まで自動で確かめるなら、受信用のサービスで、夜に 1 本だけにする
- 個人の端末を使うと、その人の都合で止まり、番号という個人情報も扱うことになる

出典: [サンドボックス](https://docs.aws.amazon.com/sms-voice/latest/userguide/sandbox.html)、[宛先の確認](https://docs.aws.amazon.com/sms-voice/latest/userguide/verify-destination-phone-number.html)、[Cognito の SMS の設定](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-sms-settings.html)

---

## 7. 案 3: 確認済みの利用者を用意する

コードを通さず、確認済みの利用者を API で作ります。

1. `AdminCreateUser` を `MessageAction: SUPPRESS` で呼び、案内を送らずに作る。
   `phone_number` と一緒に `phone_number_verified: true` を渡す
2. `AdminSetUserPassword` を `Permanent: true` で呼び、すぐサインインできる状態にする

- **向く場面**: ログインした後の機能のテスト。
  登録は前提で、確かめたいことではない
- **向かない場面**: 会員登録そのもののテスト。
  **コードを入れる画面は試せない**
- **前提条件**: 呼ぶ側に、Cognito の管理の IAM 権限
- **導入の手間**: 小

気をつけること:

- **強い権限を Runner に渡すことになる**。
  テスト用のプールの ARN と、使う操作だけに絞る。
  渡せないなら、AWS の中のジョブで先に作っておく
- **`AdminConfirmSignUp` だけでは、電話番号は確認済みにならない**（AWS Emulator で試した結果。公式の文書には書かれていない）。
  必要なら `AdminUpdateUserAttributes` で `phone_number_verified` も `true` にする
- **SMS の MFA が必須のプールでは足りない**。
  サインインのたびにコードが要るので、案 1 と組み合わせる
- **アプリの側の登録の処理を飛ばす**。
  自分たちのデータベースに作る行も、別に用意する
- **番号の別名が移ることがある**。
  `ForceAliasCreation` を `true` にすると、同じ番号を持つ人から別名が外れる

出典: [AdminCreateUser](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AdminCreateUser.html)、[AdminSetUserPassword](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AdminSetUserPassword.html)、[AdminConfirmSignUp](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AdminConfirmSignUp.html)、[AdminUpdateUserAttributes](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AdminUpdateUserAttributes.html)

管理用 API を Runner に渡せないときは、pre sign-up トリガーの `autoVerifyPhone` でも飛ばせます。
Runner の権限は要りません（[テスト用のプールだけ自動確認](test-state-and-cleanup.md#c-テスト用のプールだけ自動確認)）。

---

## 8. 案 4: AWS Emulator で試す

AWS が配っている、手元や CI で動く AWS の API の代わりです。

- **向く場面**: AWS アカウントを待たずに始める。
  登録の API と、間違ったコードの分岐を MR ごとに速く試す
- **向かない場面**: 権限・配送・本番の設定の確認
- **前提条件**: Linux か Docker。
  アプリが、Cognito の接続先と CA を環境ごとに変えられること
- **導入の手間**: 中。
  プール・鍵・関数を、起動のたびに作る

2027-01-02 に版 1.0.1538 で試した結果です（[詳しい結果](../facts/aws-signup-e2e-services.md#登録のコードを通した結果)）。

- **トリガーが無いと、コードを読む所が見つからない**。
  `SignUp` は成功するが、応答にも起動のログにもコードは出なかった。
  Emulator でも案 1 と同じ横取りが要る
- **[会員登録の E2E](signup-e2e-on-aws.md#コード) の関数は、そのままでは動かなかった**。
  Node.js の関数の中で、AWS Encryption SDK が読み込めない
- **暗号文のまま置き、関数の外で復号すると通った**。
  取り出したコードで `ConfirmSignUp` が成功し、電話番号も確認済みになった

この回り道は Emulator だけにします。
本物の AWS で同じことをすると、Runner に `kms:Decrypt` を渡すことになります。

出典: [ガイド](https://docs.aws.amazon.com/emulator/latest/userguide/what-is-service.html)、[安全](https://docs.aws.amazon.com/emulator/latest/userguide/security.html)、[Linux での始め方](https://docs.aws.amazon.com/emulator/latest/userguide/getting-started-linux.html)

---

## 9. 自分の環境でできるかのチェックリスト

先に前提をそろえ、次に使いたい案の項目を見ます。
案の項目に、満たせないものが残ったら、その下の「だめなら」に進みます。

### 最初に確かめること

- [ ] 確かめたいのは、コードを入れる画面か、ログインした後の機能か。
  後の機能だけなら、案 3 で足りる
- [ ] SMS を使う場面を全部挙げたか（登録・MFA・パスワードの再設定・招待）
- [ ] アプリの入力の検査は、海外の番号を通すか。
  通さないなら、使ってよい日本の番号を用意できるか
- [ ] AWS アカウントのルールで、テスト用の Lambda・KMS 鍵・コードの置き場を作ってよいか
- [ ] コードを短い時間でも平文で置くことを、セキュリティの担当が認めるか

### 案 1 を使えるか

- [ ] テスト専用のユーザープールがある、または作れる
- [ ] そのプールで、本物の SMS を受けたい人がいない。
  いるなら、関数で送り分ける
- [ ] プールを CloudFormation・CLI・SDK で変えられる
- [ ] プールを変えるロールに `kms:CreateGrant` を付けられる
- [ ] すでに `CustomEmailSender` があるなら、同じ KMS 鍵を使ってよい
- [ ] 置き場を読めるのを、E2E の Runner だけにできる
- [ ] Runner が、長く残るアクセスキーではなく、短い間のロールを借りられる
- [ ] 決めた番号のほかのコードは、置き場に置かないようにできる
- [ ] 本番のプールにトリガーが無いことを、CI かデプロイの後に確かめられる
- [ ] 本物の SMS を確かめる人と時期が決まっている

**だめなら**: プールを分けられないなら案 3。
Runner に AWS の権限を渡せないなら、[Mailpit に送る形](#5-mailpit-に送る形)。

### 案 2 を使えるか

- [ ] アカウントが、そのリージョンでまだサンドボックスにいる
- [ ] 送信に使える発信元がある（日本宛ては送信者 ID かショートコード）
- [ ] 使ってよい実番号があり、確認のコードを受けられる
- [ ] 番号は 10 件、費用は月 1 USD の中に収まる
- [ ] コードを読む手段が決まっている（人が見る・外部のサービス）
- [ ] 外部のサービスにコードを渡してよいか、確かめた

**だめなら**: 自動の E2E は案 1 にし、実番号は人の手での確認だけに使う。

### 案 3 を使えるか

- [ ] コードを入れる画面は、別のテストか人の手で確かめる
- [ ] 管理の権限を、テスト用のプールだけに絞れる
- [ ] プールで SMS の MFA が必須ではない
- [ ] アプリの側の登録のデータも、一緒に用意できる
- [ ] 作った利用者を消す仕組みがある（[片付け](signup-e2e-on-aws.md#6-片付け)）

**だめなら**: 権限を渡せないなら、決まった利用者を AWS の中のジョブで先に作る。

### 案 4 を使えるか

- [ ] 手元と CI で、Linux のパッケージか Docker を動かせる
- [ ] アプリの接続先と CA を、環境ごとに変えられる
- [ ] 使う Cognito の操作が、Emulator で動くことを試した
- [ ] 権限と配送は、実際の AWS で別に確かめる
- [ ] 版を固定し、テレメトリーの扱いを決めた

**だめなら**: Lambda の単体テストと、開発環境での案 1 に絞る。

---

## 10. 導入の前に決めるリスク

| 起きること | 防ぎ方 | 案 |
|---|---|---|
| 知らない人に SMS が届く | 番号の一覧・Protect | 1・2 |
| 本番で SMS が届かない | トリガーの検査・実機で 1 回 | 1 |
| コードを他人に読まれる | 読む権限・TTL・ログ | 1・2 |
| 設定が既定値に戻る | 全部の設定を渡す | 1 |
| 本物の利用者を変えてしまう | プールと操作を絞る | 3 |
| 通ったのに本番で落ちる | 実際の AWS でも試す | 3・4 |

---

## 11. 試して確かめること

文書で確かめられなかったこと。
E2E のプールで 1 回試してから決める。

- Cognito の `phone_number` が、架空の枠の番号（`+1 XXX 555 01XX`・`+44 7700 900XXX`）を受け付けるか
- CustomSMSSender だけを付け、SMS の設定（ロール）を付けないプールで、SMS の確認・MFA・OTP が動くか。
  文書は「すべての SMS が関数に回る」とだけ書いている
- SMS の MFA や OTP を有効にするとき、SMS の設定を求められるか
- LocalStack と cognito-local が、SMS のコードをどう扱うか
- シミュレーターの番号を、Cognito の発信元（`EumsSms` の `OriginationIdentity`）にして送れるか
- シミュレーターへの送信のイベントに本文が入るか（料金は普通の SMS と同じくかかる）
- Mailpit の検索で、`+` を含む宛先（`to:"sms+…"`）が引けるか
- アプリの電話番号の検査（`libphonenumber` など）が、架空の枠の番号を通すか
- Cognito は短い間に同じ宛先へ送るのを止めることがある。
  再送のテストで、どの間隔なら止められないか
- 日本の番号で受けられる受信用の実番号サービスがあるか（Mailosaur の英米加以外の番号は相談）
