# 会員登録の E2E を実際の AWS で通す

> - **結論**: メールは SES の受信で S3 に置いて読み、SMS は E2E 用の番号だけコードを DynamoDB に置いて読む。
> - **読むとき**: Cognito・SES・SMS を使う会員登録を、開発環境で最後まで自動で通したいとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

会員登録の画面から完了メールまでを、モックを使わずに 1 本の E2E で通すための作り方です。
E2E 全体の進め方は [E2E テストの進め方](e2e-playbook.md) にあります。

> **考察（推測を含む）**。
> 根拠の事実: [会員登録の E2E に使う AWS の部品（事実）](../facts/aws-signup-e2e-services.md)
> コードは、型の検査と、送り先を決める関数の単体テストまで済ませた。
> トリガーの呼ばれ方は AWS Emulator で試した。
> 実際の AWS では動かしていない。
> 書いた日: 2026-12-31

## まとめ

- **メールは本物の配送を通す**: E2E 用のサブドメイン宛てを SES で受け、S3 に置いて読む。
  Custom message も、Rails の送信も変えない
- **SMS は届く手前で受け取る**: 日本にはテスト用の番号が無い。
  Custom SMS sender が、E2E 用の番号のコードだけを DynamoDB に置く
- **この形が合うとは限らない**: SMS の受け取り方は、[チェックリスト](sms-code-e2e.md#9-自分の環境でできるかのチェックリスト)で先に確かめる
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

[SMS のコードの 4 つの案](sms-code-e2e.md)のうち、案 1 を DynamoDB で作る形です。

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

自分の組織が契約している番号を、並列の数だけ使います。
日本に架空用の番号が見つからない理由と、海外の番号を使えるときの選び方は [使う番号](sms-code-e2e.md#3-使う番号) にあります。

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
- 番号は `workerIndex` ではなく `parallelIndex` で選ぶ（[理由](sms-code-e2e.md#3-使う番号)）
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
  ただし、3 章の関数の復号は動かない（[AWS Emulator で試した結果](sms-code-e2e.md#8-案-4-aws-emulator-で試す)）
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
