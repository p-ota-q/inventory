# SPA の認証構成パターン

> - **結論**: 安全な順に BFF、トークン仲介型、ブラウザで完結で、業務や個人データのアプリには BFF を選ぶ。
> - **読むとき**: SPA のログインの構成を、クラウドを決める前に選ぶとき。
> - **判断ガイド**: [認証・ログイン](../../guides/auth.md)

## 概要

SPA からバックエンドの API を呼ぶときに、トークンを誰が持つかで構成を分けた整理。
静的ホスティング（S3 など）の場合と、Azure での対応も含める。

前提知識:

- [OAuth 2.0 と OpenID Connect の基礎](oauth-oidc-basics.md)（トークンの種類、認可コードフロー ＋ PKCE、公開クライアントと機密クライアント）
- [オリジン・サイト・クッキー・CORS・CSRF](origin-cookie-cors-csrf.md)（BFF を同じオリジンに置く理由）

関連:

- [SPA のトークンの置き場所](spa-token-storage.md)
- [HttpOnly クッキー](httponly-cookie.md)
- Azure での実装: [App Service の Easy Auth と nginx でトークンを中継する](../azure/easy-auth-token-relay.md)
- AWS での実装: [Cognito を使う SPA のトークンの扱いと構成の選び方](../aws/cognito-spa-auth.md)
- 別案と比べて BFF を選んだ例: [社内共通 UI ライブラリへの認証の組み込み](../azure/internal-spa-platform-auth.md#検討した別案)

## パターン一覧

- **A. ブラウザで完結**
  - トークンの場所: ブラウザ（メモリ・sessionStorage）
  - サーバー: 不要
  - XSS での持ち出し: される
  - 例: MSAL.js ＋ 認可コード ＋ PKCE
- **B. トークン仲介型**
  - トークンの場所: アクセストークンはブラウザ、リフレッシュトークンはサーバー
  - サーバー: 必要
  - XSS での持ち出し: アクセストークンはされる
  - 例: Easy Auth の `/.auth/me` からトークンを取って JS で付ける
- **C. BFF（Backend for Frontend）**
  - トークンの場所: サーバーだけ（ブラウザは HttpOnly クッキー）
  - サーバー: 必要
  - XSS での持ち出し: されない
  - 例: 自前の BFF、Easy Auth ＋ nginx の中継 ＋ `/.auth/me` の遮断

IETF のブラウザアプリ向けの指針 [RFC 10017](https://www.rfc-editor.org/rfc/rfc10017.html)（2026-08、BCP 212）も、安全な順に BFF、トークン仲介型、ブラウザで完結、と並べている（6.1〜6.3 節）。
業務アプリ・機微なアプリ・個人データを扱うアプリには、BFF を強く勧めている。
構成ごとに XSS のどの攻撃を防げるかは、[XSS で起きる 4 つの攻撃](spa-token-storage.md#xss-で起きる-4-つの攻撃)にまとめている。

## A. ブラウザで完結する

MSAL.js ＋ 認可コード ＋ PKCE

```mermaid
flowchart LR
  C["静的ホスティング<br/>HTML と JS を返すだけ"] -.->|"HTML / JS"| B
  B["ブラウザ<br/>SPA + MSAL.js<br/>トークンを保持"] <-->|"認可コード + PKCE"| E["Entra ID"]
  B -->|"Authorization: Bearer"| API["バックエンド API"]
```

- サーバーが静的配信だけなので、いちばん単純
- Entra ID でリダイレクト URI を「SPA」として登録すると、リフレッシュトークンの寿命は 24 時間に固定される。
  持ち出されたときの被害が時間で区切られる
- `cacheLocation` は既定の `sessionStorage` のままにするか、`memoryStorage` にする。
  `localStorage` は使わない
- 向いている場面: 静的配信だけにしたいとき、複数の API や外部の API をブラウザから直接呼ぶとき

被害を小さくするためにやること:

- 認可コードフロー ＋ PKCE を使う（インプリシットフローは使わない）
- アクセストークンは短命にする。
  リフレッシュトークンはローテーション（使うたびに新しいものに差し替え、古いものを無効にする）を有効にし、寿命も短くする
- **CSP を必ず付ける**（[XSS](xss.md) を参照）
- IdP が DPoP に対応していれば検討する。
  トークンを、ブラウザ内の取り出せない鍵に結び付ける仕組みで、トークンが持ち出されても別の場所からは使えなくなる

## B. トークン仲介型

サーバーがログインとトークンの取得を担い、アクセストークンだけをフロントに渡す形。
App Service の Easy Auth で、`/.auth/me` からアクセストークンを取って JS で `Authorization` ヘッダーに付ける構成はこれに当たる。

- リフレッシュトークンは機密クライアント用なので、持ち出されてもクライアントシークレットが無いと使えない
- アクセストークンは JS に渡るので、XSS で持ち出される

## C. BFF

### BFF にアクセストークンは要らない

「BFF を作っても、ブラウザが BFF へのアクセストークンを持つ必要があるのでは」と考えがちだが、要らない。
**ログイン自体を BFF が行い**、その結果としてブラウザにセッションクッキーを発行する。
ブラウザと BFF の間で使う資格情報はこのクッキーだけ。

```mermaid
sequenceDiagram
  participant B as ブラウザ
  participant BFF as BFF（/auth, /api）
  participant IdP as IdP
  B->>BFF: GET /auth/login（画面遷移）
  BFF-->>B: 302 で IdP の認可画面へ（state と PKCE 付き）
  B->>IdP: ログイン
  IdP-->>B: 302 で /auth/callback?code=... へ
  B->>BFF: GET /auth/callback?code=...
  BFF->>IdP: コードをトークンに交換（BFF は機密クライアント）
  IdP-->>BFF: アクセストークンとリフレッシュトークン
  BFF-->>B: Set-Cookie でセッション ID を発行（HttpOnly）
  B->>BFF: fetch /api/todos（クッキー付き）
  BFF->>BFF: セッションからトークンを取り出して API を呼ぶ
```

呼びたい API が自前のものなら、**BFF と API を一体にしてもよい**。
その場合 API はセッションクッキーで利用者を識別すればよく、OAuth のトークンはどこにも出てこない。
OAuth のトークンが必要になるのは、別のリソースサーバー（外部 API や別チームの API）を呼ぶときだけ。

### 構成

```mermaid
flowchart LR
  B["ブラウザ<br/>HttpOnly クッキーだけ"] -->|"/api/* + クッキー"| S["BFF サーバー<br/>機密クライアント"]
  S <-->|"ログイン / トークン更新"| E["IdP"]
  S <--> R[("セッションストア<br/>Redis など")]
  S -->|"Authorization: Bearer"| API["バックエンド API"]
```

- クッキー: `__Host-` プレフィックス、`HttpOnly`、`Secure`、`SameSite=Lax`（または `Strict`）
- CSRF 対策: SameSite に加えて、API 呼び出しに独自ヘッダー（`X-CSRF: 1` など）を必須にする
- スケールアウトに備えて、セッションストアは共有にする（Redis など）。
  インスタンスの固定（ARR アフィニティなど）には頼らない
- クライアントシークレット: マネージド ID などをフェデレーション資格情報にしてシークレット自体をなくすのが理想。
  難しければ Key Vault などで管理する
- ログインの開始は `fetch` ではなく画面遷移（`location.assign('/auth/login')`）で行う。
  IdP の画面へのリダイレクトは `fetch` では辿れないため

### クッキーが届くかどうかが本当の制約

BFF の制約は「トークンが要る」ことではなく、**クッキーをブラウザが BFF に送ってくれるか**。
そのため、BFF と画面を同じオリジン（少なくとも同じサイト）に置く必要がある。
理由の詳細は [オリジン・サイト・クッキー・CORS・CSRF](origin-cookie-cors-csrf.md#まとめ-bff-や-api-を同じオリジンに置く理由) を参照。

| 画面 | BFF | クッキーの扱い |
|---|---|---|
| `xxx.cloudfront.net` | `yyy.execute-api...amazonaws.com` | 別サイト扱いでサードパーティクッキーになる。**使えない** |
| `app.example.com` | `api.example.com` | 同じサイトなので、`SameSite=Lax/Strict` でも送られる。CORS の設定は必要 |
| `app.example.com` | `app.example.com/api` | 同じオリジン。CORS も不要で、いちばん素直 |

## 静的ホスティング（S3 など）の場合

### おすすめ: CDN で同じオリジンにして BFF を足す

S3 での静的ホスティングはそのままにして、CDN でパスごとに振り分ける。

```mermaid
flowchart LR
  B["ブラウザ<br/>HttpOnly クッキーだけ"] --> CF["CloudFront<br/>app.example.com"]
  CF -->|"/*"| S3["S3<br/>静的ファイル"]
  CF -->|"/api/* と /auth/*"| BFF["BFF<br/>Lambda など"]
  BFF <-->|"ログイン（機密クライアント）"| IdP["IdP<br/>Cognito / Entra ID など"]
  BFF <--> D[("セッション<br/>DynamoDB など")]
  BFF -->|"Bearer トークン"| API["外部・別の API"]
```

CloudFront で気をつけること:

- `/api/*` と `/auth/*` のビヘイビア（パスごとの振り分けルール）
  - キャッシュポリシーは `CachingDisabled`
  - オリジンリクエストポリシーは、クッキーとクエリ文字列を転送するもの
  - オリジンが API Gateway や Lambda 関数 URL なら、`Host` ヘッダーを転送すると失敗する。
    `AllViewerExceptHostHeader` のように Host を除いて転送するものを選ぶ
- セッションの保存先: Lambda は状態を持てないので DynamoDB などに置く。
  トークンを暗号化してクッキーに直接入れる方法もあるが、クッキーの上限（約 4KB）を超えやすい
- この形なら独自ドメインが無くても動く（`xxx.cloudfront.net` の同一オリジンで成立する）

### その他の選択肢

- **サブドメインで同じサイトにする**: すでに独自ドメインを持っていて、API を別のサブドメインに分けたいとき。
  CORS は `credentials` 付きで設定する
- **SPA だけで完結させる**: サーバーを置けない、外部 API を直接呼ぶとき。
  A の「被害を小さくするためにやること」を全部やる

## API を同じオリジンに置くか、分けるか

BFF だけでなく、業務 API そのもの（バックエンド）を画面と同じオリジンに置くかどうかの考え方。

### Web だけが使う API なら、同じオリジンに置くのがよい

CDN やリバースプロキシで `/*` を SPA、`/api/*` を API に振り分ける形。

- **API サーバーがそのまま BFF を兼ねられ、クッキーで認証できる**: CDN の設定を間違えると、API の応答がキャッシュされる・エラーが書き換わるなどの事故が起きる（AWS の例は [BFF と ALB](../aws/bff-and-alb-auth.md#cloudfront-で同じオリジンにするときの注意点) を参照）
- **CORS が要らず、CSRF 対策も単純になる**: API サーバーから見た送信元が CDN になるので、利用者の IP をヘッダーから取り直す
- **入口が 1 つになり、WAF・ログ・回数制限を 1 か所で掛けられる**: CDN が待つ応答時間の上限があるので、長い処理は非同期にする
- **API の置き場所を変えても URL が変わらない**: 画面と API が同じドメインの運用に縛られる
- **CDN の拠点で TLS を終端し、API の応答も速くなることが多い**

### 同じオリジンに置くのは、SPA と API だけにする

同じオリジンに置いたものは、すべて同じ権限を持つ。
**ほかのものが混ざると、そこで起きた XSS で利用者のセッションを使われる。**

```mermaid
flowchart LR
  B["ブラウザ"] --> M["example.com"]
  M -->|"/*"| SPA["SPA"]
  M -->|"/api/*"| API["API（BFF）"]
  B --> U["files.example-usercontent.com<br/>利用者がアップロードしたファイル"]
  B --> LP["lp.example.com などの別サイト<br/>キャンペーンページ・CMS"]
```

- **利用者がアップロードした画像やファイル**は、別のドメインから配信する。
  同じオリジンで配信すると、HTML や SVG に仕込まれたスクリプトが利用者のセッションで動く
- **別のチームや外部の制作会社が更新するページ**（キャンペーンページ・CMS など）も、別のオリジンに分ける。
  同じサイトのサブドメインにする場合は、`SameSite` だけに頼らず `Origin` の確認も入れる

### API を別のオリジンに分けたほうがよい場合

**モバイルアプリや外部の提携先からも同じ API を使う**場合。
クッキーはブラウザ向けの仕組みなので、そうしたクライアントにはトークン（`Authorization: Bearer`）での認証が必要になる。

```mermaid
flowchart LR
  W["Web の SPA"] -->|"クッキー"| G1["example.com/api<br/>（同じオリジン）"]
  M["モバイルアプリ・提携先"] -->|"Bearer トークン"| G2["api.example.com"]
  G1 --> S["同じ API サーバー"]
  G2 --> S
```

- Web は今までどおり、同じオリジンの `/api` を経由してクッキーで認証する
- モバイルや提携先は、別の入口からトークンで認証する（モバイルアプリは認可コード ＋ PKCE）
- 裏側は同じ API でよい。
  ただし認証の入口を分け、**クッキーで認証したリクエストにだけ CSRF の確認を必ず掛ける**

## Azure での対応

- **Easy Auth で済ませる**: App Service の組み込み認証（Easy Auth）＋ コンテナの nginx で中継。
  詳しくは [Easy Auth の中継](../azure/easy-auth-token-relay.md)
- **CDN で同じオリジン**: Storage の静的 Web サイト ＋ Azure Front Door のパス振り分け ＋ BFF（Functions や App Service）
- **マネージドな BFF**: Static Web Apps。
  組み込みの認証があり、リンクした API（Functions・App Service など）を同じオリジンの `/api` で公開できる

Static Web Apps は BFF の形をそのままマネージドにしたものに近い。
ただし API 側に届くのは利用者の情報（`x-ms-client-principal` ヘッダー）で、アクセストークンではないと理解している。
自前の API で利用者を識別するだけなら十分だが、利用者の権限で外部 API を呼ぶ用途には向かないかもしれない（使う前に最新の仕様を確認する）。

## AWS での対応

Cognito で認証し、SPA を S3 ＋ CloudFront で配信する場合。
詳しくは [Cognito を使う SPA のトークンの扱いと構成の選び方](../aws/cognito-spa-auth.md) と [BFF と ALB](../aws/bff-and-alb-auth.md) を参照。

- **ブラウザで完結**: Amplify などで Cognito に直接ログインする。
  保存先と有効期間の見直しが必須
- **BFF（Lambda）**: CloudFront で `/api/*` と `/auth/*` を API Gateway ＋ Lambda に振り分け、セッションは DynamoDB
- **BFF（API サーバーが兼ねる）**: CloudFront で `/api/*` を ALB → API サーバーに振り分け、API サーバーがログインとセッションを担う
- **ロードバランサーで認証**: ALB の Cognito 認証（`authenticate-cognito`）

## 選び方

- **社内ツール・個人開発・学習用で、Entra ID ログイン、App Service で動かす**: Easy Auth ＋ nginx の中継（`/.auth/me` は Front Door などで遮断）
- **一般公開や機微なデータで、トークンを一切ブラウザに出したくない**: 自前の BFF
- **静的サイトの構成を変えたくないが、自前 API がある**: CDN で `/api` だけを BFF に振り分ける。
  BFF と API を一体にしてもよい
- **サーバーを置けない、外部 API をブラウザから直接呼ぶ**: ブラウザで完結（PKCE、メモリ保存、CSP、短命トークン）
- **AWS で Cognito を使う**: [Cognito を使う SPA の「選び方」](../aws/cognito-spa-auth.md#選び方)を参照

どの構成でもやること:

- **同じオリジンにする**。
  `/api` を中継してオリジンをそろえれば CORS が要らなくなり、クッキーもファーストパーティで扱える
- **API 側でトークンを必ず検証する**（`aud`・`iss`・`scp` または `roles`）
- **CSP で XSS そのものを減らす**
- **SPA のバンドルにシークレットを入れない**。
  クライアント ID とテナント ID は公開情報なので入れてかまわない

## 参考

- [RFC 10017: OAuth 2.0 for Browser-Based Applications](https://www.rfc-editor.org/rfc/rfc10017.html)
- [RFC 9700: OAuth 2.0 のセキュリティの指針](https://www.rfc-editor.org/rfc/rfc9700.html)
