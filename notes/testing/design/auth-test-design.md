# 認証・認可のテスト設計（Cognito・Entra ID・Easy Auth・ALB・BFF）

> **考察（推測を含む）**。[認証・認可のある E2E（事実）](../facts/e2e-authentication.md)の方法を、どの層でどう組み合わせるかの案。
> 書いた日: 2026-12-03

## まとめ

- **認証は「どの層で、どこまで本物を使うか」を段階で変える**。全部を本物の IdP で通すと遅く不安定になり、全部をモックにすると IdP の設定ミスを見逃す
- **おすすめの組み合わせ**
  - **認可（役割 × API）はモックの OIDC で大量に**: 署名を自分で作ったトークンで、API の統合テストとして全部の組み合わせを確かめる
  - **画面の E2E は、PR ではモックの OIDC か本物の IdP へのプログラムによるログイン**、main 後は本物の IdP で UI ログインを 1 回して状態を使い回す
  - **ログイン画面そのもの**（リダイレクト・コールバック・ログアウト）は 1〜2 本だけ
  - **本番の合成監視**は、権限を最小にした専用のアカウントで
- **Entra ID は UI ログインを主にする**。ROPC は Microsoft が勧めておらず、MFA を必須にした API から締め出される可能性があるため。MSAL.js の sessionStorage は自分で保存・復元する
- **やってはいけないこと**: 本番のコードに認証を迂回するスイッチを残す、本番のテナントで MFA を外す、`storageState` のファイルをコミットする、**エージェントに本番のアカウントを渡す**

- **企業では**: テスト用テナントの作成や条件付きアクセスの除外は、社内の情報セキュリティの決まりに従う。テスト用アカウントは社員の入退社と同じように棚卸しする（[チーム・企業の視点](team-and-enterprise-review.md)）

関連: [テスト設計](test-strategy.md)、[CI の設計](ci-pipeline.md)、[会員登録・初期設定・メールのテスト](signup-onboarding-email-tests.md)

---

## 1. 認証の段階

| 段階 | 認証の扱い | 使う場面 | 見つかるもの | 見逃すもの |
|---|---|---|---|---|
| A. 外す | テスト用の利用者を直接渡す（DI・テスト用のミドルウェア） | ユニット・UI 部品 | ロジック | 認証・認可そのもの |
| B. モックの OIDC | 自分で署名したトークン（mock-oauth2-server・Keycloak） | API の統合・**認可の組み合わせ**・PR の E2E | 認可・クレームの扱い・期限切れ | IdP の設定・ログイン画面 |
| C. 本物の IdP・プログラム | テスト用のプール・テナントからトークンを取り、ブラウザに入れる | PR・main 後の E2E | 本物のトークンの形・スコープ・期限 | リダイレクト・コールバック・MFA |
| D. 本物の IdP・UI で 1 回 | setup プロジェクトで画面からログインし、状態を使い回す | main 後の E2E | リダイレクト・コールバック・クッキーの属性 | 本番だけの設定 |
| E. 本番・監視用 | 専用のアカウントで定期的に | 合成監視 | 本番の設定・証明書 | — |

```mermaid
flowchart LR
  U["ユニット・UI 部品<br/>A. 外す"] --> I["API の統合・認可<br/>B. モックの OIDC"]
  I --> P["PR の E2E<br/>B か C"]
  P --> M["main 後の E2E<br/>D（＋ C）"]
  M --> S["本番の合成監視<br/>E"]
```

### A（外す）の注意

- 迂回のスイッチは**テスト用のビルドにだけ入れる**（本番のビルドから除外する）
- 本番のビルドで迂回できないことを、テストで確かめる（例: スイッチの環境変数を入れて起動しても 401 になる）

---

## 2. 構成ごとのやり方

| 構成 | C（プログラム） | D（UI で 1 回） | 注意 |
|---|---|---|---|
| Cognito ＋ Amplify（SPA で完結） | `AdminInitiateAuth` でトークン → localStorage に入れる | マネージドログインを操作 → `storageState` | `ALLOW_ADMIN_USER_PASSWORD_AUTH` は**テスト用のアプリクライアントだけ**で許可する |
| Entra ID ＋ MSAL.js（SPA で完結） | ROPC（テスト用テナントだけ）→ sessionStorage に入れる | 画面でログイン → **sessionStorage を自分で保存・復元** | ROPC は将来使えなくなる可能性があるので、D を主にする |
| App Service の認証（Easy Auth） | IdP のトークンを `/.auth/login/aad` に POST → `X-ZUMO-AUTH`（API のテスト） | 画面でログイン → クッキー → `storageState` | `/.auth/me` を外から遮断している構成なら、テスト環境でも同じにする |
| ALB の Cognito・OIDC 認証 | ALB のクッキーはプログラムで作れない。後ろのサーバーの統合テストは、テスト用の鍵で署名した `x-amzn-oidc-data` を付けて呼ぶ | 画面でログイン → クッキー → `storageState` | 後ろのサーバーは `x-amzn-oidc-data` の署名と `signer` を必ず検証する（AWS のドキュメント）。テストのために検証を外さず、**公開鍵の取得先と期待する ALB の ARN を設定で差し替えられる作り**にする |
| BFF（HttpOnly のクッキーでセッション） | BFF に「テスト用のログイン口」を作らない | 画面でログイン → クッキー → `storageState` | BFF の API は B で、セッションの扱いは D で確かめる |

- 構成の前提知識: [Cognito を使う SPA](../../aws/cognito-spa-auth.md)、[BFF と ALB](../../aws/bff-and-alb-auth.md)、[Easy Auth と nginx](../../azure/easy-auth-token-relay.md)、[SPA の認証構成パターン](../../web-security/spa-auth-architecture.md)

### MSAL.js の sessionStorage を保存・復元する例

```ts
// tests/auth.setup.ts（D: 画面で 1 回ログイン）
import fs from 'node:fs';
import { test as setup } from '@playwright/test';

setup('Entra ID でログイン', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'サインイン' }).click();
  await page.getByLabel('Email').fill(process.env.E2E_USER!);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('Password').fill(process.env.E2E_PASSWORD!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL('**/home');
  // クッキー・localStorage
  await page.context().storageState({ path: 'playwright/.auth/user.json' });
  // sessionStorage は storageState に入らないので別に保存する
  const session = await page.evaluate(() => JSON.stringify(sessionStorage));
  fs.writeFileSync('playwright/.auth/session.json', session);
});

// tests/fixtures.ts（各テストの前に sessionStorage を戻す）
import fs from 'node:fs';
import { test as base } from '@playwright/test';

export const test = base.extend({
  context: async ({ context }, use) => {
    const session = JSON.parse(fs.readFileSync('playwright/.auth/session.json', 'utf-8'));
    await context.addInitScript(([data, origin]) => {
      if (window.location.origin === origin) {
        for (const [k, v] of Object.entries(data)) sessionStorage.setItem(k, v as string);
      }
    }, [session, process.env.BASE_URL] as const);
    await use(context);
  },
});
```

- Microsoft のログイン画面の文言・ラベルは変わることがある。D のテストは画面の変更で壊れやすいので、本数を絞る
- MSAL の `cacheLocation` を localStorage に変えれば `storageState` だけで済むが、**テストのために本番の設定を変えない**（トークンの置き場所はセキュリティの判断。[SPA のトークンの置き場所](../../web-security/spa-token-storage.md)）

---

## 3. 認可のテスト

### 役割 × API の組み合わせは、モックの OIDC で全部

```ts
// 例: 役割と API の組み合わせを表にして、期待する結果を確かめる
const cases = [
  { role: 'admin',  method: 'DELETE', path: '/api/orders/1', status: 204 },
  { role: 'member', method: 'DELETE', path: '/api/orders/1', status: 403 },
  { role: 'member', method: 'GET',    path: '/api/orders/1', status: 200 },
  { role: 'guest',  method: 'GET',    path: '/api/orders/1', status: 401 },
];
for (const c of cases) {
  test(`${c.role} ${c.method} ${c.path} → ${c.status}`, async ({ request }) => {
    const token = c.role === 'guest' ? undefined : await issueToken({ roles: [c.role] }); // モックの IdP から
    const res = await request.fetch(c.path, {
      method: c.method,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    expect(res.status()).toBe(c.status);
  });
}
```

- **この表は人が決める**（受け入れテストの扱い）。AI が実装に合わせて表を書き換えないよう守る
- **他人のデータ**（IDOR）: 利用者 A がデータを作り、利用者 B が同じ ID で読む・変える・消す → 403 か 404
- **トークンの異常**: 期限切れ・発行者違い・`aud`（Cognito はアクセストークンの `client_id`）違い・ID トークンで API を呼ぶ → 401

### 画面の E2E は役割ごとに少しだけ

- 役割ごとに「見えるべきものが見える」「見えてはいけないものが無い」を 1 本ずつ
- 2 つの役割が絡む流れ（申請 → 承認）は、役割ごとにブラウザのコンテキストを作る

---

## 4. テスト用のアカウント

| 項目 | 方針 |
|---|---|
| 場所 | 本番と分けた**テスト用のユーザープール・テスト用テナント** |
| 数 | 役割 × 並列のワーカー数（状態を変えるテストのため） |
| 作り方 | IaC かスクリプトで作る（Cognito は `admin-create-user` ＋ `admin-set-user-password --permanent`） |
| パスワード | CI のシークレットか Key Vault・Secrets Manager。定期的に変える |
| MFA | ほとんどのアカウントは MFA なし（テスト用のプール・テナントのポリシーで）。MFA の流れを確かめる 1 アカウントだけ TOTP を登録し、秘密鍵をシークレットに置く |
| 本番の監視用 | 権限を最小にした専用のアカウント。データを変えない操作だけ |

### Entra ID の MFA の扱い

- Microsoft のドキュメントは、ROPC のためにテストユーザーを MFA のポリシーから外す方法と、本番のポリシーをテスト用テナントに再現する方法の両方を書いている
- 両立させるなら: テスト用テナントに本番と同じポリシーを再現し、**除外は「テストユーザーのグループ × テストアプリ」に限る**。MFA の流れは TOTP を登録した 1 アカウントで別に確かめる

---

## 5. AI エージェントと資格情報

- エージェントにブラウザを操作させると、**ログインした状態で何でもできる**。使うのはテスト環境とテスト用のアカウントだけにする
- パスワードや TOTP の秘密鍵を、エージェントの文脈（チャット・ファイル）に入れない。テストの実行時に環境変数で渡し、`.env` は読ませない（Claude Code なら `permissions.deny` に `Read(.env*)`）
- `playwright/.auth/` も読ませない・コミットしない（なりすましに使える）
- 本番のアカウント・本番のテナントの資格情報は、エージェントが動く環境に置かない
