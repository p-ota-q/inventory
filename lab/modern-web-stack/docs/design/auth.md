# 認証・認可・トークンの持ち方

> - **結論**: トークンは BFF だけが持ち、ブラウザーには HttpOnly のクッキーだけを渡し、CSRF は 3 つの守りを重ねる。
> - **読むとき**: BFF のセッション・クッキー・トークンの検証・認可を、実装の細かさで決めるとき。
> - **判断ガイド**: [クラウドと設計](../../../../guides/cloud.md)

> **考察（推測を含む）**。
> Taskboard で、だれがログインしているかをどう確かめ、何をしてよいかをどう決め、トークンをどこに置くか。
> 書いた日: 2026-12-19

## まとめ

- ログインは OIDC の**認可コードと PKCE**。
  BFF が機密クライアントになり、IdP の画面でパスワードを入れる（アプリはパスワードに触れない）
- **トークンはブラウザーに置かない**。
  アクセス・リフレッシュ・ID のトークンは BFF だけが持ち、Valkey に暗号化して置く
- ブラウザーが持つのは、意味の無い ID を入れた `__Host-Http-tb_session` のクッキーだけ。
  HttpOnly・Secure・SameSite=Strict・Path=/
- CSRF は 3 つを重ねる。
  SameSite=Strict・独自のヘッダー（`X-Taskboard-Csrf: 1`）・Origin と Sec-Fetch-Site の確認
- 認可は 2 段。
  IdP のロール（全体の管理者）と、DB にあるプロジェクトごとの役割（オーナー・編集者・閲覧者）
- API は BFF を信じ切らず、毎回トークンを自分で確かめる。
  署名・発行者・宛先・クライアント・スコープ・期限・種類を見る
- IdP は設定だけで差し替えられるようにした（Keycloak・Cognito・Entra ID）

## 全体の流れ

### ログイン

```mermaid
sequenceDiagram
  participant U as ブラウザー
  participant B as BFF
  participant V as Valkey
  participant I as IdP
  participant A as API
  U->>B: GET /auth/login?returnTo=/projects/x
  B->>B: state・nonce・PKCE の verifier を作る
  B->>V: ログインの途中の情報を保存（10 分・1 回だけ）
  B-->>U: 302 で IdP へ（__Host-Http-tb_login のクッキー）
  U->>I: ID とパスワード（IdP の画面）
  I-->>U: 302 で /auth/callback?code&state
  U->>B: GET /auth/callback
  B->>V: ログインの途中の情報を取り出して消す
  B->>I: 認可コードをトークンに換える<br/>（クライアントの秘密と PKCE）
  B->>B: state・nonce・ID トークンを確かめる
  B->>A: GET /v1/me（アクセストークン）
  A-->>B: 名前・メール・ロール（初回は登録）
  B->>V: セッションを新しい ID で保存（暗号化）
  B-->>U: 302 で returnTo へ（__Host-Http-tb_session）
```

### ふだんのリクエスト

- SPA は `/api/...` を、同じオリジンへ `fetch` で呼ぶ。
  クッキーはブラウザーが付け、JavaScript はトークンを見ない
- BFF はセッションを読み、アクセストークンの残りが 60 秒を切っていれば更新する
- 同じセッションの更新は、同時に何本来ても 1 回にまとめる（SPA は並べて呼ぶため）
- 更新に失敗したら、セッションを消して 401 を返す。
  SPA はログインの画面に戻す

### ログアウト

1. SPA が `POST /auth/logout` を呼ぶ
2. BFF がセッションを消し、リフレッシュトークンを IdP で取り消す（失敗してもログアウトは続ける）
3. BFF が IdP のログアウトの URL（`id_token_hint` 付き）を返し、SPA がそこへ移る
4. IdP が自分のセッションを終え、アプリのトップに戻す

- Keycloak では、2 の取り消しだけで IdP のセッションも終わる（試して確かめた）。
  そのため 3 で Keycloak のログに `LOGOUT_ERROR`（`session_expired`）が 1 件出るが、害は無い
- 2 と 3 の両方を残すのは、IdP ごとに効き方が違うため。
  取り消しは、ブラウザーが IdP に着かなくても効く。
  IdP のログアウトは、ほかのアプリと共有している SSO も終わらせる

## トークンの持ち方

### どこに何を置くか

| もの | 置き場 | 寿命 |
| --- | --- | --- |
| アクセストークン | Valkey（BFF だけ） | 5 分（Keycloak の設定） |
| リフレッシュトークン | Valkey（BFF だけ） | 使うたびに替わる・1 回限り |
| ID トークン | Valkey（ログアウトに使う） | ログアウトまで |
| セッションの ID | ブラウザーのクッキー | 無操作 30 分・最長 8 時間（Valkey 側で切る） |
| ログインの途中の情報 | Valkey とクッキー | 10 分・1 回限り |

- セッションの寿命は、IdP の SSO の寿命（無操作 30 分・最長 8 時間）に合わせた。
  RFC 10017 の「リフレッシュトークンの最大の寿命と同じにする」に沿う
- リフレッシュトークンはローテーション（使うたびに新しいものに替わり、古いものは使えない）。
  盗まれて使われると、正しい側の次の更新が失敗して気づける

### Valkey の中身を守る

- セッションの中身は AES-256-GCM で暗号化する。
  鍵は `SESSION_SECRET` から HKDF で作る
- 保存の名前は `tb:sess:` にセッション ID の SHA-256 を付けたもの。
  Valkey の中身が漏れても、そのままクッキーには使えない
- 暗号化の追加データ（AAD）に保存の名前を入れる。
  別のセッションの場所に写した暗号文は、ほどけない
- ログインのたびに新しいセッション ID を作る（セッションの固定化を防ぐ）

### サーバーにセッションを置く理由

RFC 10017 は、クッキーに暗号化したトークンを入れる形（クライアント側のセッション）も認めている。
それでもサーバーに置いた理由:

- トークンが 3 つあると、クッキーの大きさ（4 KB ほど）を超えやすい。
  Entra ID のトークンは特に大きい
- 管理者が、特定のセッションをすぐに消せる
- 暗号化していても、トークンがブラウザーのディスクに残らない

代わりに Valkey が止まると全員がログアウトする。
クラウドでは複数の AZ にまたがるマネージドの Valkey ／ Redis を使う。

## クッキーと CSRF

### クッキー

| 名前 | 属性 | 用途 |
| --- | --- | --- |
| `__Host-Http-tb_session` | HttpOnly・Secure・SameSite=Strict | セッション |
| `__Host-Http-tb_login` | HttpOnly・Secure・SameSite=Lax | ログインの途中 |

- `__Host-` は、Secure・Path=/・Domain 無しをブラウザーに強制させる。
  サブドメインから上書きできない
- `__Host-Http-` は、さらに HttpOnly（JavaScript から作れない）を強制させる。
  知らないブラウザーでも `__Host-` の決まりは効く
- ログインの途中のクッキーだけ Lax にした。
  IdP から戻るのは別のサイトからの移動なので、Strict だと付かない

### CSRF の 3 つの守り

| 守り | 防げるもの |
| --- | --- |
| SameSite=Strict | 別のサイトからのリクエストにクッキーが付かない |
| 独自のヘッダー | 別のオリジンからは、プリフライトで止まる |
| Origin と Sec-Fetch-Site | 書き換えのリクエストが、このアプリの画面から来たか |

- 独自のヘッダーは、`/api` のすべてのリクエストと `/auth/logout` に求める。
  BFF は CORS を許さないので、別のオリジンのページからは付けられない
- SameSite だけだと、同じサイトのサブドメインを乗っ取られたときに防げない。
  ヘッダーと Origin の確認は、その場合の守り
- `/auth/login` と `/auth/callback` は画面の移動で来るので、ヘッダーを求めない。
  代わりに state・nonce・PKCE とログインの途中の情報（1 回限り）で守る
- ログインのあとの戻り先は、アプリの中のパス（`/` で始まり `//` で始まらない）だけにする

## API でのトークンの確かめ方

| 見るもの | 期待する値（ローカル） |
| --- | --- |
| 署名 | IdP の公開鍵（JWKS）。RS256・ES256・PS256 だけ |
| `iss` | `http://localhost:8180/realms/taskboard` |
| `aud` | `taskboard-api` |
| `azp` ／ `client_id` | `taskboard-bff` |
| `scope` ／ `scp` | `taskboard` を含む |
| `exp` | 必須。30 秒のずれまで許す |
| `typ` ／ `token_use` | アクセストークン（ID トークンを断る） |

- 公開鍵は IdP から取り、キャッシュする。
  鍵の入れ替えにも追いつく
- `alg: none` や、ほかの鍵で署名したトークンは断る（テストで確かめている）
- ID トークンをアクセストークンとして使い回す攻撃を、種類の確認で断る

## 認可

### 2 段の役割

| 段 | どこにあるか | 例 |
| --- | --- | --- |
| 全体のロール | IdP（トークンの `roles`） | `taskboard-admin` |
| プロジェクトの役割 | DB（`project_members`） | オーナー・編集者・閲覧者 |

- 全体のロールは、人事や組織に結び付く「誰か」の属性。
  IdP で管理する
- プロジェクトの役割は、アプリの中で利用者が付け外しする。
  トークンに入れると、変えてもトークンが替わるまで効かないので、DB に置く

### 方針の表

| 権限 | オーナー | 編集者 | 閲覧者 |
| --- | --- | --- | --- |
| 読む | ○ | ○ | ○ |
| タスクを作る・変える・消す | ○ | ○ | × |
| メンバーを管理する | ○ | × | × |
| プロジェクトを消す | ○ | × | × |

- 管理者（`taskboard-admin`）は、メンバーでなくても全部を読める。
  書き換えは、メンバーとしての役割があるときだけ
- 表は `backend/internal/domain/policy.go` にあり、Go のテストで確かめている
- 見えないものは 404、見えるが権限が無いものは 403

### 画面での出し分け

- API は、プロジェクトごとに「この人ができること」の一覧を返す
- BFF はそれを `can.createTask` などの真偽値に変え、SPA はボタンを出し分ける
- 出し分けは使いやすさのため。
  守りは API の判断で、E2E は「閲覧者が直接 API を呼んでも 403」を確かめている

## IdP の差し替え

API と BFF は、IdP の違いを設定で吸収する。

| 設定 | Keycloak（ローカル） | Cognito | Entra ID |
| --- | --- | --- | --- |
| `OIDC_AUDIENCE` | `taskboard-api` | 空（確かめない） | API のクライアント ID |
| `OIDC_CLIENT_IDS` | `taskboard-bff` | アプリのクライアント ID | BFF のクライアント ID |
| `OIDC_REQUIRED_SCOPE` | `taskboard` | 独自のスコープ | 公開したスコープ |
| `OIDC_ROLES_CLAIM` | `roles` | `cognito:groups` | `roles` |

- Cognito のアクセストークンには、ふつう `aud` が無い。
  代わりに `client_id` とスコープで、どのアプリ向けかを確かめる
- `OIDC_AUDIENCE` と `OIDC_CLIENT_IDS` が両方とも空だと、API は起動しない。
  設定の漏れで、ほかのアプリ向けのトークンまで通るのを防ぐ
- Entra ID のスコープは `scp` に入る。
  API は `scope` と `scp` の両方を読む

移すときに確かめること:

- リフレッシュトークンのローテーションを、IdP の設定で有効にできるか
- IdP のログアウトの URL の作り方（Cognito は独自のログアウトのエンドポイント）
- トークンの取り消しのエンドポイントがあるか
- IdP の画面の言語と見た目を、どこまで変えられるか

## ローカルでの割り切り

- Keycloak は `start-dev`（HTTP）で動かし、BFF は `OIDC_ALLOW_HTTP=true` で HTTP の IdP を許す。
  クラウドでは使わない設定
- クライアントの秘密・セッションの鍵・DB のパスワードは、ローカルの決まった値。
  クラウドでは Secrets Manager ／ Key Vault から渡す
- `http://localhost` は、ブラウザーが「安全な文脈」として扱う。
  そのため `Secure` と `__Host-` のクッキーが HTTP のローカルでも使える

## 関連

- [認証の標準（事実）](../facts/auth-standards.md)
- [全体の構成と BFF の役割](architecture.md)
- [ネットワークの設計](network.md)
