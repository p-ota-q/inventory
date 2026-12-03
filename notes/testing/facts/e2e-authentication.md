# 認証・認可のある E2E テスト（Cognito・Entra ID・Easy Auth・ALB）

> **事実のまとめ**。公式ドキュメントにある方法と制約を出典つきで並べる。コード例は公式の例を元に短くしたもの。どの方法を選ぶかの考察は [design/auth-test-design.md](../design/auth-test-design.md) に分ける。
> 調べた日: 2026-12-03

## まとめ

- **方法は 4 つ**
  1. **UI で 1 回ログインし、状態を保存して使い回す**（Playwright の setup プロジェクト ＋ `storageState`、Cypress の `cy.session()`）
  2. **API・SDK でトークンを取り、ブラウザに入れる**（プログラムによるログイン）
  3. **テスト用の IdP（モックの OIDC サーバー）に差し替える**
  4. 本物の IdP に、**テスト専用のテナント・ユーザープール・ユーザー**を用意する（1・2 と組み合わせる）
- **Playwright の `storageState` は sessionStorage を含まない**。MSAL.js（Entra ID）の既定のキャッシュは sessionStorage なので、そのままでは使い回せない（自分で保存・復元する）
- **Cognito**: `AdminSetUserPassword --permanent` で確認済みのテストユーザーを作り、`ADMIN_USER_PASSWORD_AUTH`（または `USER_PASSWORD_AUTH`）でトークンを取れる。Amplify は既定でトークンを localStorage に置く
- **Entra ID**: Microsoft のドキュメントは、自動テストに **ROPC** を使う方法を載せているが、**別のテスト用テナント・テストユーザーに限る**としている。ROPC は MFA と両立せず、本番では使わない
- **クッキーでセッションを持つ構成**（Easy Auth・ALB の認証・BFF）は、UI で 1 回ログインすれば `storageState` で使い回せる。ALB が後ろに渡す `x-amzn-oidc-data` は、後ろのサーバーが署名を検証しなければならない
- **MFA**: 認証アプリの TOTP なら、秘密鍵からコードを生成して自動化できる。SMS やプッシュ通知はこの方法では自動化できない
- **認証の状態のファイルは秘密情報**。リポジトリに入れない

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

| 項目 | 内容 |
|---|---|
| 保存されるもの | クッキー、localStorage。`indexedDB: true` で IndexedDB も（v1.51〜） |
| 保存されないもの | **sessionStorage**（Playwright に永続化の API が無い。`page.evaluate` で取り出し、`addInitScript` で戻す例がドキュメントにある） |
| 共有アカウントでよい場合 | サーバー側の状態を変えないテストで、全テストが同じアカウントで同時に動いても干渉しないとき |
| 状態を変えるテスト | **並列のワーカーごとに別アカウント**を使う（`parallelIndex` でアカウントを選ぶフィクスチャの例がある） |
| 複数の役割 | 役割ごとに setup を書いて `admin.json`・`user.json` を作り、`test.use({ storageState: ... })` で切り替える。1 つのテストで 2 つの役割を使うなら、役割ごとに `browser.newContext()` |
| 期限切れ | 保存した状態は自分で消すか、毎回消える `outputDir` に置く |
| セキュリティ | 状態のファイルにはなりすましに使えるクッキーやヘッダーが入る。`playwright/.auth` を `.gitignore` に入れ、リポジトリに入れない |

- 出典: [Playwright: Authentication](https://playwright.dev/docs/auth)、[リリースノート v1.51](https://playwright.dev/docs/release-notes)

### Cypress

- `cy.session()` でログインの状態をキャッシュする
- v12 から `cy.origin()` で IdP のドメインの画面を操作できる。Cognito の公式ガイドは、**プログラムによるログインを「従来の勧め（legacy）」とし、`cy.origin()` で画面からログインする方法を勧めている**
- Entra ID（Azure AD）の公式ガイドは、`cy.origin()` で `login.microsoftonline.com` を操作し、`experimentalModifyObstructiveThirdPartyCode` を有効にしている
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

- 一時パスワードのままだと、次のサインインで `NEW_PASSWORD_REQUIRED` のチャレンジが返る。`--permanent` で状態が CONFIRMED になる
- 出典: [AdminSetUserPassword](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AdminSetUserPassword.html)、[AdminCreateUser](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AdminCreateUser.html)

### トークンをプログラムで取る

| API | フロー | 必要なもの |
|---|---|---|
| `AdminInitiateAuth` | `ADMIN_USER_PASSWORD_AUTH` | AWS の認証情報（IAM）。アプリクライアントで `ALLOW_ADMIN_USER_PASSWORD_AUTH` を許可 |
| `InitiateAuth` | `USER_PASSWORD_AUTH` | アプリクライアントで `ALLOW_USER_PASSWORD_AUTH` を許可 |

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
- localStorage のキーの形は Amplify の内部実装で、バージョンで変わりうる。Amplify v6 のソースでは `CognitoIdentityServiceProvider.<アプリクライアント ID>.<ユーザー名>.accessToken`（`idToken`・`refreshToken` も同じ形）と `CognitoIdentityServiceProvider.<アプリクライアント ID>.LastAuthUser`。実際のアプリでログイン後の localStorage を見て合わせる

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

- `AssociateSoftwareToken` で TOTP の秘密鍵（SecretCode）が返る。秘密鍵があれば、テストでコードを生成できる（`otplib`・`otpauth` など）
- 秘密鍵は Base32。CI のシークレットに置き、コードは入力の直前に生成する（30 秒で変わる）
- 出典: [AssociateSoftwareToken](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AssociateSoftwareToken.html)、[Checkly: Bypass TOTP with Playwright](https://www.checklyhq.com/learn/playwright/bypass-totp/)

### Cognito をローカルで代替する

| 手段 | 内容 | 注意 |
|---|---|---|
| [moto](https://docs.getmoto.org/) | Cognito の API（ユーザープール・`AdminInitiateAuth` など）と JWT・JWKS を模す | ブラウザのログイン画面（マネージドログイン）を使うフローに対応しているかは、各ツールのドキュメントで確かめる |
| [cognito-local](https://github.com/jagregory/cognito-local) | Cognito の SDK の API を模すエミュレーター | 同上 |
| [LocalStack](https://docs.localstack.cloud/aws/services/cognito/) | Cognito を模す | Cognito は有料の機能。2026-03 から LocalStack 自体の起動にアカウントのトークンが必要 |

- 出典: [LocalStack: single image](https://blog.localstack.cloud/localstack-single-image-next-steps/)、[LocalStack: Cognito](https://docs.localstack.cloud/aws/services/cognito/)

---

## 3. Microsoft Entra ID

### Microsoft の「自動統合テストを実行する」ドキュメントの要点

| 項目 | 内容 |
|---|---|
| フロー | **ROPC**（ユーザー名とパスワードでトークンを取る）。対話のサインインは自動化しにくいため |
| 前提 | 「本番では ROPC を使わない。**別のテスト用テナント**で、**テストユーザー**だけに使う」 |
| アプリ登録 | 本番とは別の登録。「パブリック クライアント フローを許可」を有効にする |
| 同意 | 事前に同意しておく。強い権限は付けない |
| MFA | テナントの条件付きアクセスが MFA を必須にしていると ROPC は動かないので、**テストユーザーとテストアプリを MFA のポリシーから除外する** |
| 資格情報 | テストユーザーのパスワードは Azure Key Vault のシークレットに置く |
| ライブラリ | .NET は MSAL（`AcquireTokenByUsernamePassword`）、JavaScript は `@azure/msal-node` と `@playwright/test` |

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

- Microsoft は ROPC を**勧めない**。MFA と両立しない。ほかのフローが使えないときだけ使う
- 個人の Microsoft アカウント、パスワードの無いアカウント（SMS サインイン・FIDO・Authenticator）、多くのフェデレーションの構成では使えない
- 「MFA が広がるにつれ、MFA を通ったトークンしか受け付けない Microsoft の API が出てくる。**ROPC に頼るアプリやテスト環境は締め出される**」
- ユーザーのいない CI のスクリプトは、サービスプリンシパル（マネージド ID・フェデレーション資格情報・証明書）を使う
- 出典: [OAuth 2.0 Resource Owner Password Credentials](https://learn.microsoft.com/entra/identity-platform/v2-oauth-ropc)

### テスト環境（テナント）の作り方

- 本番のテナントで MFA など**ユーザーの操作が必須のポリシー**があると、自動のサインインはできない。そういう場合はテスト用テナントを使う
- テスト用テナントは Microsoft 365 開発者プログラムで作るのが勧め。アプリ登録は本番と分ける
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

| 方法 | 内容 |
|---|---|
| ブラウザ | `/.auth/login/aad` からサインインすると、セッションのクッキーが発行される。クッキーなので `storageState` で使い回せる |
| クライアント主導のサインイン | IdP の SDK で取ったトークンを `POST /.auth/login/aad`（JSON で `access_token` など）に送ると、App Service のセッショントークンが返る。以後のリクエストに **`X-ZUMO-AUTH` ヘッダー**で付ける。API のテストに使える |
| サインアウト | `GET /.auth/logout` |

- 出典: [Customize sign-in and sign-out](https://learn.microsoft.com/azure/app-service/configure-authentication-customize-sign-in-out)、[Authentication and authorization in App Service](https://learn.microsoft.com/azure/app-service/overview-authentication-authorization)

---

## 5. ALB の認証・BFF（サーバー側でセッションを持つ構成）

- ALB の `authenticate-cognito`・`authenticate-oidc` は、ログイン後に ALB が**セッションのクッキー**（既定の名前は `AWSELBAuthSessionCookie`、既定の有効期間は 7 日）を発行する
- ALB は後ろのサーバーにヘッダーで利用者の情報を渡す

  | ヘッダー | 内容 | 署名 |
  |---|---|---|
  | `x-amzn-oidc-data` | 利用者のクレーム（JWT） | **あり**（ES256）。後ろのサーバーは署名と、JWT のヘッダーの `signer` が自分の ALB の ARN であることを**確かめなければならない** |
  | `x-amzn-oidc-accesstoken` | IdP のアクセストークン | なし（従来の、検証できないヘッダー） |
  | `x-amzn-oidc-identity` | `sub` | なし |

- BFF が HttpOnly のクッキーでセッションを持つ構成も、ブラウザに残るのはクッキー
- Playwright の `storageState` はクッキー（HttpOnly を含む）を保存するので、UI で 1 回ログインした状態を使い回せる
- 出典: [ALB: Authenticate users](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/listener-authenticate-users.html)、[AuthenticateCognitoActionConfig](https://docs.aws.amazon.com/elasticloadbalancing/latest/APIReference/API_AuthenticateCognitoActionConfig.html)、[Playwright: BrowserContext.storageState](https://playwright.dev/docs/api/class-browsercontext#browser-context-storage-state)

---

## 6. テスト用の IdP（モックの OIDC サーバー）

| ツール | 内容 |
|---|---|
| [mock-oauth2-server](https://github.com/navikt/mock-oauth2-server)（NAV） | テストや Docker Compose 用の OAuth2・OIDC サーバー。`ghcr.io/navikt/mock-oauth2-server`。発行者（issuer）をパスで分け、任意のクレームのトークンを出せる。`/isalive` で起動を確かめる |
| [Keycloak](https://www.keycloak.org/) | 本格的な IdP をコンテナで動かす。Testcontainers のモジュールもある |
| [oidc-server-mock](https://github.com/Soluto/oidc-server-mock) | IdentityServer ベースのモック |

- アプリの JWT の検証先（JWKS の URL・発行者）をモックに向ければ、ロールやクレームを自由に変えたトークンで API を呼べる

---

## 7. 認可（役割ごと）のテスト

- Playwright は役割ごとに状態を保存し、ファイルやブロック単位で切り替える方法を載せている（上の表）
- 同じテストで 2 つの役割（例: 管理者が承認し、一般ユーザーが結果を見る）を扱うなら、役割ごとにブラウザのコンテキストを作る
- 出典: [Playwright: Authentication - Multiple signed in roles](https://playwright.dev/docs/auth#multiple-signed-in-roles)

---

## 8. CI から使う資格情報

- GitHub Actions は OpenID Connect で AWS・Azure にログインでき、**長期の秘密鍵をシークレットに置かなくてよい**
  - AWS: `aws-actions/configure-aws-credentials` で IAM ロールを引き受ける。ロールの信頼ポリシーで `token.actions.githubusercontent.com:sub` を絞る
  - Azure: `azure/login` とフェデレーション資格情報
- テストユーザーのパスワードや TOTP の秘密鍵は、CI のシークレットか Key Vault・Secrets Manager に置く
- 出典: [GitHub: OIDC in Azure](https://docs.github.com/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-azure)、[GitHub: OIDC in AWS](https://docs.github.com/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws)
