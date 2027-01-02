# 会員登録の E2E を実際の AWS で通す

> - **結論**: メールは SES の受信で S3 に置いて読み、SMS は E2E 用の番号だけコードを DynamoDB に置いて読む。
> - **読むとき**: Cognito・SES・SMS を使う会員登録を、開発環境で最後まで自動で通したいとき。
>   SMS のコードの受け取り方を、自分の環境に合わせて選びたいとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

会員登録の画面から完了メールまでを、モックを使わずに 1 本の E2E で通すための作り方です。
E2E 全体の進め方は [E2E テストの進め方](e2e-playbook.md) にあります。

> **考察（推測を含む）**。
> 根拠の事実: [会員登録の E2E に使う AWS の部品（事実）](../facts/aws-signup-e2e-services.md)
> コードは、型の検査と、送り先を決める関数の単体テストまで済ませた。
> トリガーの呼ばれ方は AWS Emulator で試した。
> 実際の AWS では動かしていない。
> 書いた日: 2026-12-31（11・12 章は 2027-01-02）

## まとめ

- **メールは本物の配送を通す**: E2E 用のサブドメイン宛てを SES で受け、S3 に置いて読む。
  Custom message も、Rails の送信も変えない
- **SMS は届く手前で受け取る**: 日本にはテスト用の番号が無い。
  Custom SMS sender が、E2E 用の番号のコードだけを DynamoDB に置く
- **ほかの受け取り方もある**: 4 つの案の向き・不向きは [11 章](#11-sms-のコードを受け取る-4-つの案)、できるかの判断は [12 章](#12-自分の環境でできるかのチェックリスト)
- **開発環境だけに作る**: 部品を別のスタックに分け、本番のテンプレートに無いことを CI で確かめる
- **消すのは AWS の中のジョブ**: Runner に渡すのは、メールとコードを読む権限だけ
- **AWS Emulator は補助**: MR で登録の Lambda を速く試すのに使い、E2E の代わりにはしない
- **かかるお金は月 2 USD ほど**: 大半は KMS の鍵の 1 USD

---

## 1. 登録の流れと、読み取る所

```mermaid
sequenceDiagram
  participant T as Playwright
  participant A as 登録の Lambda
  participant C as Cognito
  participant M as SES と S3
  participant S as SMS 送信者
  participant D as DynamoDB
  T->>A: 画面で申し込む
  A->>C: AdminCreateUser
  C->>M: 案内メール
  T->>M: メールを読む
  T->>C: リンクを開き番号を入れる
  C->>S: 暗号化したコード
  S->>D: E2E の番号なら置く
  T->>D: コードを読む
  T->>C: コードを入れる
  Note over T,M: Rails の完了メールも S3 で読む
```

| 送るもの | 作る・送る | E2E で読む所 |
|---|---|---|
| 案内メール | Custom message が文面、Cognito が送る | S3 |
| SMS のコード | Cognito が作り、関数が置く | DynamoDB |
| 完了メール | Rails が SES で送る | S3 |

この 1 本で確かめられるのは、次のつなぎ目です。

- 画面・API・Lambda・Cognito・Rails・Aurora の設定と権限
- メールの送信元・文面・リンク・配送
- コードを入れる画面から、登録の完了まで

**確かめられないのは、SMS が本物の端末に届くこと**です。
リリースの前に、人が自分の端末で 1 回受けて確かめます。

---

## 2. メール: SES の受信で読む

### 作り方

1. E2E 用のサブドメインを決める（例: `e2e.example.com`）
2. SES でそのサブドメインを確認済みにする
3. MX レコードを `inbound-smtp.ap-northeast-1.amazonaws.com` に向ける
4. 受信ルールで、このサブドメイン宛てだけを S3 に置く
5. バケットのポリシーで、その受信ルールからの書き込みだけを許す
6. ライフサイクルを 1 日にする

### 気をつけること

- **本番のメールのドメインの MX は触らない**。
  触ると、会社のメールが届かなくなる
- **有効なルールセットはリージョンに 1 つ**。
  すでに受信を使っているアカウントなら、新しいセットに切り替えず、今のセットにルールを足す
- **ルールセットは、作っただけでは有効にならない**。
  `SetActiveReceiptRuleSet` を呼ぶ手順を、デプロイに入れる
- **サンドボックスのままでも始められる**。
  確認済みのドメイン宛てなら送れる（24 時間で 200 通まで）
- **宛先は毎回変える**: `signup-<乱数>@e2e.example.com`。
  サブドメインの全部の宛先を受けるので、準備は要らない

S3 から読むヘルパーは、[会員登録・メールのテスト設計](signup-onboarding-email-tests.md) の `waitForMailTextInS3` を使います。

---

## 3. SMS: コードだけを受け取る

### 送り先の決め方

```mermaid
flowchart TB
  A["Cognito から<br/>コードを受ける"] --> B{"宛先のメールは<br/>E2E 用か"}
  B -->|"はい"| C{"番号は<br/>E2E 用か"}
  B -->|"いいえ"| D{"番号は<br/>E2E 用か"}
  C -->|"はい"| E["DynamoDB に置く"]
  C -->|"いいえ"| F["送らずに失敗"]
  D -->|"はい"| F
  D -->|"いいえ"| G["SMS を送る"]
```

- **番号だけでなく、メールのドメインも見る**。
  片方だけが合うのは設定の誤りなので、誰にも送らない
- 番号を書き間違えたときに、**知らない人へ SMS が届く**のを防ぐため

### 使う番号

日本には、予約されたテスト用の番号が見つかりません。
形だけ正しい番号を適当に作ると、実在する人の番号に当たることがあります。

- **自分の組織が契約している番号を、並列の数だけ使う**。
  万一送られても、受けるのは自分たちになる
- 番号の一覧はリポジトリに書かず、CI の変数と関数の環境変数に置く
- 用意できない間は、Protect の設定で日本宛てを止め、確認する人の番号だけを例外で通す

### トリガーの重なり

- **Custom message と一緒に付けられる**。
  メールはこれまでどおり Cognito が送る
- **SMS の文面は、送信者の関数が作り直す**。
  Custom message の `smsMessage` は渡ってこない
- **E2E 以外の番号も、関数が送る**。
  「それ以外は通常どおり」にするには、`SendTextMessage` を自分で呼ぶ
- **案内がメールで出るように、`DesiredDeliveryMediums` に `EMAIL` を書く**。
  既定値は SMS なので、書かないと案内が SMS の関数に回る
- **案内の文面に、ユーザー名とコードの両方の置き場所を入れる**。
  リンクだけの文面にすると、Cognito の条件を満たさない

### コード

送り先を決める部分は、AWS を呼ばない関数に分けて、単体テストで 4 通りを確かめます。

```ts
// route.ts
export type Route = 'store' | 'send' | 'refuse';

export function decideRoute(
  user: { email?: string; phone?: string },
  e2e: { mailDomain: string; phones: ReadonlySet<string> },
): Route {
  const isE2eUser = user.email?.endsWith(`@${e2e.mailDomain}`) ?? false;
  const isE2ePhone = user.phone !== undefined && e2e.phones.has(user.phone);
  if (isE2eUser && isE2ePhone) return 'store';
  if (!isE2eUser && !isE2ePhone) return 'send';
  return 'refuse'; // 片方だけは設定の誤り。誰にも送らない
}
```

```ts
// handler.ts（開発環境だけに付ける）
import {
  buildClient, CommitmentPolicy, KmsKeyringNode,
} from '@aws-crypto/client-node';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import {
  PinpointSMSVoiceV2Client, SendTextMessageCommand,
} from '@aws-sdk/client-pinpoint-sms-voice-v2';
import type { CustomSMSSenderTriggerHandler } from 'aws-lambda';
import { decideRoute } from './route';

const { decrypt } = buildClient(
  CommitmentPolicy.REQUIRE_ENCRYPT_ALLOW_DECRYPT,
);
const keyring = new KmsKeyringNode({ keyIds: [process.env.KEY_ARN!] });
const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const sms = new PinpointSMSVoiceV2Client({});

const e2e = {
  mailDomain: process.env.E2E_MAIL_DOMAIN!,
  phones: new Set(process.env.E2E_PHONES!.split(',')),
};

export const handler: CustomSMSSenderTriggerHandler = async (event) => {
  const { email, phone_number: phone } = event.request.userAttributes;
  const route = decideRoute({ email, phone }, e2e);
  // 番号とコードはログに出さない
  console.log(JSON.stringify({ trigger: event.triggerSource, route }));
  if (route === 'refuse' || !event.request.code) {
    throw new Error(`SMS を送らない: ${event.triggerSource}`);
  }

  const encrypted = Buffer.from(event.request.code, 'base64');
  const code = (await decrypt(keyring, encrypted)).plaintext.toString('utf8');

  if (route === 'store') {
    const now = Date.now();
    await db.send(new PutCommand({
      TableName: process.env.CODE_TABLE!,
      Item: {
        phone, createdAt: now, code, trigger: event.triggerSource,
        expiresAt: Math.floor(now / 1000) + 600, // TTL（秒）
      },
    }));
    return;
  }
  await sms.send(new SendTextMessageCommand({
    DestinationPhoneNumber: phone,
    OriginationIdentity: process.env.SENDER_ID!,
    MessageType: 'TRANSACTIONAL',
    MessageBody: `認証コード: ${code}`,
  }));
};
```

- **失敗は画面に出ないことがある**と考え、関数のエラーの数にアラームを付ける。
  Lambda は失敗すると、既定でさらに 2 回試す
- **KMS**: プールをデプロイするロールに `kms:CreateGrant`、関数のロールに `kms:Decrypt` を付ける

### テストで読む

```ts
// e2e/support/sms-code.ts
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { expect } from '@playwright/test';

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));

export async function waitForSmsCode(
  phone: string, since: Date,
): Promise<string> {
  let code: string | undefined;
  await expect.poll(async () => {
    const res = await db.send(new QueryCommand({
      TableName: process.env.E2E_CODE_TABLE!,
      KeyConditionExpression: 'phone = :p AND createdAt >= :s',
      ExpressionAttributeValues: { ':p': phone, ':s': since.getTime() },
      ConsistentRead: true,
      ScanIndexForward: false, // 新しい順
      Limit: 1,
    }));
    code = res.Items?.[0]?.code as string | undefined;
    return code !== undefined;
  }, { message: 'SMS のコードを待つ', timeout: 60_000 }).toBe(true);
  return code!;
}
```

- 表のキーは、番号と作った時刻。
  **コードを頼む直前の時刻より後**だけを読むと、前の実行のコードを拾わない
- TTL は数日遅れることがある。
  消えたかどうかに頼らず、時刻で絞る

---

## 4. テストの形

```ts
// e2e/signup.spec.ts
const phones = process.env.E2E_PHONES!.split(',');

test('会員登録: 案内メールと SMS のコードで登録できる', async ({ page }, info) => {
  const since = new Date();
  const id = randomUUID().slice(0, 8);
  const email = `signup-${id}@${process.env.E2E_MAIL_DOMAIN}`;
  const phone = phones[info.parallelIndex]; // 同時に動く数だけ分ける

  await test.step('登録を申し込む', async () => {
    await page.goto('/signup');
    await page.getByLabel('メールアドレス').fill(email);
    await page.getByRole('button', { name: '登録する' }).click();
    await expect(page.getByText('案内メールを送りました')).toBeVisible();
  });

  await test.step('案内メールのリンクを開く', async () => {
    await page.goto(await waitForInviteUrl(email, since));
    await page.getByLabel('電話番号').fill(phone.replace('+81', '0'));
    await page.getByRole('button', { name: 'コードを送る' }).click();
  });

  await test.step('SMS のコードを入れる', async () => {
    const code = await waitForSmsCode(phone, since);
    await page.getByLabel('認証コード').fill(code);
    await page.getByRole('button', { name: '確認する' }).click();
    await expect(page.getByRole('heading', { name: 'ホーム' })).toBeVisible();
  });

  await test.step('完了メールが届く', async () => {
    const mail = await waitForMailTextInS3(email, since, '登録が完了');
    expect(mail).toContain('登録が完了しました');
  });
});
```

リンクを取り出すヘルパーは、**行き先が開発環境のホストか**を確かめてから返します。

```ts
// e2e/support/invite-url.ts
import { waitForMailTextInS3 } from './s3-inbox';

export async function waitForInviteUrl(
  to: string, since: Date,
): Promise<string> {
  const text = await waitForMailTextInS3(to, since, 'https://');
  const url = new URL(text.match(/https:\/\/[^\s<>\])"]+/)![0]);
  if (url.origin !== new URL(process.env.E2E_BASE_URL!).origin) {
    throw new Error(`行き先が開発環境ではない: ${url.origin}`);
  }
  return url.href;
}
```

- 同じ宛先に 2 通届くので、`waitForMailTextInS3` に「本文に含まれる文字」の引数を足す。
  足さないと、完了メールを待つ所で案内メールを拾う
- 番号は `workerIndex` ではなく `parallelIndex` で選ぶ。
  `workerIndex` は、ワーカーが作り直されるたびに増える
- MR のパイプラインが同時に動くと、同じ番号を取り合う。
  GitLab の [`resource_group`](https://docs.gitlab.com/ci/resource_groups/) で、この E2E だけ 1 つずつ動かす

**代表の失敗は 1 本だけ**にします。
「間違ったコードを入れると、登録が進まず、入れ直せる」が候補です。
期限切れ・形の違う番号・再送の回数などは、画面と API のテストに置きます。

---

## 5. 番号の重複

重複の動きは、電話番号の使い方で変わります。
先に、今のプールの設定を見て、どの行に当たるかを確かめます。

| 使い方 | E2E で同じ番号を繰り返すと |
|---|---|
| ただの属性 | Cognito では問題ない |
| 別名 | 前の人が未確認に戻るか、エラー |
| ユーザー名 | 2 回目の作成が失敗する |

- **アプリの側にも、番号の重複の検査があるか**を見る。
  あれば、Cognito が許しても 2 回目の登録で止まる
- 検査があるなら、**テストの前に、その番号の前の利用者を消す**必要がある。
  これも Runner ではなく、6 章のジョブを呼んで行う
- 「登録済みの番号では登録できない」は業務のルールなので、API のテストで確かめる

---

## 6. 片付け

```mermaid
flowchart TB
  S["EventBridge Scheduler<br/>Aurora が動く時間"] --> J["ECS のタスク<br/>Rails の rake"]
  J --> L["E2E のドメインの<br/>利用者を探す"]
  L --> C["Cognito から消す"]
  C --> D["Aurora から消す"]
  D --> N["残りの数を<br/>ログに出す"]
```

- **ECS で Rails の rake タスクを動かす**のがおすすめ。
  Aurora につながる設定とモデルの関連を、そのまま使える
- 対象は「E2E 用のドメイン」かつ「作ってから 1 時間以上」。
  動いている途中のテストのデータを消さないため
- **先に Cognito、後で Aurora** の順にする。
  逆にすると、途中で失敗したときに Cognito の側だけが残り、探せなくなる
- Cognito で「もう居ない」と言われても、続けて Aurora を消す。
  何度動かしても同じ結果にする
- 開発環境の Aurora を夜に止めるなら、**止める前の時刻**に置く
- メールは S3 のライフサイクル、コードは DynamoDB の TTL に任せる

### だれに何を許すか

| だれ | 許すこと | 許さないこと |
|---|---|---|
| Runner | メールとコードを読む | 消す・Cognito の管理 |
| 片付けのジョブ | E2E の利用者を消す | 本番のアカウント |
| SMS の関数 | 復号・コードを置く・SMS を送る | 利用者の変更 |

- Runner は、GitLab の OIDC で短い間だけのロールを借りる。
  許すのは、バケットの `s3:ListBucket`・`s3:GetObject` と、表の `dynamodb:Query` だけ
- ロールの信頼ポリシーで、使えるプロジェクトとブランチを `sub` の条件で絞る（[GitLab の手順](https://docs.gitlab.com/ci/cloud_services/aws/)）
- 片付けのジョブは、環境の名前が本番なら何もせずに失敗させる

---

## 7. 開発環境だけに置く

- E2E 用の部品は、`e2e-support` のような**別のスタック**にまとめる。
  本番ではそのスタックをデプロイしない
- プールの `LambdaConfig` への設定も、開発環境のときだけ入れる
- 本番のテンプレートを作った後、CI で次の検査を回す

```bash
#!/usr/bin/env bash
# 本番のテンプレートに、E2E 用の部品が入っていないかを確かめる
set -euo pipefail
template="$1" # 変換後の本番のテンプレート（CDK なら cdk synth の出力）
test -s "$template" || { echo "テンプレートが無い: $template"; exit 1; }
if grep -nE 'CustomSMSSender|AWS::SES::ReceiptRule|E2E_|e2e-' "$template"; then
  echo '本番のテンプレートに E2E 用の部品がある'; exit 1
fi
echo 'OK'
```

- **テンプレートが無いときも失敗にする**。
  パスを間違えたまま「見つからないので合格」になるのを防ぐ
- CloudFormation の `Condition` で切り替える形だと、本番のテンプレートにも名前が残り、この検査は使えない。
  スタックかテンプレートを分ける
- デプロイの後に、本番のプールの `LambdaConfig` に `CustomSMSSender` が無いことも確かめる

### 本番との違い

開発環境は関数が SMS を送り、本番は Cognito が送ります。
つまり、**本番の SMS の経路は E2E では通りません**。

- おすすめは、この違いを受け入れて、リリースの前に人が端末で 1 回受けること
- 本番でも関数から送る形にそろえる手もある。
  差は減るが、本番の SMS の送信を自分たちで守ることになる

---

## 8. AWS Emulator の位置づけ

| 確かめること | MR の Emulator | 開発環境の E2E |
|---|---|---|
| 登録の Lambda の呼び出しと分岐 | ○ | △ |
| 重複や入力の誤りのエラー | ○ | × |
| IAM・KMS・バケットの権限 | × | ○ |
| メールの配送 | × | ○ |
| 登録の流れの全体 | × | ○ |

- **良い所**: アカウントが要らず、MR ごとに空の状態から速く試せる
- **弱い所**: 権限を AWS と同じには評価しない。
  通っても、本物で権限が足りずに落ちることがある
- **登録の Lambda を試すのには使える**。
  手元で試すと、`AdminCreateUser` と 2 つのトリガーが動き、KMS で暗号化したコードも関数に渡った。
  ただし、3 章の関数の復号は動かない（[案 4](#案-4-aws-emulator-で試す)）
- **細かい所は AWS と違う**。
  重複のエラーの名前と、送り方を指定しない招待の動きが、公式の文書と違った（[試した結果](../facts/aws-signup-e2e-services.md#試した結果)）。
  エラーの名前で分岐する所は、文書の名前を正とし、開発環境でも確かめる
- 使わないなら、Lambda の単体テスト（SDK をモックにする）と、開発環境での結合テストで足りる
- CI では版を固定し、テレメトリーを切る（`EMULATOR_TELEMETRY=off`）

---

## 9. 試して確かめること

文書だけでは決められなかった点です。
1 と 2 は、AWS Emulator では「SMS では Custom message は呼ばれない」「`_VerifyUserAttribute`」でした。
開発環境を作ったら、最初の 1 日で確かめます。

1. SMS のコードを送るとき、Custom message も呼ばれるか。
   メールの文面が今までどおりか
2. 登録の流れで、SMS の `triggerSource` がどれになるか（`_VerifyUserAttribute` か `_Authentication` か）
3. `code` の欄がある呼び出しだけか。
   無い種類が来たら、関数が失敗してアラームが鳴るか
4. 同じ番号で 2 回登録したときの、Cognito とアプリの動き
5. サンドボックスのままで、確認済みのサブドメイン宛てに Cognito のメールが届くか
6. 本番と同じ関数の版で、E2E 以外の番号に SMS が届くか（自分の端末で 1 回）

---

## 10. ほかの受け取り方との違い

[Cognito のメールのリンクを E2E で読む](cognito-email-link-e2e.md) は、VPC の Mailpit に送り先を切り替える案をすすめています。
前提が違うので、次で選びます。

| 前提 | 合う案 |
|---|---|
| 使えるサブドメインがあり、Runner に読む権限を渡せる | この文書 |
| 宛先を `example.com` のままにしたい | Mailpit に切り替える |
| Runner に AWS の権限を一切渡せない | Mailpit か、読み取り API |

この文書の案をすすめる理由は 2 つです。

- 案内メールの**本物の配送**まで確かめられ、Custom message を作り直さなくてよい
- 常に動かすサーバーが無く、守るものが少ない

---

## 11. SMS のコードを受け取る 4 つの案

3 章の案を含めて、Cognito の SMS のコードを E2E で扱う案を並べます。
3 章の形が自分の環境に合うとは限らないので、[12 章のチェックリスト](#12-自分の環境でできるかのチェックリスト)で選びます。

| 見る点 | 1. 横取り | 2. 実番号 | 3. Admin API | 4. Emulator |
|---|---|---|---|---|
| コード入力の画面 | ○ | ○ | × | △ |
| 本物の SMS の配送 | × | ○ | × | × |
| 自動で回す | ○ | △ | ○ | ○ |
| 並列 | 番号の数まで | × | ○ | ○ |
| 導入の手間 | 中 | 小〜大 | 小 | 中 |
| AWS アカウント | 要る | 要る | 要る | 要らない |

- **おすすめの組み合わせ**: 会員登録の 1 本は案 1、登録を確かめないほかのテストは案 3 で利用者を用意する
- **本物の配送**は案 2 で、リリースの前に人が 1 回確かめる
- **案 4** は、速く試すための補助にする
- **案 1 が通らないとき**（プールを分けられない・トリガーを付けられない）は、案 3 と、人の手での確認に分ける

### 日本の番号の前提

- **架空用の枠が見つからない**。
  米国の 555-0100〜0199 に当たるものを、総務省のサイトで見つけられなかった（[予約された電話番号](cognito-email-link-e2e.md#予約された電話番号)）
- **AWS の SMS シミュレーターにも日本は無い**。
  宛先の一覧に日本の番号は無く、発信元になれるのも米国だけ（[公式の一覧](https://docs.aws.amazon.com/sms-voice/latest/userguide/test-phone-numbers.html)）
- **シミュレーターではコードを読めない**。
  一覧にある国でも、分かるのは送信のイベントで、受信箱は無い
- **まだ割り当てられていない番号も、安全とは言えない**。
  この先、だれかの番号になりうる

### 案 1. Custom SMS sender で受け取る

Cognito は SMS を送る代わりに、暗号化したコードを Lambda に渡します。
Lambda が KMS の鍵で復号し、DynamoDB などに短い時間だけ置き、Playwright が読みます（作り方は [3 章](#3-sms-コードだけを受け取る)）。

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
  ほかの人も使うプールなら、[3 章の送り分け](#送り先の決め方)にする
- アプリが海外の番号を受け付けるなら、米国の架空の枠（555-01XX）を使う
- 日本の番号しか通らないなら、[自分の組織が契約している番号](#使う番号)が安全
- 保険として、開発環境の Protect の設定で日本宛ての SMS を止める

#### トリガーはプール全体に効く

- **そのプールのすべての SMS が関数に回る**。
  登録・再送・パスワードの再設定・属性の確認・MFA・招待が対象
- アプリクライアントや利用者ごとに分ける設定は、公式の文書に見当たらない。
  分けるなら、関数の中で番号を見るか、プールを分ける
- 同じプールを使うほかの人には、関数が送らない限り SMS が届かない

#### 本番の前に外す

AWS の公式のサンプルも、本番で使う前にトリガーを外すよう求めています。
いちばん安全なのは、**本番のプールには初めから付けない**ことです（[7 章](#7-開発環境だけに置く)）。
同じプールを本番に使うなら、次の順で外します。

1. 今のプールの設定を `describe-user-pool` で控える
2. `UpdateUserPool` で、`CustomSMSSender` だけを除き、**ほかの設定は全部渡す**。
   渡さなかった設定は既定値に戻る
3. 変更が全部のリクエストに効くまで、最大 70 秒待つ
4. `LambdaConfig` に `CustomSMSSender` が無いことを確かめる
5. 自分の端末で、本物の SMS を 1 回受ける
6. 置き場に残ったコードと、テストの利用者を消す

`CustomEmailSender` も使っているなら、KMS の鍵は共通なので残します。

#### コードの置き場の権限

置き場を読める人は、その番号の登録を完了でき、SMS の MFA も通せます。
**パスワードと同じ扱い**にします。

- **書く**: 関数だけ（`dynamodb:PutItem`）
- **読む**: E2E の Runner のロールだけ（`dynamodb:Query`）。
  開発者に広く読ませない
- **短くする**: TTL を付ける。
  TTL は数日遅れるので、読む側で作った時刻も見る
- **漏らさない**: コードと番号を、関数のログ・Playwright のトレース・CI のログに残さない
- **E2E 以外のコードは置かない**: 番号の一覧に無ければ、書く前に止める

#### すぐ試したいとき

AWS の[公式のサンプル](https://github.com/aws-samples/amazon-cognito-user-pool-development-and-testing-with-sms-redirected-to-email)は、コードを SNS のトピック経由でメールに送ります。
人が画面を触って確かめるのに向きます。
全部のコードが同じ購読先に集まるので、並列の E2E には向きません。

出典: [Custom SMS sender](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-sms-sender.html)、[Custom sender](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-sender-triggers.html)、[トリガーの一覧](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools-working-with-lambda-triggers.html)

### 案 2. サンドボックスの確認済みの実番号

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
外部のサービスは、日本の番号で受けられるかを先に確かめます（[比べた結果](cognito-email-link-e2e.md#s6-受信用の実番号サービス)）。

リスクと上限:

- **月 1 USD まで**。
  日本宛ては 1 パート 0.07451 USD なので、月に 13 通ほどで止まる（計算による目安）
- **番号は入れ替えにくい**。
  足してから 24 時間は消せない
- **サンドボックスはリージョンごと**。
  同じリージョンで本番の SMS を使っているアカウントなら、もう抜けていて、宛先は絞られない
- 個人の端末を使うと、その人の都合で止まり、番号という個人情報も扱うことになる

出典: [サンドボックス](https://docs.aws.amazon.com/sms-voice/latest/userguide/sandbox.html)、[宛先の確認](https://docs.aws.amazon.com/sms-voice/latest/userguide/verify-destination-phone-number.html)、[Cognito の SMS の設定](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-sms-settings.html)

### 案 3. Admin の API で利用者を用意する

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

### 案 4. AWS Emulator で試す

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
- **3 章の関数は、そのままでは動かなかった**。
  Node.js の関数の中で、AWS Encryption SDK が読み込めない
- **暗号文のまま置き、関数の外で復号すると通った**。
  取り出したコードで `ConfirmSignUp` が成功し、電話番号も確認済みになった

この回り道は Emulator だけにします。
本物の AWS で同じことをすると、Runner に `kms:Decrypt` を渡すことになります。

出典: [ガイド](https://docs.aws.amazon.com/emulator/latest/userguide/what-is-service.html)、[安全](https://docs.aws.amazon.com/emulator/latest/userguide/security.html)、[Linux での始め方](https://docs.aws.amazon.com/emulator/latest/userguide/getting-started-linux.html)

---

## 12. 自分の環境でできるかのチェックリスト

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
Runner に AWS の権限を渡せないなら、[Mailpit に送る形](cognito-email-link-e2e.md#mailpit-と組み合わせる)。

### 案 2 を使えるか

- [ ] アカウントが、そのリージョンでまだサンドボックスにいる
- [ ] 送信に使える発信元がある（日本宛ては送信者 ID を使える）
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
- [ ] 作った利用者を消す仕組みがある（[6 章](#6-片付け)）

**だめなら**: 権限を渡せないなら、決まった利用者を AWS の中のジョブで先に作る。

### 案 4 を使えるか

- [ ] 手元と CI で、Linux のパッケージか Docker を動かせる
- [ ] アプリの接続先と CA を、環境ごとに変えられる
- [ ] 使う Cognito の操作が、Emulator で動くことを試した
- [ ] 権限と配送は、実際の AWS で別に確かめる
- [ ] 版を固定し、テレメトリーの扱いを決めた

**だめなら**: Lambda の単体テストと、開発環境での案 1 に絞る。

### 導入の前に決めるリスク

| 起きること | 防ぎ方 | 案 |
|---|---|---|
| 知らない人に SMS が届く | 番号の一覧・Protect | 1・2 |
| 本番で SMS が届かない | トリガーの検査・実機で 1 回 | 1 |
| コードを他人に読まれる | 読む権限・TTL・ログ | 1・2 |
| 設定が既定値に戻る | 全部の設定を渡す | 1 |
| 本物の利用者を変えてしまう | プールと操作を絞る | 3 |
| 通ったのに本番で落ちる | 実際の AWS でも試す | 3・4 |
