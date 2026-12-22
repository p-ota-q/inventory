# 認証・認可のある E2E テスト

> - **結論**: 方法は状態の使い回し・トークンの取得・偽の IdP・テスト用のテナントの 4 つ。
> - **読むとき**: Cognito・Entra ID・Easy Auth・ALB の E2E で、公式の方法と制約を確かめるとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

Cognito・Entra ID・Easy Auth・ALB

> **事実のまとめ**。
> 公式ドキュメントにある方法と制約を出典つきで並べる。
> コード例は公式の例を元に短くしたもの。
> どの方法を選ぶかの考察は [design/auth-test-design.md](../design/auth-test-design.md) に分ける。
> 調べた日: 2026-12-03（9 節は 2026-12-12。1・2・8・9 節の一部と 10 節は 2026-12-16）

## まとめ

- **方法は 4 つ**
  1. **UI で 1 回ログインし、状態を保存して使い回す**（Playwright の setup プロジェクト ＋ `storageState`、Cypress の `cy.session()`）
  2. **API・SDK でトークンを取り、ブラウザに入れる**（プログラムによるログイン）
  3. **テスト用の IdP（モックの OIDC サーバー）に差し替える**
  4. 本物の IdP に、**テスト専用のテナント・ユーザープール・ユーザー**を用意する（1・2 と組み合わせる）
- **Playwright の `storageState` は sessionStorage を含まない**。
  MSAL.js（Entra ID）の既定のキャッシュは sessionStorage なので、そのままでは使い回せない（自分で保存・復元する）
- **保存されるのは、ブラウザに残るものだけ**: クッキー・localStorage と、任意で IndexedDB・OPFS・仮想の WebAuthn のクレデンシャル。
  JavaScript の変数（メモリ）に置いたトークンは入らない
- **Cognito**: `AdminSetUserPassword --permanent` で確認済みのテストユーザーを作れる。
  そのユーザーで、`ADMIN_USER_PASSWORD_AUTH`（または `USER_PASSWORD_AUTH`）でトークンを取れる。
  Amplify は既定でトークンを localStorage に置く
- **Entra ID**: Microsoft のドキュメントは、自動テストに **ROPC** を使う方法を載せているが、**別のテスト用テナント・テストユーザーに限る**としている。
  ROPC は MFA と両立せず、本番では使わない
- **クッキーでセッションを持つ構成**（Easy Auth・ALB の認証・BFF）は、UI で 1 回ログインすれば `storageState` で使い回せる。
  ALB が後ろに渡す `x-amzn-oidc-data` は、後ろのサーバーが署名を検証しなければならない
- **MFA**: 認証アプリの TOTP なら、秘密鍵からコードを生成して自動化できる。
  SMS やプッシュ通知はこの方法では自動化できない
- **認証の状態のファイルは秘密情報**。
  リポジトリに入れない
- **トレースにも資格情報が平文で入る**。
  手元で確かめると、パスワード（入力の値・スナップショット・リクエストの本文）、トークン、クッキーが入っていた。
  HTML レポートにもトレースがコピーされる
- **CI のランナーで動くジョブは、そのランナーの秘密と VM のロールを使える**。
  GitHub は環境（environment）の承認とデプロイできるブランチ、GitLab は保護されたランナーと保護された変数で、レビュー前のコードに渡すものを絞れる
- **GitLab から AWS へ OIDC で入るとき、自前の GitLab では、信頼ポリシーの条件に使えるのは `sub` と `aud` だけ**。
  AWS が GitLab の公開鍵を取りに来るので、GitLab はインターネットから見える必要がある（回避の方法あり）
- **Cognito の料金は MAU で数える**: サインアップ・サインイン・トークンの更新があったユーザーを、その月に 1 人と数える
- **パスキーのテスト**: Playwright v1.61 から、仮想の WebAuthn 認証器（`browserContext.credentials`）がある。
  どのブラウザでも動く

関連: [E2E の実装方法](e2e-tools-and-architectures.md)、既存のメモ（[Cognito を使う SPA](../../aws/cognito-spa-auth.md)、[BFF と ALB](../../aws/bff-and-alb-auth.md)、[Easy Auth と nginx](../../azure/easy-auth-token-relay.md)、[SPA の認証構成パターン](../../web-security/spa-auth-architecture.md)）

---

## 1. UI で 1 回ログインして使い回す

### Playwright の setup プロジェクト

```ts
// playwright.config.ts
export default defineConfig({
  projects: [
    { name: 'setup', testMatch: /.*\.setup\.ts/ },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], storageState: 'playwright/.auth/user.json' },
      dependencies: ['setup'],
    },
  ],
});
```

```ts
// tests/auth.setup.ts
import { test as setup, expect } from '@playwright/test';

const authFile = 'playwright/.auth/user.json';

setup('ログイン', async ({ page }) => {
  await page.goto('/');
  // IdP のログイン画面で入力する（画面の作りは IdP ごとに違う）
  await page.getByLabel('Email').fill(process.env.E2E_USER!);
  await page.getByLabel('Password').fill(process.env.E2E_PASSWORD!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('button', { name: 'ログアウト' })).toBeVisible();
  await page.context().storageState({ path: authFile });
});
```

- **保存されるもの**: クッキー、localStorage。
  任意で次も入れられる
  - `indexedDB: true` で IndexedDB（v1.51〜）
  - `opfs: true` で OPFS（origin private file system、v1.63〜）
  - `credentials: true` で仮想の WebAuthn のクレデンシャル（パスキー、v1.62〜）
- **保存されないもの**: **sessionStorage**（Playwright に永続化の API が無い。`page.evaluate` で取り出し、`addInitScript` で戻す例がドキュメントにある）。
  `storageState()` の説明に挙がるのは上のものだけで、JavaScript の変数（メモリ）の値は含まれない
- **共有アカウントでよい場合**: サーバー側の状態を変えないテストで、全テストが同じアカウントで同時に動いても干渉しないとき
- **状態を変えるテスト**: **並列のワーカーごとに別アカウント**を使う（`parallelIndex` でアカウントを選ぶ、worker スコープのフィクスチャの例がある）。
  ワーカーが失敗などで入れ替わると、新しいワーカーは同じ `parallelIndex` と新しい `workerIndex` を持つ（[Parallelism](https://playwright.dev/docs/test-parallel)）
- **複数の役割**: 役割ごとに setup を書いて `admin.json`・`user.json` を作り、`test.use({ storageState: ... })` で切り替える。
  1 つのテストで 2 つの役割を使うなら、役割ごとに `browser.newContext()`
- **期限切れ**: 保存した状態は自分で消すか、毎回消える `outputDir` に置く
- **セキュリティ**: 状態のファイルにはなりすましに使えるクッキーやヘッダーが入る。
  `playwright/.auth` を `.gitignore` に入れ、リポジトリに入れない

- 出典: [Playwright: Authentication](https://playwright.dev/docs/auth)、[BrowserContext.storageState](https://playwright.dev/docs/api/class-browsercontext#browser-context-storage-state)、[リリースノート](https://playwright.dev/docs/release-notes)

### Cypress

- `cy.session()` でログインの状態をキャッシュする
- v12 から `cy.origin()` で IdP のドメインの画面を操作できる。
  Cognito の公式ガイドは、**プログラムによるログインを「従来の勧め（legacy）」とし、`cy.origin()` で画面からログインする方法を勧めている**
- Entra ID（Azure AD）の公式ガイドは、`cy.origin()` で `login.microsoftonline.com` を操作している。
  `experimentalModifyObstructiveThirdPartyCode` も有効にしている
- 出典: [Cypress: Amazon Cognito Authentication](https://docs.cypress.io/app/guides/authentication-testing/amazon-cognito-authentication)、[Cypress: Azure Active Directory Authentication](https://docs.cypress.io/app/guides/authentication-testing/azure-active-directory-authentication)

---

## 2. Amazon Cognito

### テストユーザーを作る

```bash
# 招待メールを送らずに作る
aws cognito-idp admin-create-user \
  --user-pool-id "$POOL_ID" --username e2e-user@example.com \
  --message-action SUPPRESS

# 恒久のパスワードにする（FORCE_CHANGE_PASSWORD を避ける）
aws cognito-idp admin-set-user-password \
  --user-pool-id "$POOL_ID" --username e2e-user@example.com \
  --password "$E2E_PASSWORD" --permanent
```

- 一時パスワードのままだと、次のサインインで `NEW_PASSWORD_REQUIRED` のチャレンジが返る。
  `--permanent` で状態が CONFIRMED になる
- 出典: [AdminSetUserPassword](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AdminSetUserPassword.html)、[AdminCreateUser](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AdminCreateUser.html)

### トークンをプログラムで取る

- `AdminInitiateAuth`
  - フロー: `ADMIN_USER_PASSWORD_AUTH`
  - 必要なもの: AWS の認証情報（IAM）。
    アプリクライアントで `ALLOW_ADMIN_USER_PASSWORD_AUTH` を許可
- `InitiateAuth`
  - フロー: `USER_PASSWORD_AUTH`
  - 必要なもの: アプリクライアントで `ALLOW_USER_PASSWORD_AUTH` を許可

- アプリクライアントにシークレットがある場合は、`AuthParameters` に `SECRET_HASH` も要る

```ts
import { CognitoIdentityProviderClient, AdminInitiateAuthCommand } from '@aws-sdk/client-cognito-identity-provider';

const client = new CognitoIdentityProviderClient({ region: 'ap-northeast-1' });
const res = await client.send(new AdminInitiateAuthCommand({
  UserPoolId: process.env.POOL_ID!,
  ClientId: process.env.CLIENT_ID!,
  AuthFlow: 'ADMIN_USER_PASSWORD_AUTH',
  AuthParameters: { USERNAME: process.env.E2E_USER!, PASSWORD: process.env.E2E_PASSWORD! },
}));
const { IdToken, AccessToken, RefreshToken } = res.AuthenticationResult!;
```

- 出典: [AdminInitiateAuth](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AdminInitiateAuth.html)

### ブラウザに入れる（Amplify の場合）

- Amplify は**既定でトークンを localStorage に保存する**
- Cypress の旧ガイドは、Amplify でログインしたあと localStorage に値を入れる方法を載せていた（現在は legacy 扱い）
- localStorage のキーの形は Amplify の内部実装で、バージョンで変わりうる。
  Amplify v6 のソースでは、`CognitoIdentityServiceProvider.<アプリクライアント ID>.<ユーザー名>.accessToken`。
  `idToken`・`refreshToken` も同じ形。
  ほかに `CognitoIdentityServiceProvider.<アプリクライアント ID>.LastAuthUser`。
  実際のアプリでログイン後の localStorage を見て合わせる

```ts
// 例: Playwright で、取ったトークンを localStorage に入れてから画面を開く
const prefix = `CognitoIdentityServiceProvider.${clientId}`;
await page.addInitScript(([prefix, username, tokens]) => {
  localStorage.setItem(`${prefix}.LastAuthUser`, username);
  localStorage.setItem(`${prefix}.${username}.idToken`, tokens.id);
  localStorage.setItem(`${prefix}.${username}.accessToken`, tokens.access);
  localStorage.setItem(`${prefix}.${username}.refreshToken`, tokens.refresh);
}, [prefix, username, { id: IdToken, access: AccessToken, refresh: RefreshToken }] as const);
await page.goto('/');
```

- 出典: [Amplify: Tokens and credentials](https://docs.amplify.aws/vue/build-a-backend/auth/concepts/tokens-and-credentials/)、[amplify-js の TokenStore](https://github.com/aws-amplify/amplify-js/tree/main/packages/auth/src/providers/cognito/tokenProvider)、[Cypress: Amazon Cognito Authentication](https://docs.cypress.io/app/guides/authentication-testing/amazon-cognito-authentication)

### MFA（TOTP）

- `AssociateSoftwareToken` で TOTP の秘密鍵（SecretCode）が返る。
  秘密鍵があれば、テストでコードを生成できる（`otplib`・`otpauth` など）
- 秘密鍵は Base32。
  CI のシークレットに置き、コードは入力の直前に生成する（30 秒で変わる）
- 出典: [AssociateSoftwareToken](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AssociateSoftwareToken.html)、[Checkly: Bypass TOTP with Playwright](https://www.checklyhq.com/learn/playwright/bypass-totp/)

### テストユーザーと料金

- **MAU**: その月に、サインアップ・サインイン・サインアウト・トークンの更新・パスワードの変更・属性の更新などがあったユーザーを、1 人と数える
- 数えない操作もある: `ListUsers`・`AdminResetUserPassword`・CSV の取り込み。
  `AdminGetUser`・`AdminSetUserPassword` は数える
- **無料枠**: Lite と Essentials は、直接サインインする利用者について、アカウントか組織あたり月 10,000 MAU。
  Plus には無料枠が無い
- 出典: [Amazon Cognito の料金](https://aws.amazon.com/cognito/pricing/)、[Quotas in Amazon Cognito](https://docs.aws.amazon.com/cognito/latest/developerguide/quotas.html)

### IAM で操作とプールを絞る

- `AdminConfirmSignUp`・`AdminDeleteUser`・`ListUsers` などの管理用の操作は、IAM のポリシーでリソースにユーザープールの ARN を指定できる。
  形は `arn:aws:cognito-idp:<リージョン>:<アカウント>:userpool/<プールの ID>`
- `SignUp` は、IAM のポリシーを評価しない（IAM の認証情報なしで呼べる）。
  本文に `Password` が入る
- 出典: [Actions, resources, and condition keys for Amazon Cognito User Pools](https://docs.aws.amazon.com/service-authorization/latest/reference/list_amazoncognitouserpools.html)、[SignUp](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_SignUp.html)

### Cognito をローカルで代替する

- [moto](https://docs.getmoto.org/)
  - 内容: Cognito の API（ユーザープール・`AdminInitiateAuth` など）と JWT・JWKS を模す
  - 注意: ブラウザのログイン画面（マネージドログイン）を使うフローに対応しているかは、各ツールのドキュメントで確かめる
- [cognito-local](https://github.com/jagregory/cognito-local)
  - 内容: Cognito の SDK の API を模すエミュレーター
  - 注意: 同上
- [LocalStack](https://docs.localstack.cloud/aws/services/cognito/)
  - 内容: Cognito を模す
  - 注意: Cognito は有料の機能。
    2026-03 から LocalStack 自体の起動にアカウントのトークンが必要

- 出典: [LocalStack: single image](https://blog.localstack.cloud/localstack-single-image-next-steps/)、[LocalStack: Cognito](https://docs.localstack.cloud/aws/services/cognito/)

---

## 3. Microsoft Entra ID

### Microsoft の文書の要点

文書の題は「自動統合テストを実行する」。

- **フロー**: **ROPC**（ユーザー名とパスワードでトークンを取る）。
  対話のサインインは自動化しにくいため
- **前提**: 「本番では ROPC を使わない。**別のテスト用テナント**で、**テストユーザー**だけに使う」
- **アプリ登録**: 本番とは別の登録。
  「パブリック クライアント フローを許可」を有効にする
- **同意**: 事前に同意しておく。
  強い権限は付けない
- **MFA**: テナントの条件付きアクセスが MFA を必須にしていると ROPC は動かないので、**テストユーザーとテストアプリを MFA のポリシーから除外する**
- **資格情報**: テストユーザーのパスワードは Azure Key Vault のシークレットに置く
- **ライブラリ**: .NET は MSAL（`AcquireTokenByUsernamePassword`）、JavaScript は `@azure/msal-node` と `@playwright/test`

- Playwright の例: msal-node の ROPC でトークンを取り、トークンキャッシュの中身をブラウザの **sessionStorage** に入れてから、ページを再読み込みする

```ts
// Microsoft のドキュメントの例を短くしたもの
const pca = new PublicClientApplication({ auth: { clientId, authority: `https://login.microsoftonline.com/${tenantId}` } });
await pca.acquireTokenByUsernamePassword({ username, password, scopes: ['User.Read'] });
const cache = pca.getTokenCache().getKVStore();

await page.context().addInitScript((cache) => {
  for (const [key, value] of Object.entries(cache)) {
    sessionStorage.setItem(key, JSON.stringify(value));
  }
}, cache);
await page.reload();
```

- 出典: [Run automated integration tests](https://learn.microsoft.com/entra/identity-platform/test-automate-integration-testing)

### ROPC の制約（Microsoft のドキュメント）

- Microsoft は ROPC を**勧めない**。
  MFA と両立しない。
  ほかのフローが使えないときだけ使う
- 個人の Microsoft アカウント、パスワードの無いアカウント（SMS サインイン・FIDO・Authenticator）、多くのフェデレーションの構成では使えない
- 「MFA が広がるにつれ、MFA を通ったトークンしか受け付けない Microsoft の API が出てくる。**ROPC に頼るアプリやテスト環境は締め出される**」
- ユーザーのいない CI のスクリプトは、サービスプリンシパル（マネージド ID・フェデレーション資格情報・証明書）を使う
- 出典: [OAuth 2.0 Resource Owner Password Credentials](https://learn.microsoft.com/entra/identity-platform/v2-oauth-ropc)

### テスト環境（テナント）の作り方

- 本番のテナントで MFA など**ユーザーの操作が必須のポリシー**があると、自動のサインインはできない。
  そういう場合はテスト用テナントを使う
- テスト用テナントは Microsoft 365 開発者プログラムで作るのが勧め。
  アプリ登録は本番と分ける
- 本番に移ったときに想定外にブロックされないよう、**条件付きアクセスのポリシーをテスト用テナントにも再現する**ことを勧めている（上の「MFA から除外する」とは両立させる工夫が要る）
- 出典: [Set up a test environment](https://learn.microsoft.com/entra/identity-platform/test-setup-environment)

### MSAL.js とブラウザのストレージ

- MSAL.js（`@azure/msal-browser`）の既定の `cacheLocation` は **sessionStorage**（ほかに localStorage を選べる）
- Playwright の `storageState` は sessionStorage を保存しないので、UI ログインの状態をそのまま使い回すには、sessionStorage を自分で保存・復元する
- 出典: [msal-browser: Configuration](https://github.com/AzureAD/microsoft-authentication-library-for-js/blob/dev/lib/msal-browser/docs/configuration.md)、[msal-browser: Caching](https://github.com/AzureAD/microsoft-authentication-library-for-js/blob/dev/lib/msal-browser/docs/caching.md)、[Playwright: Authentication](https://playwright.dev/docs/auth)

### MFA のあるアカウントで UI ログインする例

- 認証アプリを「別の認証アプリ」として登録し、表示された秘密鍵から TOTP を生成して Playwright でログインする例がある
- 出典: [Automating Microsoft 365 login with MFA in Playwright tests（Elio Struyf）](https://eliostruyf.com/automating-microsoft-365-login-mfa-playwright-tests)

---

## 4. App Service の認証（Easy Auth）

- **ブラウザ**: `/.auth/login/aad` からサインインすると、セッションのクッキーが発行される。
  クッキーなので `storageState` で使い回せる
- **クライアント主導のサインイン**: IdP の SDK で取ったトークンを `POST /.auth/login/aad`（JSON で `access_token` など）に送ると、App Service のセッショントークンが返る。
  以後のリクエストに **`X-ZUMO-AUTH` ヘッダー**で付ける。
  API のテストに使える
- **サインアウト**: `GET /.auth/logout`

- 出典: [Customize sign-in and sign-out](https://learn.microsoft.com/azure/app-service/configure-authentication-customize-sign-in-out)、[Authentication and authorization in App Service](https://learn.microsoft.com/azure/app-service/overview-authentication-authorization)

---

## 5. ALB の認証・BFF

サーバー側でセッションを持つ構成

- ALB の `authenticate-cognito`・`authenticate-oidc` は、ログイン後に ALB が**セッションのクッキー**を発行する。
  既定の名前は `AWSELBAuthSessionCookie`、既定の有効期間は 7 日
- ALB は後ろのサーバーにヘッダーで利用者の情報を渡す

  | ヘッダー | 内容 | 署名 |
  |---|---|---|
  | `x-amzn-oidc-data` | 利用者のクレーム（JWT） | **あり**（ES256） |
  | `x-amzn-oidc-accesstoken` | IdP のアクセストークン | なし（従来の、検証できないヘッダー） |
  | `x-amzn-oidc-identity` | `sub` | なし |

  `x-amzn-oidc-data` では、後ろのサーバーは署名と、JWT のヘッダーの `signer` が自分の ALB の ARN であることを**確かめなければならない**。

- BFF が HttpOnly のクッキーでセッションを持つ構成も、ブラウザに残るのはクッキー
- Playwright の `storageState` はクッキー（HttpOnly を含む）を保存するので、UI で 1 回ログインした状態を使い回せる
- 出典: [ALB: Authenticate users](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/listener-authenticate-users.html)、[AuthenticateCognitoActionConfig](https://docs.aws.amazon.com/elasticloadbalancing/latest/APIReference/API_AuthenticateCognitoActionConfig.html)、[Playwright: BrowserContext.storageState](https://playwright.dev/docs/api/class-browsercontext#browser-context-storage-state)

---

## 6. テスト用の IdP（モックの OIDC サーバー）

- [mock-oauth2-server](https://github.com/navikt/mock-oauth2-server)（NAV）: テストや Docker Compose 用の OAuth2・OIDC サーバー。
  `ghcr.io/navikt/mock-oauth2-server`。
  発行者（issuer）をパスで分け、任意のクレームのトークンを出せる。
  `/isalive` で起動を確かめる
- [Keycloak](https://www.keycloak.org/): 本格的な IdP をコンテナで動かす。
  Testcontainers のモジュールもある
- [oidc-server-mock](https://github.com/Soluto/oidc-server-mock): IdentityServer ベースのモック

- アプリの JWT の検証先（JWKS の URL・発行者）をモックに向ければ、ロールやクレームを自由に変えたトークンで API を呼べる

---

## 7. 認可（役割ごと）のテスト

- Playwright は役割ごとに状態を保存し、ファイルやブロック単位で切り替える方法を載せている（上の表）
- 同じテストで 2 つの役割（例: 管理者が承認し、一般ユーザーが結果を見る）を扱うなら、役割ごとにブラウザのコンテキストを作る
- 出典: [Playwright: Authentication - Multiple signed in roles](https://playwright.dev/docs/auth#multiple-signed-in-roles)

---

## 8. CI から使う資格情報

- GitHub Actions は OpenID Connect で AWS・Azure にログインでき、**長期の秘密鍵をシークレットに置かなくてよい**
  - AWS: `aws-actions/configure-aws-credentials` で IAM ロールを引き受ける。
    ロールの信頼ポリシーで `token.actions.githubusercontent.com:sub` を絞る
  - Azure: `azure/login` とフェデレーション資格情報
- テストユーザーのパスワードや TOTP の秘密鍵は、CI のシークレットか Key Vault・Secrets Manager に置く
- 出典: [GitHub: OIDC in Azure](https://docs.github.com/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-azure)、[GitHub: OIDC in AWS](https://docs.github.com/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws)

### GitLab から AWS へ OIDC で入る

- ジョブに `id_tokens` を書くと、そのジョブ用の ID トークン（JWT）が変数に入る。
  `aud` を書く
- `sub` の既定は `project_path:{group}/{project}:ref_type:{type}:ref:{branch_name}`。
  ほかに `ref_protected`、環境を指定したジョブでは `environment`・`environment_protected`・`deployment_tier` などのクレームがある
- GitLab 18.7 から、`sub` に `ref_protected` や、環境を指定したジョブでは `environment_protected`・`deployment_tier` を含められる。
  `sub` の形はプロジェクトの設定 `ci_id_token_sub_claim_components` で変えられる
- AWS の信頼ポリシーの例: `gitlab.com:sub` を `project_path:mygroup/myproject:ref_type:branch:ref:main` にする
- **自前の GitLab（Self-Managed・Dedicated）では、AWS の条件に使えるのは `sub` と `aud` だけ**。
  GitLab.com では `ref_protected`・`project_id` なども使える
- IAM の OIDC プロバイダーの URL は `https://` で始まる、公開された URL。
  GitLab のドキュメントは、`.well-known` と `jwks_uri` を引けるよう、GitLab が外から見える必要があるとしている。
  見えない場合に、設定と公開鍵を S3 などに置く方法も書いている
- **保護された環境**: 「Allowed to deploy」で、その環境へのジョブを動かせる役割・人・グループを絞れる

出典:

- [ID token authentication](https://docs.gitlab.com/ci/secrets/id_token_authentication/)
- [Configure OpenID Connect in AWS](https://docs.gitlab.com/ci/cloud_services/aws/)
- [Create an OIDC identity provider in IAM](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_create_oidc.html)
- [Protected environments](https://docs.gitlab.com/ci/environments/protected_environments/)

---

## 9. 資格情報が漏れる経路（トレース・CI のランナー）

> この節は 2026-12-12 に調べた。

### Playwright のトレースに入るもの

- トレースには、操作ごとの DOM のスナップショット・操作のログ・ソースの行・コンソール・通信が入る。
  通信は「request headers, response headers, request body and response body」まで見られる（[Trace viewer](https://playwright.dev/docs/trace-viewer)）
- トレースの中の値を伏せる設定は、公式ドキュメントに見当たらない。
  伏せられるのはスクリーンショットの `mask`（指定した要素を塗りつぶす）だけで、動画には無い（[Page.screenshot](https://playwright.dev/docs/api/class-page#page-screenshot)、[TestOptions](https://playwright.dev/docs/api/class-testoptions)）
- `trace` は、プロジェクトの `use` やファイルの `test.use()` で上書きできる（[Test use options](https://playwright.dev/docs/test-use-options)）。
  値は次から選ぶ
  - `off`・`on`
  - `retain-on-failure`・`retain-on-first-failure`・`retain-on-failure-and-retries`
  - `on-first-retry`・`on-all-retries`
- HTML レポートからトレースを開ける（[Trace viewer](https://playwright.dev/docs/trace-viewer)）

**手元で確かめた結果**（2026-12-12、Playwright 1.66.0・Edge・ローカルのサーバー。ダミーの値を入れて、トレースの zip の中を検索した）

- **パスワード（`fill()` で入力）**: 操作の引数とログ（`fill("…")`）、DOM のスナップショット（`type="password"` の入力欄の値も）、送信したリクエストの本文
- **トークン（localStorage から `Authorization: Bearer` で送る）**: 通信のヘッダー、`storageState()` の戻り値
- **クッキー（HttpOnly）**: 通信の `Cookie`・`Set-Cookie`、`storageState()` の戻り値
- **プログラムによるログイン（`request.post()` でトークンを取り、`page.evaluate()` と `addInitScript()` で localStorage に入れる）**:
  パスワードは API の呼び出しの引数と本文、トークンは応答の本文・`evaluate()` の引数・`addInitScript()` のスクリプト

- 保存した状態から始めたテスト（ログインの操作なし）のトレースにも、通信のヘッダーとしてトークンとクッキーが入った
- `use: { trace: 'off' }` にしたプロジェクトは、トレースのファイルを作らなかった
- HTML レポートの `data/` に、トレースの zip がコピーされた
- テストのコードもソースの表示用に入る（パスワードをコードに直接書くと、そこにも残る）

### CI のログのマスク

- **GitHub Actions**: 秘密はログで伏せられる。
  ただし「Because there are multiple ways a secret value can be transformed, automatic redaction is not guaranteed.」。
  JSON などの構造化データでは伏せられないことがある（[Secure use reference](https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions)）
- **GitLab**: masked の変数は、ジョブのログで `[MASKED]` に置き換わる。
  ただし「Masking a CI/CD variable is not a guaranteed way to prevent malicious users from accessing variable values.」
  - マスクできる値: 1 行で空白が無く、8 文字以上
  - 「Masked and hidden」にすると、保存した後は画面で値を見られない
  - Protected の変数は、保護されたブランチ・タグのパイプラインだけで使える
  - 出典: [CI/CD variables](https://docs.gitlab.com/ci/variables/)

### 成果物の保存期間と、見られる人

- **GitHub Actions**
  - 保存期間: 既定 90 日。
    `actions/upload-artifact` の `retention-days` で 1〜90 日（リポジトリなどの設定の上限まで）（[Downloading workflow artifacts](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-workflow-runs/downloading-workflow-artifacts)、[upload-artifact](https://github.com/actions/upload-artifact)）
  - 見られる人: リポジトリの読み取り権限が要る
- **GitLab**
  - 保存期間: `artifacts:expire_in`。
    書かなければインスタンスの設定
  - 見られる人: `artifacts:access` で `all`（既定。公開のパイプラインなら匿名の人も）・`developer`・`maintainer`（18.4 から）・`none`。
    画面と API にだけ効き、ジョブのトークンからは取れる（[CI/CD YAML](https://docs.gitlab.com/ci/yaml/#artifactsaccess)）

### ランナーと秘密（GitHub Actions）

出典:
[Secure use reference](https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions)、
[Events that trigger workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)、
[Deployments and environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)、
[Managing access to self-hosted runners](https://docs.github.com/en/actions/how-tos/manage-runners/self-hosted-runners/manage-access)、
[OIDC reference](https://docs.github.com/en/actions/reference/security/oidc)

- **フォークからの PR**: `GITHUB_TOKEN` 以外の秘密は渡らない。
  `GITHUB_TOKEN` は読み取りだけ
- **リポジトリの秘密**: 「Any user with write access to your repository has read access to all secrets configured in your repository.」
- **環境（environment）の秘密**: その環境を参照するジョブだけが使える。
  必須のレビュアーがいれば、承認されるまで使えない。
  デプロイできるブランチを「保護されたブランチだけ」などに絞れる。
  ただし、環境と必須のレビューで守っても、セルフホストのランナーで動かすなら同じ危険が残る
- **GitHub ホストのランナー**: 「ephemeral and clean isolated virtual machines」で動く
- **セルフホストのランナー**: ワークフローの信頼できないコードで持続的に乗っ取られうる。
  1 つのランナーが 1 つのジョブだけを動かす保証はなく、コマンドラインの引数に渡した秘密は同じランナーのほかのジョブから `ps` で見える。
  ワークフローを起動できる人は、その環境に触れられる。
  公開リポジトリではほぼ使うべきでない。
  1 ジョブで消える JIT（ジャストインタイム）のランナーを API で作れる
- **ランナーグループ**: 組織（またはエンタープライズ）のランナーをまとめ、使えるリポジトリを絞れる。
  既定では非公開のリポジトリだけが使える。
  ジョブは `runs-on` のラベルとグループでランナーに割り当てられる。
  Enterprise Cloud のドキュメントには、グループを「選んだワークフロー」だけに絞る設定もある。
  ワークフローは `OWNER/REPO/.github/workflows/FILE@REF` で指定する。
  ドキュメントには「Pin non-reusable workflows to a branch. Pin reusable workflows to a branch, tag, or full SHA.」とある。
  この節は Free・Team 向けのページには無い（[Enterprise Cloud: Managing access to self-hosted runners](https://docs.github.com/en/enterprise-cloud@latest/actions/how-tos/manage-runners/self-hosted-runners/manage-access)）。
  **GitLab の保護されたランナーのような「保護されたブランチのジョブだけ」という設定は無い**
- OIDC の `sub`: 環境を参照するジョブは `repo:ORG/REPO:environment:NAME`、PR は `repo:ORG/REPO:pull_request`。
  それ以外はブランチ名入りの `repo:ORG/REPO:ref:refs/heads/BRANCH`。
  クラウドのロールの信頼ポリシーで、これを条件にできる

### ランナーと秘密（GitLab）

出典:
[Configure runners](https://docs.gitlab.com/ci/runners/configure_runners/)、
[CI/CD variables](https://docs.gitlab.com/ci/variables/)、
[Merge request pipelines](https://docs.gitlab.com/ci/pipelines/merge_request_pipelines/)、
[ID token authentication](https://docs.gitlab.com/ci/secrets/id_token_authentication/)、
[Runner security](https://docs.gitlab.com/runner/security/)、
[Use Docker to build Docker images](https://docs.gitlab.com/ci/docker/using_docker_build/)

- **保護されたランナー**: 「To ensure runners don't reveal sensitive information」、保護されたブランチ・タグのジョブだけを動かす設定にできる。
  MR のパイプラインも動かすかは選べる
- **保護された変数**: 保護されたブランチ・タグのパイプラインだけで使える
- **フォークからの MR**: 既定ではフォーク側で、フォークの設定・変数で動く。
  親のメンバーが親のプロジェクトで動かすこともでき、そのときは警告を承認する（フォークの MR は秘密を盗むコードを含みうる）
- ID トークンの `sub`: 既定は `project_path:{group}/{project}:ref_type:{type}:ref:{branch_name}`。
  保護された ref かを示す `ref_protected` もある
- **自前のランナーの危険**: プロジェクトの Developer の役割を持つ人は誰でも、ランナーのある環境を危うくしうる。
  使い捨てでないランナーでは、悪意のあるジョブが、同じランナーを使うほかのリポジトリを危うくしうる。
  shell executor のジョブは、同じサーバーで動くほかのプロジェクトのコードを盗める。
  Docker は非特権モードなら安全とみなせる
- **Docker の特権モード**: 「a user running a CI/CD job could gain full root access to the runner's host system」。
  どうしても使うなら、隔離された使い捨ての VM で、専用のランナーにし、保護されたブランチだけで動かす
- **Docker のソケットの共有**: 特権モードは避けられるが、コンテナの守りを外し、ホストの権限昇格につながる点は同じ。
  ジョブの作るコンテナはランナーの兄弟になり、ボリュームはホストの上でマウントされる

### クラウドの VM に付けたロール

- **AWS**（[Retrieve security credentials](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instance-metadata-security-credentials.html)）:
  「An application on the instance retrieves the security credentials provided by the role from the instance metadata item」
  IMDSv2 のホップの上限が 1 だと、コンテナからの呼び出しに応答が届かないことがあり、コンテナの環境では 2 を検討するよう書いている（[Instance metadata](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instancedata-data-retrieval.html)）
- **Azure**（[Managed identity best practices](https://learn.microsoft.com/en-us/entra/identity/managed-identities-azure-resources/managed-identity-best-practice-recommendations)）:
  > if a user has access to install or execute code on this resource,
  > then the user has access to all the identities assigned/associated to the Azure resource

### トークンの有効期間と失効

- **Cognito**: アプリクライアントごとに設定できる。
  リフレッシュトークンは既定 30 日（60 分〜10 年）、アクセストークンと ID トークンは既定 1 時間（最長 1 日）。
  アクセストークンは 5 分まで短くできる（[Access token](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-the-access-token.html)）（[Refresh tokens](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-the-refresh-token.html)、[UserPoolClientType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_UserPoolClientType.html)）
- **Cognito の失効**: `AdminUserGlobalSignOut` は、Cognito が発行した ID・アクセス・リフレッシュトークンを無効にする。
  ただし失効したトークンも、署名と期限だけを確かめる JWT のライブラリで検証すれば、期限まで有効のまま（[AdminUserGlobalSignOut](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AdminUserGlobalSignOut.html)、[Token revocation](https://docs.aws.amazon.com/cognito/latest/developerguide/token-revocation.html)）
- **Entra ID**: トークンの有効期間のポリシーで変えられるのは、アクセス・ID・SAML のトークン（10 分〜1 日）。
  リフレッシュトークンとセッショントークンは、2021-01-30 から変えられない（[Configurable token lifetimes](https://learn.microsoft.com/en-us/entra/identity-platform/configurable-token-lifetimes)）

---

## 10. パスキー（WebAuthn）

> この節は 2026-12-16 に調べた。

### Playwright の仮想認証器

- `browserContext.credentials`（`Credentials` クラス）は、ブラウザのコンテキストごとの仮想の WebAuthn 認証器（v1.61〜）。
  リリースノートは「no real hardware key required, works in all browsers」と書いている
- `install()`: ページが `navigator.credentials` に触れる前（WebAuthn を使うページを開く前）に呼ぶ
- `create(rpId, options)`: クレデンシャルを作って入れる。
  id・秘密鍵・公開鍵・userHandle を渡せば、既存のものを取り込める（`signCount` は v1.64〜）
- `get()`: 認証器が持つクレデンシャルを返す。
  ページが `navigator.credentials.create()` で登録したものも含む
- `delete(id)`: クレデンシャルを消す
- 取り出したクレデンシャルを、後のテストに `create()` で入れ直せる。
  v1.62 から、`storageState({ credentials: true })` で状態にも入れられる
- CDP のセッション（`newCDPSession`）は Chromium 系だけで使える
- 出典: [Credentials](https://playwright.dev/docs/api/class-credentials)、[リリースノート](https://playwright.dev/docs/release-notes)、[BrowserContext](https://playwright.dev/docs/api/class-browsercontext)

### Cognito のパスキー

- 機能プランは Essentials 以上（Lite では使えない）
- サインインは、選択式の認証（`USER_AUTH`）だけ。
  アプリクライアントで `ALLOW_USER_AUTH` を許可する
- 登録の `StartWebAuthnRegistration` は、`aws.cognito.signin.user.admin` のスコープを持つアクセストークンが要る
- リライングパーティ ID（`RelyingPartyId`）は、多くはユーザープールのドメイン。
  カスタムドメインでマネージドログインを使うなら、そのカスタムドメインにする
- 出典: [Authentication flows](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-authentication-flow-methods.html)、[StartWebAuthnRegistration](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_StartWebAuthnRegistration.html)、[WebAuthnConfigurationType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_WebAuthnConfigurationType.html)
