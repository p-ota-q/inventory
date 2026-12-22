# 認証・認可のテスト設計

> - **結論**: 認可は偽の OIDC で大量に、本物の IdP での画面ログインは main のあとに少しだけ確かめる。
> - **読むとき**: ログインや役割のある画面と API のテストを、どの層でやるか決めるとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

Cognito・Entra ID・Easy Auth・ALB・BFF

> **考察（推測を含む）**。
> [認証・認可のある E2E（事実）](../facts/e2e-authentication.md)の方法を、どの層でどう組み合わせるかの案。
> 書いた日: 2026-12-03（6・7 節は 2026-12-12 に追記。2・4・6・7 節の一部は 2026-12-16 に追記）

## まとめ

- **認証は「どの層で、どこまで本物を使うか」を段階で変える**。
  全部を本物の IdP で通すと遅く不安定になり、全部をモックにすると IdP の設定ミスを見逃す
- **おすすめの組み合わせ**
  - **認可（役割 × API）はモックの OIDC で大量に**: 署名を自分で作ったトークンで、API の統合テストとして全部の組み合わせを確かめる
  - **画面の E2E は、PR ではモックの OIDC か本物の IdP へのプログラムによるログイン**、main 後は本物の IdP で UI ログインを 1 回して状態を使い回す
  - **ログイン画面そのもの**（リダイレクト・コールバック・ログアウト）は 1〜2 本だけ
  - **本番の合成監視**は、権限を最小にした専用のアカウントで
- **トークンをメモリだけに置く SPA は、状態を使い回せない**: `storageState` にも、プログラムで取ったトークンを入れる先にもならない。
  使い捨てのユーザーで、各テストからフィクスチャでログインする（[トークンをメモリに置く SPA の E2E](memory-token-e2e.md)）
- **Entra ID は UI ログインを主にする**。
  ROPC は Microsoft が勧めておらず、MFA を必須にした API から締め出される可能性があるため。
  MSAL.js の sessionStorage は自分で保存・復元する
- **やってはいけないこと**: 本番のコードに認証を迂回するスイッチを残す、本番のテナントで MFA を外す、`storageState` のファイルをコミットする、**エージェントに本番のアカウントを渡す**
- **トレースとレポートは `storageState` と同じ秘密**: パスワード・トークン・クッキーが平文で入る。
  setup ではトレースを切り、残すのは失敗したテストだけ。
  保存は短く、見る人を絞り、テスト用のトークンの有効期間を短くする
- **ランナーは「レビューの前のコードか」と「どの資格情報か」で分ける**: PR のジョブには E2E 専用の資格情報だけを渡し、ステージングの資格情報とデプロイの権限は保護されたブランチのジョブだけにする。
  VM に付けたロールはその VM の全部のジョブが使えるので、ロールを分けたいならランナーを分ける

- **企業では**: テスト用テナントの作成や条件付きアクセスの除外は、社内の情報セキュリティの決まりに従う。
  テスト用アカウントは社員の入退社と同じように棚卸しする（[チーム・企業の視点](team-and-enterprise-review.md)）

関連: [テスト設計](test-strategy.md)、[CI の設計](ci-pipeline.md)、[会員登録・初期設定・メールのテスト](signup-onboarding-email-tests.md)

---

## 1. 認証の段階

- **A. 外す**
  - 認証の扱い: テスト用の利用者を直接渡す（DI・テスト用のミドルウェア）
  - 使う場面: ユニット・UI 部品
  - 見つかるもの: ロジック
  - 見逃すもの: 認証・認可そのもの
- **B. モックの OIDC**
  - 認証の扱い: 自分で署名したトークン（mock-oauth2-server・Keycloak）
  - 使う場面: API の統合・**認可の組み合わせ**・PR の E2E
  - 見つかるもの: 認可・クレームの扱い・期限切れ
  - 見逃すもの: IdP の設定・ログイン画面
- **C. 本物の IdP・プログラム**
  - 認証の扱い: テスト用のプール・テナントからトークンを取り、ブラウザに入れる
  - 使う場面: PR・main 後の E2E
  - 見つかるもの: 本物のトークンの形・スコープ・期限
  - 見逃すもの: リダイレクト・コールバック・MFA
- **D. 本物の IdP・UI で 1 回**
  - 認証の扱い: setup プロジェクトで画面からログインし、状態を使い回す
  - 使う場面: main 後の E2E
  - 見つかるもの: リダイレクト・コールバック・クッキーの属性
  - 見逃すもの: 本番だけの設定
- **E. 本番・監視用**
  - 認証の扱い: 専用のアカウントで定期的に
  - 使う場面: 合成監視
  - 見つかるもの: 本番の設定・証明書
  - 見逃すもの: —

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

- **Cognito ＋ Amplify（SPA で完結）**
  - C（プログラム）: `AdminInitiateAuth` でトークン → localStorage に入れる
  - D（UI で 1 回）: マネージドログインを操作 → `storageState`
  - 注意: `ALLOW_ADMIN_USER_PASSWORD_AUTH` は**テスト用のアプリクライアントだけ**で許可する
- **Entra ID ＋ MSAL.js（SPA で完結）**
  - C（プログラム）: ROPC（テスト用テナントだけ）→ sessionStorage に入れる
  - D（UI で 1 回）: 画面でログイン → **sessionStorage を自分で保存・復元**
  - 注意: ROPC は将来使えなくなる可能性があるので、D を主にする
- **App Service の認証（Easy Auth）**
  - C（プログラム）: IdP のトークンを `/.auth/login/aad` に POST → `X-ZUMO-AUTH`（API のテスト）
  - D（UI で 1 回）: 画面でログイン → クッキー → `storageState`
  - 注意: `/.auth/me` を外から遮断している構成なら、テスト環境でも同じにする
- **ALB の Cognito・OIDC 認証**
  - C（プログラム）: ALB のクッキーはプログラムで作れない。
    後ろのサーバーの統合テストは、テスト用の鍵で署名した `x-amzn-oidc-data` を付けて呼ぶ
  - D（UI で 1 回）: 画面でログイン → クッキー → `storageState`
  - 注意: 後ろのサーバーは `x-amzn-oidc-data` の署名と `signer` を必ず検証する（AWS のドキュメント）。
    テストのために検証を外さず、**公開鍵の取得先と期待する ALB の ARN を設定で差し替えられる作り**にする
- **Cognito（トークンをメモリだけに置く SPA）**
  - C（プログラム）: 使えない。
    入れる先がアプリのメモリしかなく、本番のコードにテスト用の口が要る
  - D（UI で 1 回）: 使えない（`storageState` に入るものが無い）。
    **各テストでフィクスチャから画面でログインする**
  - 注意: テストの中で `page.goto()`・`page.reload()` をするとログアウトする。
    詳しくは [トークンをメモリに置く SPA の E2E](memory-token-e2e.md)
- **BFF（HttpOnly のクッキーでセッション）**
  - C（プログラム）: BFF に「テスト用のログイン口」を作らない
  - D（UI で 1 回）: 画面でログイン → クッキー → `storageState`
  - 注意: BFF の API は B で、セッションの扱いは D で確かめる

- 構成の前提知識: [Cognito を使う SPA](../../aws/cognito-spa-auth.md)、[BFF と ALB](../../aws/bff-and-alb-auth.md)、[Easy Auth と nginx](../../azure/easy-auth-token-relay.md)、[SPA の認証構成パターン](../../web-security/spa-auth-architecture.md)

### sessionStorage を保存・復元する例

対象は MSAL.js。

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

- Microsoft のログイン画面の文言・ラベルは変わることがある。
  D のテストは画面の変更で壊れやすいので、本数を絞る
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

- **この表は人が決める**（受け入れテストの扱い）。
  AI が実装に合わせて表を書き換えないよう守る
- **他人のデータ**（IDOR）: 利用者 A がデータを作り、利用者 B が同じ ID で読む・変える・消す → 403 か 404
- **トークンの異常**: 期限切れ・発行者違い・`aud`（Cognito はアクセストークンの `client_id`）違い・ID トークンで API を呼ぶ → 401

### 画面の E2E は役割ごとに少しだけ

- 役割ごとに「見えるべきものが見える」「見えてはいけないものが無い」を 1 本ずつ
- 2 つの役割が絡む流れ（申請 → 承認）は、役割ごとにブラウザのコンテキストを作る

---

## 4. テスト用のアカウント

- **基本は使い捨て**: テストの実行のたびに、ランダムなパスワードで作り、後で消す。
  長く置くパスワードが無くなり、テストどうしも影響しない（[使い捨てのユーザー](memory-token-e2e.md#4-使い捨てのユーザー)）
- **場所**: 本番と分けた**テスト用のユーザープール・テスト用テナント**
- **数**: テストごとに 1 人。
  作る時間が目立ったら、ワーカーごと × 役割ごとに 1 人
- **作り方**: テストのフィクスチャで作る。
  Cognito は、画面か `SignUp` で登録し、`AdminConfirmSignUp` で確認済みにする
- **`AdminCreateUser` の注意**: `admin-create-user` ＋ `admin-set-user-password` で作ると、確認後のトリガーが動かない。
  トリガーでアプリの DB に会員を作っているなら使わない（[確認後のトリガー](memory-token-e2e.md#6-確認後のトリガー)）
- **パスワード**: 実行時に乱数で作り、CI に置かない
- **固定で持つアカウント**: 下の MFA の確認用と本番の監視用など、作り直しにくいものだけ
  - 置き場所: パスワードや秘密鍵は Key Vault・Secrets Manager に置き、CI は OIDC で入って実行のときに取り出す。
    CI のシークレットに置くのは次善（[クラウドのアンチパターン](../../cloud-antipatterns/facts/security-iam.md#sec-9-秘密をコード設定パイプラインに置く)）
  - 交換: どちらに置いても定期的に変える
- **MFA**: ほとんどのアカウントは MFA なし（テスト用のプール・テナントのポリシーで）。
  MFA の流れを確かめる 1 アカウントだけ TOTP を登録し、秘密鍵を上と同じ置き場所に置く
- **本番の監視用**: 権限を最小にした専用のアカウント。
  データを変えない操作だけ

### Entra ID の MFA の扱い

- Microsoft のドキュメントは、ROPC のためにテストユーザーを MFA のポリシーから外す方法と、本番のポリシーをテスト用テナントに再現する方法の両方を書いている
- 両立させるなら: テスト用テナントに本番と同じポリシーを再現し、**除外は「テストユーザーのグループ × テストアプリ」に限る**。
  MFA の流れは TOTP を登録した 1 アカウントで別に確かめる

---

## 5. AI エージェントと資格情報

- エージェントにブラウザを操作させると、**ログインした状態で何でもできる**。
  使うのはテスト環境とテスト用のアカウントだけにする
- パスワードや TOTP の秘密鍵を、エージェントの文脈（チャット・ファイル）に入れない。
  テストの実行時に環境変数で渡し、`.env` は読ませない（Claude Code なら `permissions.deny` に `Read(.env*)`）
- `playwright/.auth/` も読ませない・コミットしない（なりすましに使える）
- 本番のアカウント・本番のテナントの資格情報は、エージェントが動く環境に置かない

---

## 6. トレースとレポートから漏れる

**トレースは「ログインしたブラウザの記録」なので、`storageState` のファイルと同じ重さの秘密として扱う**。
手元で確かめると、パスワード・トークン・クッキーが平文で入っていた（[事実](../facts/e2e-authentication.md#9-資格情報が漏れる経路トレースci-のランナー)）。

| 入るもの | どこに入るか | 防ぎ方 |
|---|---|---|
| パスワード | ログインの操作の引数・ログ、入力欄のスナップショット、送信したリクエストの本文 | ログインは setup プロジェクトで行い、**そのプロジェクトだけトレースを切る** |
| トークン・クッキー | 通信のヘッダー（ログインした後の全部のテスト） | 消せない。**トレースを残す数・期間・見る人を絞り、トークンの有効期間を短くする** |
| 画面の個人情報 | スナップショット・スクリーンショット・動画 | 合成データだけを使う |

### 設定の例

```ts
// playwright.config.ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  // 残すのは失敗したテストだけ（成功したテストの記録まで残さない）
  use: { trace: 'retain-on-failure' },
  projects: [
    // ログインの記録（パスワード・トークン）をトレースに残さない
    { name: 'setup', testMatch: /.*\.setup\.ts/, use: { trace: 'off' } },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], storageState: 'playwright/.auth/user.json' },
      dependencies: ['setup'],
    },
  ],
});
```

- setup が落ちたときは、手元でトレースを有効にして再現する。
  CI のトレースに頼らない
- **setup が無い構成**（トークンをメモリに置き、各テストでログインする）では、ログインの記録が失敗したテストのトレースに毎回入る。
  切る手が無いので、残すのを失敗したときだけにし、見る人と期間を絞る（[トレースとレポート](memory-token-e2e.md#8-トレースとレポート)）
- プログラムによるログイン（C）でも、setup のトレースは切る。
  ブラウザにトークンを入れる操作や API の呼び出しが記録に残るため

### 成果物の扱い

- **HTML レポートもトレースと同じ扱いにする**: レポートの `data/` にトレースがコピーされる。
  「レポートだけ見せるつもり」で、トレースも渡してしまう
- **保存期間を短くする（例: 7 日）**: GitHub の既定は 90 日。
  調べ終われば要らない
- **見られる人を絞る**: GitLab は `artifacts:access` で Developer 以上に。
  GitHub はリポジトリの読み取り権限を持つ人が見られるので、**公開リポジトリでは認証のあるテストのトレースを成果物にしない**
- `playwright/.auth/` を成果物に入れない: なりすましに使える。
  使い捨てでないランナーでは、ジョブの最後に消す（次のジョブが同じ作業フォルダーを読めるため）
- **CI のマスクに頼らない**: マスクの対象はジョブのログで、トレースやレポートのファイルの中身は伏せない。
  ログでも完全ではない
- **外部のサービスに上げる前に確かめる**: クラウドのブラウザやテストの管理サービスは、トレースや動画を保存する（[チーム・企業の視点](team-and-enterprise-review.md#4-セキュリティ)）

GitHub Actions:

```yaml
      - uses: actions/upload-artifact@v4
        if: ${{ !cancelled() }}
        with:
          name: playwright-report
          path: playwright-report/      # playwright/.auth/ は含めない
          retention-days: 7
```

GitLab:

```yaml
e2e:
  artifacts:
    when: always
    access: developer                  # 匿名・Guest・Reporter には見せない
    expire_in: 7 days
    paths: [playwright-report/]
```

### 漏れても効く時間を短くする

- **Cognito**: E2E 用のアプリクライアントで、アクセス・ID トークンを短く（例: 15 分）、リフレッシュトークンを最短の 60 分にする（既定は 1 時間と 30 日）。
  実行の最後に `AdminUserGlobalSignOut` を呼ぶ。
  ただし、API がトークンの署名と期限だけを見ているなら、アクセストークンは期限まで通る。
  だから有効期間のほうが効く
- **Entra ID**: アクセス・ID トークンはポリシーで 10 分まで短くできるが、リフレッシュトークンの期間は変えられない。
  テスト用テナントのテストユーザーに限ることで、漏れたときの範囲を絞る

### AI エージェントにトレースを渡すとき

- 失敗の原因を調べさせるためにトレースを渡すと、中のトークンもエージェントの文脈に入る
- 渡してよいのは、**テスト環境の、有効期間の短いトークンしか入っていないトレース**だけにする。
  ステージングの共有データを持つアカウントや本番の監視用のトレースは渡さない

---

## 7. ランナーを分ける

**PR を出せる人は、CI の定義やテストのコードを変えて、そのジョブで好きなコードを動かせる**。
だから「PR のジョブが使える資格情報」は「PR を出せる人が全員使える資格情報」と考える。
マスクでは防げない。
社内のリポジトリでも、悪意のある依存パッケージ（npm のインストール時のスクリプトなど）が同じ権限で動く。

ジョブが使える資格情報は 2 種類ある。

- **CI の秘密・変数**
  - 例: テストユーザーのパスワード、API のキー
  - 絞り方: ブランチ・環境ごとに渡すものを変える（GitHub の環境、GitLab の保護された変数）
- **ランナーそのものの資格情報**
  - 例: VM に付けたロール（AWS のインスタンスプロファイル、Azure のマネージド ID）、ホストに置いたファイル、`docker login` の情報
  - 絞り方: **その VM で動くジョブならどれでも使える**。
    分けたいなら、ランナー（VM）を分ける

- GitHub ホストのランナーは、ジョブごとに使い捨ての VM で動き、ロールも付いていない。
  分けるのは渡す秘密（環境・OIDC）だけでよい。
  **ランナーそのものを分ける話は、自前のランナー（クラウドの VM や社内のマシン）のとき**

### 分け方

「レビューの前のコードか、後のコードか」と「どの資格情報か」を合わせる。

```mermaid
flowchart LR
  subgraph PR["PR・MR（レビュー前）"]
    J1["E2E"]
  end
  subgraph MAIN["main など（レビュー後）"]
    J2["E2E"]
    J3["デプロイ"]
  end
  J1 --> R1["PR 用の<br/>ランナー"] --> C1["E2E 専用の<br/>テストユーザー"]
  J2 --> R2["保護された<br/>ランナー（テスト）"] --> C2["ステージングの<br/>テストユーザー"]
  J3 --> R3["保護された<br/>ランナー（デプロイ）"] --> C3["デプロイの<br/>権限"]
```

| ランナー | 動かすジョブ | 使える資格情報 | 漏れたときに届く範囲 |
|---|---|---|---|
| PR 用 | PR・MR のパイプライン | E2E 専用のユーザープール・テナントのテストユーザーだけ | E2E 用の環境 |
| 保護された（テスト） | main・保護されたブランチ | ステージングのテストユーザー | ステージング |
| 保護された（デプロイ） | main・保護されたブランチのデプロイ | デプロイのロール | 環境そのもの |
| 本番の監視（作るなら） | スケジュール（保護されたブランチ） | 本番の監視用アカウント（閲覧だけ） | 本番の閲覧 |

- **テストとデプロイも分ける**。
  テストは依存パッケージとブラウザを大量に動かすので、デプロイの権限を持たせない
- 1 台のランナーで PR 用と保護された用を兼ねると、PR のジョブが保護された用のロールを使えてしまう
- AWS の IMDS のホップの上限（コンテナから届くかどうか）は、守りの仕組みとして頼らない。
  AWS のドキュメントは、上限が 1 だと届かない「ことがある」と書き、コンテナの環境では 2 を検討するよう書いている

### CI ごとの仕組み

- **レビューの前のコードに、ステージングの秘密を渡さない**
  - GitHub Actions: ステージングの秘密を環境（environment）に置き、デプロイできるブランチを保護されたブランチに絞る。
    フォークの PR には秘密が渡らないが、書き込み権限のある人はリポジトリの秘密を全部読めるので、**リポジトリの秘密には置かない**
  - GitLab: 保護された変数にする
- **保護されたブランチのジョブだけを、そのランナーで動かす**
  - GitHub Actions: **保護されたブランチという条件の設定は無い**。
    Free・Team では、リポジトリのワークフローなら `runs-on` のラベルでどのランナーでも選べる。
    Enterprise Cloud なら、ランナーグループを `main` などのブランチに固定したワークフローだけに絞れる（そのブランチを保護すれば近いことができる、と考える）。
    どちらでも、**ランナーの VM に資格情報（ロール）を置かず**、環境の秘密か OIDC で渡すのが確実
  - GitLab: **保護されたランナー**にする
- **クラウドのロールを、ブランチ・環境で絞る**
  - GitHub Actions: OIDC の `sub` を `repo:ORG/REPO:environment:staging` に絞る
  - GitLab: ID トークンの `sub`（`...:ref_type:branch:ref:main`）で絞る。
    自前の GitLab では、AWS の条件に使えるのは `sub` と `aud` だけ（[事実](../facts/e2e-authentication.md#gitlab-から-aws-へ-oidc-で入る)）
- **前のジョブの残りを次のジョブに渡さない**
  - GitHub Actions: GitHub ホストのランナーは使い捨て。
    セルフホストなら JIT のランナー
  - GitLab: 1 ジョブごとに VM を作り直す構成にする。
    最低でも PR 用と保護された用で VM を分ける

- GitHub で、環境の秘密を使う保護された用のジョブは、**GitHub ホストか JIT のランナー**で動かす。
  使い捨てでないセルフホストのランナーだと、前に動いた PR のジョブが仕込んだものが、後の保護された用のジョブで動きうる
- VM のロールの代わりに OIDC でジョブごとにロールを引き受ければ、ランナーを分けなくても、ブランチ・環境ごとに権限を変えられる。
  ただし、そのランナーの VM 自体にロールを付けない（付けると、OIDC を使わないジョブもそのロールを使える）

### Docker Compose を CI で動かすとき

E2E を Compose で動かすには、ジョブの中から Docker を使う必要がある。
やり方によって、ジョブがホストを操作できるようになる。

- **特権モードの Docker-in-Docker**
  - 起きること: ジョブがランナーのホストの root を取りうる
  - 置き場所: 使い捨ての VM・専用のランナーで。
    GitLab のドキュメントは、さらに保護されたブランチだけにするよう勧めている
- **Docker のソケットの共有**
  - 起きること: 特権モードと同じく、ホストの権限昇格につながる。
    ほかのジョブのコンテナも見える・消せる
  - 置き場所: 同上
- GitHub ホストのランナーで `docker compose`
  - 起きること: 使い捨ての VM の中で完結する
  - 置き場所: 公開・非公開どちらでも

- PR のジョブで特権モードやソケットの共有を使うなら、**そのランナーを使い捨てにし、置く資格情報を E2E 専用のものだけにする**。
  保護された用のランナーと同じ VM に載せない
