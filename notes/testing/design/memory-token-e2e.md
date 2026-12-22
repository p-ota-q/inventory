# トークンをメモリに置く SPA の E2E

> - **結論**: `storageState` は効かないので、使い捨てのユーザーで登録からログインまでを 1 本のフィクスチャにする。
> - **読むとき**: トークンをメモリだけに持つ SPA を、Playwright でテストするとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

Cognito のメールとパスワードでログインし、トークンをメモリだけに持つ SPA を、Playwright と GitLab CI でテストするときの決め方。

> **考察（推測を含む）**。
> [認証のテスト設計](auth-test-design.md)と[会員登録・初期設定・メールのテスト](signup-onboarding-email-tests.md)を、1 つの構成に当てはめたもの。
> 根拠の事実: [認証・認可のある E2E](../facts/e2e-authentication.md)、[会員登録・初期設定・メールのテスト（事実）](../facts/signup-and-email-testing.md)
> 書いた日: 2026-12-16

## まとめ

- **今は storageState が効かない**: トークンがメモリにしか無く、保存するものが無い。
  ログインはフィクスチャにまとめ、各テストから呼ぶ。
  BFF のクッキーにしたら、setup プロジェクトと storageState に移る
- **ユーザーは使い捨てにする**: 実行のたびにランダムなパスワードで作り、後で消す。
  固定のユーザーとパスワードを CI に置かない
- **フィクスチャは 1 本**: 画面から会員登録 → 管理用 API で確認済みにする → 画面からログイン。
  全部のテストがこれを通り、ユーザーの作り方を二重に持たない
- **CI の権限は最小に**: テスト用のプールの ARN と要る操作だけのロールを、GitLab の OIDC でジョブごとに借りる。
  ランナーの EC2 のロールには付けない
- **トレースは機密**: 入力したパスワードと、Cognito の通信のトークンが入る。
  失敗したときだけ残し、見る人を絞り、短く消す
- **増えたら順に変える**: ワーカーごとに 1 ユーザー → 作り方を API に → storageState → Page Object → MR はスモーク・夜は全部・シャード
- **公式ドキュメントで分かった注意**: 画面から登録するたびに、Cognito が確認コードのメールを送る。
  `AdminCreateUser` で作ると、確認後のトリガーが動かない

関連:

- [認証のテスト設計](auth-test-design.md)
- [会員登録・初期設定・メールのテスト](signup-onboarding-email-tests.md)
- [CI の設計](ci-pipeline.md)
- [E2E の範囲](e2e-scope.md)
- 構成の前提知識: [Cognito を使う SPA](../../aws/cognito-spa-auth.md)、[SPA のトークンの置き場所](../../web-security/spa-token-storage.md)

---

## 1. 想定する構成

- **認証**: Cognito のユーザープール。
  メールアドレスとパスワードで、アプリの画面からログインする
- **トークン**: JavaScript の変数（メモリ）だけに置く。
  リロードすると消え、ログインし直す
- **将来**: パスキーか、BFF が HttpOnly のクッキーでセッションを持つ形に変える
- **CI**: GitLab CI。
  ランナーは EC2 に置いた自前のもの
- **E2E**: Playwright
- **画面**: 会員登録・ログイン・ホームの 3 つ

---

## 2. 段階の全体

今はテストも画面も少ない。
増えたら、下の順に 1 つずつ変える。

```mermaid
flowchart TB
  S0["今<br/>テストごとに登録とログイン"]
  S1["① ワーカーごとに<br/>1 ユーザー"]
  S2["② ユーザーを<br/>API で作る"]
  S3["③ setup と<br/>storageState"]
  S4["④ Page Object"]
  S5["⑤ MR はスモーク<br/>夜は全部・シャード"]
  S0 --> S1 --> S2 --> S3 --> S4 --> S5
```

| 順 | 変えること | きっかけの例 |
|---|---|---|
| ① | ワーカーごとに 1 ユーザー | 登録の時間が目立つ |
| ② | ユーザーを API で作る | 登録の画面を毎回通す意味が薄れた |
| ③ | setup ＋ storageState | BFF のクッキーにした |
| ④ | Page Object | 同じ画面の操作があちこちに出る |
| ⑤ | MR はスモーク・シャード | MR の E2E が 10 分を超える |

- **どの段階でも、テストはユーザーの作り方を知らない**。
  テストはログインした画面をフィクスチャから受け取るだけにし、変えるのはフィクスチャの中だけにする
- ③ は BFF に変えるまで使えない。
  先に ④・⑤ が要るなら、順を入れ替えてよい
- 細かい確認（入力の規則・表示の出し分け・エラーの種類）は、どの段階でも E2E に足さない。
  UI 部品と API のテストへ置く（[E2E の範囲](e2e-scope.md)）

---

## 3. ログインはフィクスチャで

### storageState が効かない理由

- `storageState` が保存するのは、クッキー・localStorage と、任意で IndexedDB・OPFS・仮想のパスキーなど、ブラウザに残るものだけ（[事実](../facts/e2e-authentication.md#1-ui-で-1-回ログインして使い回す)）
- JavaScript の変数に置いたトークンは入らない。
  保存したファイルから始めても、ログインしていない
- 取ったトークンをブラウザに入れる方法（[認証の段階](auth-test-design.md#1-認証の段階)の C）も使えない。
  入れる先がアプリのメモリしかなく、本番のコードにテスト用の口を作ることになる
- 例外: マネージドログインのセッションでトークンを取り直す作りなら、Cognito のドメインのクッキーが `storageState` に入り、使い回せることがある。
  ここでは、自前の画面でログインし、リロードで再ログインになる前提で考える

### テストの中で気をつけること

- テストは、ログインの操作を書かない。
  ログインした `page` をフィクスチャから受け取る
- テストの中で `page.goto()` や `page.reload()` をすると、トークンが消えてログインの画面に戻る。
  画面の中のリンクやボタンで移る
- 直接開きたいページがあるなら、アプリの「ログイン後に元のページへ戻る」動きを使う。
  フィクスチャに最初の URL を渡せるようにし、開いてからログインする
- ログインの時間はテストごとにかかるが、本数が少ないうちは問題にならない。
  目立ったら段階を進める（[10 章](#10-増えたときの順番)）

### BFF にしたら

- ブラウザに残るのが HttpOnly のクッキーになり、`storageState` に入る
- setup プロジェクトで 1 回ログインし、保存した状態から各テストを始める
- setup のプロジェクトだけトレースを切る（[トレースとレポートから漏れる](auth-test-design.md#6-トレースとレポートから漏れる)）
- ログインの画面そのものを確かめるテストは、1〜2 本残す

---

## 4. 使い捨てのユーザー

### 固定のユーザーと比べる

| 観点 | 固定 | 使い捨て |
|---|---|---|
| パスワード | CI の変数に長く置く | 実行時に作る |
| 漏れたとき | 変えるまで使える | 消せば使えない |
| テストどうし | 状態を共有する | 影響しない |
| 作る時間 | なし | 毎回かかる |
| 後片付け | 要らない | 要る |
| MAU | 人数分 | 作った数だけ |

- 使い捨てにすると、長く置いておく秘密が無くなる。
  トレースに残ったパスワードも、ユーザーを消せば使えない
- パスワードは乱数で作り、プールのパスワードの規則（長さ・文字の種類）を満たす形にする
- 固定のアカウントを残すのは、本番の合成監視の専用アカウントくらい（[テスト用のアカウント](auth-test-design.md#4-テスト用のアカウント)）

### MAU に数えられる

- Cognito は、その月にサインアップ・サインイン・トークンの更新などがあったユーザーを、月間アクティブユーザー（MAU）に数える（[事実](../facts/e2e-authentication.md#テストユーザーと料金)）
- 使い捨てのユーザーは、作った数だけ数えられる。
  例: 1 回に 20 人 × 1 日 10 回 × 20 日 ＝ 月 4,000 MAU
- Lite・Essentials の無料枠は、アカウントか組織あたり月 10,000 MAU。
  同じアカウントのほかのプールと合わせて見る
- 多いなら、ワーカーごとに 1 ユーザーにする（[10 章](#ワーカーごとに-1-ユーザー)）

---

## 5. 1 本のフィクスチャ

### 流れ

```mermaid
flowchart TB
  A["画面で会員登録<br/>確認コードの画面まで"] --> B["管理用 API<br/>AdminConfirmSignUp"]
  B --> C["画面でログイン"]
  C --> D["ホームが出る"]
  D --> E["テストの本体"]
  E --> F["後片付け<br/>すぐ消すか、夜にまとめて"]
```

- 確認コードの画面が出るまでは画面で進める。
  コードを入れる代わりに、管理用 API の `AdminConfirmSignUp` で確認済みにする
- 会員登録・ログイン・ホームの 3 つの画面を、全部のテストが毎回通る。
  この 3 つの正常の流れは、フィクスチャが確かめていることになる
- 別に持つのは、パスワード違いの表示の 1 本と、夜間に受信箱から本物のコードを読む 1 本だけ（[会員登録のテスト](signup-onboarding-email-tests.md#4-会員登録のテスト)）
- 「API で作ったユーザーから始める」作りと、画面から登録する作りを両方持たない。
  画面が少ない今は、画面の 1 本にそろえる

### コードの例

ユーザープールが、メールアドレスをユーザー名にしている前提。

```ts
// e2e/fixtures.ts
import { randomBytes } from 'node:crypto';
import { test as base, expect, type Page } from '@playwright/test';
import {
  AdminConfirmSignUpCommand,
  AdminDeleteUserCommand,
  CognitoIdentityProviderClient,
} from '@aws-sdk/client-cognito-identity-provider';

type User = { email: string; password: string };

const cognito = new CognitoIdentityProviderClient({});
const poolId = process.env.E2E_USER_POOL_ID!;
const runId = process.env.CI_PIPELINE_ID ?? 'local';

// 宛先は SES のシミュレーター（5 章の「宛先」）
const newUser = (): User => {
  const id = randomBytes(4).toString('hex');
  return {
    email: `success+e2e-${runId}-${id}@simulator.amazonses.com`,
    // 大文字・小文字・数字・記号を含める（プールの規則に合わせる）
    password: `Aa1!${randomBytes(24).toString('base64url')}`,
  };
};

export const test = base.extend<{ user: User; home: Page }>({
  user: async ({}, use) => {
    const user = newUser();
    await use(user);
    // 夜にまとめて消すなら、ここは無くてよい
    await cognito
      .send(new AdminDeleteUserCommand({
        UserPoolId: poolId,
        Username: user.email,
      }))
      .catch(() => {});
  },

  home: async ({ page, user }, use) => {
    // 1. 画面で会員登録（確認コードの画面まで）
    await page.goto('/signup');
    await page.getByLabel('メールアドレス').fill(user.email);
    await page.getByLabel('パスワード').fill(user.password);
    await page.getByRole('button', { name: '登録する' }).click();
    await expect(page.getByLabel('確認コード')).toBeVisible();

    // 2. コードの代わりに、管理用 API で確認済みにする
    await cognito.send(new AdminConfirmSignUpCommand({
      UserPoolId: poolId,
      Username: user.email,
    }));

    // 3. 画面でログイン
    await page.goto('/login');
    await page.getByLabel('メールアドレス').fill(user.email);
    await page.getByLabel('パスワード').fill(user.password);
    await page.getByRole('button', { name: 'ログイン' }).click();
    await expect(page.getByRole('heading', { name: 'ホーム' })).toBeVisible();

    await use(page);
  },
});
```

```ts
// e2e/home.spec.ts — テストはログインの操作を書かない
import { test } from './fixtures';
import { expect } from '@playwright/test';

test('ホームに自分のメールアドレスが出る', async ({ home, user }) => {
  await expect(home.getByText(user.email)).toBeVisible();
});
```

- パスワードを `console.log` しない。
  エラーの文にも入れない（[7 章の CI 変数](#ci-変数とログ)）
- `CI_PIPELINE_ID` は GitLab の定義済みの変数。
  どの実行で作ったユーザーかを、後から名前で追える

### 宛先

- 名前は `e2e-<実行 ID>-<乱数>`。
  1 回の実行で何人も作るので、実行 ID の後ろに乱数を足す
- 実在の人に届かない宛先にする。
  候補は、予約済みのドメイン（`example.com`・`.test` など）か、SES のメールボックスシミュレーター

**ただし、画面から登録するたびに、Cognito が確認コードのメールを送る**。
予約済みのドメインは「届かない」だけで、「送らない」わけではない。

| Cognito の送り方 | 予約済みのドメインに送ると |
|---|---|
| 既定（Cognito が送る） | 1 日 50 通で止まる |
| 自分の SES | バウンスになり、率が上がる |

- 既定のメールの上限は、AWS アカウント全体で共有する（開発・ステージングのプールも）。
  送信の上限にかかると、`SignUp` がエラーを返すことがある
- SES は、バウンス率が 5% 以上で見直し、10% 以上で送信を止めることがある（[事実](../facts/signup-and-email-testing.md#送信の評価バウンス率)）。
  本番と同じアカウントの SES なら、本番のメールまで止まりうる
- `example.com` は Null MX、`.test` は DNS に無い。
  SES がこれをバウンス率に数えるかは公式に書かれていないので、数える前提で考える（[予約済みのドメインに送ったとき](../facts/test-state-and-cleanup.md#1-予約済みのドメインに送ったとき)）

選び方:

- **おすすめ**: E2E のプールは自分の SES で送り、宛先を `success+e2e-<実行 ID>-<乱数>@simulator.amazonses.com` にする。
  シミュレーターへの送信は、送信の上限にもバウンス率にも数えず、サンドボックスのままでも送れる（料金は普通のメールと同じ）
- 予約済みのドメインのままにするなら、E2E のプールにカスタム送信者のトリガーを付け、`e2e-` の宛先には送らないようにする。
  KMS の鍵と Lambda が要る。
  送らずに VPC の Mailpit へ回せば、中身も読める（[Cognito のメールのリンクを E2E で読む](cognito-email-link-e2e.md)）
- 管理用 API でメールを送らずに作る段階（`AdminCreateUser` に `SUPPRESS`）なら、予約済みのドメインでよい。
  ただし確認後のトリガーが動かない（[6 章](#6-確認後のトリガー)）
- 夜間に本物の受信箱から読む 1 本は、自分で受けられるドメインを使う（[受信箱の選び方](signup-onboarding-email-tests.md#3-テスト用の受信箱の選び方)）

### 後片付け

- テストの後で `AdminDeleteUser` で消すか、夜にまとめて消す。
  どちらでもよい
- 夜は、`ListUsers` の前方一致（`email ^= "success+e2e-"`）で探す。
  作ってから 1 日以上たったものだけを消し、動いている実行のユーザーを消さない
- `ListUsers` が 1 回で返すのは 60 件まで。
  `PaginationToken` で続きを読む
- 確認後のトリガーでアプリの DB に行を作っているなら、そちらも消す
- 管理用 API を使わずに消す方法（自分のトークンで `DeleteUser`・AWS の中の夜のジョブ）と DB の片付けは、[E2E の状態づくりと後片付け](test-state-and-cleanup.md)

```ts
// e2e/cleanup.ts — 夜のジョブで動かす
import {
  AdminDeleteUserCommand,
  CognitoIdentityProviderClient,
  ListUsersCommand,
} from '@aws-sdk/client-cognito-identity-provider';

const cognito = new CognitoIdentityProviderClient({});
const poolId = process.env.E2E_USER_POOL_ID!;
const dayAgo = Date.now() - 24 * 60 * 60 * 1000;

// 先に全部を集めてから消す（読みながら消すと、続きの位置がずれる）
const names: string[] = [];
let token: string | undefined;
do {
  const res = await cognito.send(new ListUsersCommand({
    UserPoolId: poolId,
    Filter: 'email ^= "success+e2e-"',
    Limit: 60,
    PaginationToken: token,
  }));
  for (const u of res.Users ?? []) {
    if (u.Username && u.UserCreateDate && u.UserCreateDate.getTime() < dayAgo) {
      names.push(u.Username);
    }
  }
  token = res.PaginationToken;
} while (token);

for (const name of names) {
  await cognito.send(new AdminDeleteUserCommand({
    UserPoolId: poolId,
    Username: name,
  }));
}
```

---

## 6. 確認後のトリガー

確認後（post confirmation）のトリガーで、アプリの DB に会員の行を作る作りはよくある。
ユーザーをどの API で作るかで、このトリガーが動くかが変わる（[事実](../facts/signup-and-email-testing.md#管理用-api-とトリガー)）。

| 作り方 | 確認後のトリガー |
|---|---|
| 画面か `SignUp` → `AdminConfirmSignUp` | 動く |
| `AdminCreateUser` ＋ `AdminSetUserPassword` | 動かない |

- 今のフィクスチャ（画面で登録 → `AdminConfirmSignUp`）は、本番と同じくトリガーが動く
- ユーザーを API で作る段階に進むときは、`SignUp` ＋ `AdminConfirmSignUp` にする。
  `AdminCreateUser` にすると、アプリの DB に行ができず、ホームが出ない・API が 404 を返す、などで落ちる
- E2E のプールにも、本番と同じトリガーを付ける。
  付け忘れると、テストだけが別の道を通る

### メールアドレスの検証

- 管理者が確認したアカウントは、メールアドレスが検証済みにならないことがある（公式ドキュメント）
- メールアドレスを**エイリアス**にしたプールでは、検証済みでないとそのアドレスでサインインできない。
  メールアドレスを**ユーザー名**にしたプールなら、サインインには検証が要らない
- 検証済みが要るなら、`AdminUpdateUserAttributes` で `email_verified` を `true` にする。
  確認のメールは送られない

---

## 7. CI の権限

### IAM のポリシー

対象は E2E 用のプールの ARN だけにし、操作も要るものだけにする。

| ジョブ | 要る操作 |
|---|---|
| E2E | `AdminConfirmSignUp`・`AdminDeleteUser` |
| 夜の後片付け | `ListUsers`・`AdminDeleteUser` |
| 検証済みが要るなら | `AdminUpdateUserAttributes` |

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "cognito-idp:AdminConfirmSignUp",
        "cognito-idp:AdminDeleteUser"
      ],
      "Resource": "arn:aws:cognito-idp:ap-northeast-1:111122223333:userpool/ap-northeast-1_EXAMPLE"
    }
  ]
}
```

- 画面からの会員登録・ログイン（`SignUp`・`InitiateAuth`）は、IAM の権限が要らない
- 本番のプールには、どのロールも触れないようにする。
  本番とは別のプールにし、できれば別のアカウントにする

### GitLab の OIDC で借りる

ジョブごとに ID トークンを作り、AWS のロールを引き受ける。
長く使える鍵を、CI の変数にもランナーにも置かない。

```yaml
e2e:
  id_tokens:
    AWS_ID_TOKEN:
      aud: https://gitlab.example.com
  variables:
    AWS_REGION: ap-northeast-1   # SDK はリージョンが無いと動かない
  script:
    # AWS の SDK は、この 2 つの変数があればロールを引き受ける
    - export AWS_WEB_IDENTITY_TOKEN_FILE="$(mktemp)"
    - echo "$AWS_ID_TOKEN" > "$AWS_WEB_IDENTITY_TOKEN_FILE"
    - export AWS_ROLE_ARN="$E2E_ROLE_ARN"
    - npx playwright test
```

ロールの信頼ポリシー（抜粋）:

```json
{
  "Effect": "Allow",
  "Principal": {
    "Federated": "arn:aws:iam::111122223333:oidc-provider/gitlab.example.com"
  },
  "Action": "sts:AssumeRoleWithWebIdentity",
  "Condition": {
    "StringEquals": {
      "gitlab.example.com:aud": "https://gitlab.example.com",
      "gitlab.example.com:sub": "project_path:mygroup/myproject:ref_type:branch:ref:main"
    }
  }
}
```

- **自前の GitLab では、AWS の条件に使えるのは `sub` と `aud` だけ**。
  GitLab.com なら `ref_protected` なども条件にできる
- `sub` の既定は、プロジェクトのパス・ref の種類・ref の名前。
  保護したブランチの名前で絞る
- GitLab 18.7 から、`sub` に `ref_protected` や、環境を指定したジョブでは `environment_protected`・`deployment_tier` を含められる。
  特定の環境に限るなら、これと GitLab の保護された環境（動かせる人を絞る）を組み合わせる
- AWS は、GitLab の `/.well-known/openid-configuration` と公開鍵（JWKS）を取りに来る。
  GitLab がインターネットから見えないなら、GitLab のドキュメントにある回避の方法（設定と公開鍵を S3 などに置く）を使う
- トークンのファイルは、作業フォルダーの外（`mktemp`）に置く。
  作業フォルダーは、次のジョブに残ることがあるため

### MR のジョブのロール

MR の E2E もこのフィクスチャを使うので、管理用 API が要る。
MR のジョブは保護されたブランチで動かないので、ロールを 2 つに分ける。

- **MR 用**: E2E 専用のプールだけを触れる。
  `sub` はプロジェクトで絞る（`project_path:mygroup/myproject:*` を `StringLike` で）
- **保護ブランチ用**: ステージングのプールを触れる。
  `sub` を main などの保護したブランチに絞る

MR 用のロールは「MR を出せる人なら誰でも使える」と考える。
だから、届く範囲を E2E 専用のプールにとどめる（[ランナーを分ける](auth-test-design.md#7-ランナーを分ける)）。
runner にこの権限を持たせない案（自動確認・受信箱・夜のジョブなど）は、[E2E の状態づくりと後片付け](test-state-and-cleanup.md)で比べている。

### ランナーの EC2 のロールに付けない

- EC2 に付けたロールは、そのランナーで動く全部のジョブが使える。
  MR のジョブも、依存パッケージのスクリプトも使える
- ランナーの EC2 には、Cognito の権限を付けない。
  要るジョブだけが OIDC で借りる
- OIDC に移しても、EC2 にロールが残っていれば、OIDC を使わないジョブがそれを使える。
  EC2 のロールは外す

### CI 変数とログ

- **実行時に作ったパスワードは、CI 変数ではないのでマスクされない**。
  ログに出さない（`console.log` しない、エラーの文に入れない）
- CI 変数に置くのは、ロールの ARN・プールの ID など、それだけでは使えない値にする
- 秘密を置くなら、Masked（8 文字以上・1 行・空白なし）と Protected にする。
  保存したあと画面で見せたくないなら「Masked and hidden」
- マスクは「漏れない」保証ではない（GitLab のドキュメント）。
  ログに出さない書き方が先

---

## 8. トレースとレポート

各テストでログインするので、失敗したテストのトレースには、どれにも次が入る。

- `fill()` で入れたパスワード（操作の引数・入力欄のスナップショット）
- 会員登録の通信の本文（`SignUp` の本文にパスワードが入る）
- Cognito の応答のトークンと、API に送るヘッダー

setup のプロジェクトだけトレースを切る手は、今は使えない（setup が無い）。
だから、残し方を絞る。

```ts
// playwright.config.ts（抜粋）
export default defineConfig({
  // 成功したテストのトレースは消す
  use: { trace: 'retain-on-failure' },
});
```

```yaml
e2e:
  artifacts:
    when: on_failure       # 失敗したときだけ上げる
    access: developer      # 匿名・Guest・Reporter に見せない
    expire_in: 7 days
    paths: [playwright-report/, test-results/]
```

- 使い捨てのユーザーなら、トレースのパスワードは、ユーザーを消した後は使えない
- トークンは、E2E 用のアプリクライアントで有効期間を短くする（[漏れても効く時間を短くする](auth-test-design.md#漏れても効く時間を短くする)）
- トレースは機密として扱い、チャットや課題に貼らない。
  AI エージェントに渡すのは、テスト用の環境の、有効期間の短いトークンのものだけ

---

## 9. 守る順番

手を付ける順に並べる。
上ほど、ほかが破れたときにも被害を小さくする。

1. **本番と別のプール・最小の権限・本物のデータを使わない**: 漏れても届く範囲を決める
2. **実行時に渡す**: 長く置く秘密を無くす（OIDC のロール、その場で作るパスワード）
3. **トークンの有効期間を短くする**: E2E 用のアプリクライアントで
4. **成果物を絞る**: 失敗したときだけ、見る人を絞り、短く消す
5. **将来は API でログインする**: 画面での入力をやめ、本物のログインの API で状態を作る。
   トレースに入力の記録が残らない

- 5 は BFF やパスキーに変えるときに考える。
  テスト専用のログインの口は作らない
- 1〜4 は、今のフィクスチャのままでできる

---

## 10. 増えたときの順番

### ワーカーごとに 1 ユーザー

- 登録をワーカーごとに 1 回にする。
  ログインはテストごとに要る（トークンがメモリにあるため）
- 状態を変えるテスト（パスワードの変更・退会）は、テストごとのユーザーのまま
- 名前は乱数で作る。
  ワーカーが失敗で入れ替わると、同じ `parallelIndex` の新しいワーカーができるので、番号だけだと名前がぶつかる

```ts
// e2e/fixtures.ts（① の形）
export const test = base.extend<{ home: Page }, { workerUser: User }>({
  workerUser: [async ({ browser }, use) => {
    const user = newUser();
    const page = await browser.newPage();
    await signUpAndConfirm(page, user);  // 5 章の 1・2
    await page.close();
    await use(user);
    await deleteUser(user);
  }, { scope: 'worker' }],

  home: async ({ page, workerUser }, use) => {
    await logIn(page, workerUser);       // 5 章の 3
    await use(page);
  },
});
```

### ユーザーを API で作る

- フィクスチャの中を、画面の登録から `SignUp` の API ＋ `AdminConfirmSignUp` に変える（[6 章](#6-確認後のトリガー)）
- 会員登録の画面を通らなくなるので、会員登録の E2E を別に 1 本持つ
- テストは変えない

```ts
// 画面の登録の代わり（SignUp は IAM の権限が要らない）
await cognito.send(new SignUpCommand({
  ClientId: process.env.E2E_CLIENT_ID!,
  Username: user.email,
  Password: user.password,
  UserAttributes: [{ Name: 'email', Value: user.email }],
}));
await cognito.send(new AdminConfirmSignUpCommand({
  UserPoolId: poolId,
  Username: user.email,
}));
```

### storageState

- BFF のクッキーにしたら、setup プロジェクトで 1 回ログインし、状態を保存する（[3 章](#bff-にしたら)）
- ワーカーごとのユーザーなら、Playwright のドキュメントの「並列のワーカーごとに 1 アカウント」の形になる

### Page Object

- 同じ画面の操作が、いくつものテストやフィクスチャに出てきたら入れる
- 最初は、フィクスチャの中の登録とログインの操作を関数にする。
  それが最初の Page Object になる
- テストの数が少ないうちは、フィクスチャだけで足りる

### スモーク・夜・シャード

- MR は `@smoke` を付けた入口と目的の流れだけ。
  全部は main の後と夜間（[CI の設計](ci-pipeline.md)）
- GitLab は `parallel` でジョブを分け、Playwright の `--shard` に番号を渡す

```yaml
e2e-nightly:
  parallel: 4
  script:
    - npx playwright test --shard="$CI_NODE_INDEX/$CI_NODE_TOTAL"
```

- レポートは、各シャードで blob の形で出し、後のジョブで `merge-reports` でまとめる
- シャードとワーカーを増やすと、作るユーザーも増える（MAU）

---

## 11. パスキーにしたら

- **Playwright の仮想認証器（`browserContext.credentials`）で試す**。
  v1.61 からあり、実物の鍵は要らず、どのブラウザでも動く（[事実](../facts/e2e-authentication.md#10-パスキーwebauthn)）
- Chrome の DevTools Protocol の仮想認証器（`WebAuthn.addVirtualAuthenticator`）は、Chromium だけ。
  Playwright が古いときの方法として考える
- 流れ: `install()` をページが WebAuthn に触れる前に呼ぶ → 画面でパスキーを登録 → ログアウト → パスキーでログイン
- 登録したパスキーは `credentials.get()` で取り出し、別のテストに `create()` で入れられる。
  v1.62 からは `storageState({ credentials: true })` で状態ごと保存できる
- **パスワードを入れないので、トレースに残るのはトークンだけになる**
- フィクスチャの中を「登録 → パスキーの登録 → パスキーでログイン」に変える。
  テストは変えない
- パスキーにしても、登録時の確認・復旧・メールの OTP でメールは残る（[パスキーにしたら（メール）](cognito-email-link-e2e.md#8-パスキーにしたら)）

Cognito の側の条件:

- パスキーは Essentials 以上の機能プランで、選択式の認証（`USER_AUTH`）だけで使える
- パスキーの登録の API はアクセストークンが要る。
  先にサインインしてから登録する
- RP ID（リライングパーティ ID）を、テストで開く URL のドメインに合わせる。
  合わないと、ブラウザが登録を断る
