# Taskboard（いまの理想の構成で作った試しのアプリ）

> - **結論**: React・Hono の BFF・Go の API で作った見本で、`docker compose up` だけで IdP と DB まで動く。
> - **読むとき**: BFF 構成の Web アプリを、動くコードと設計の説明で見たいとき。
> - **判断ガイド**: [クラウドと設計](../../guides/cloud.md)

React の画面・TypeScript（Hono）の BFF・Go の API で作った、小さなタスクボード。
`docker compose up` だけで、IdP（Keycloak）・PostgreSQL・Valkey まで含めて手元で動く。

![プロジェクトのボードの画面](docs/images/board.png)

## まとめ

- **構成**: SPA（React）→ BFF（Hono）→ API（Go）→ PostgreSQL。
  ブラウザーが話すのは、同じオリジンの BFF だけ
- **認証**: OIDC の認可コードと PKCE。
  トークンは BFF だけが持ち、ブラウザーには HttpOnly のクッキーだけを渡す（RFC 10017 の BFF の形）
- **認可**: IdP のロール（全体の管理者）と、DB にあるプロジェクトごとの役割の 2 段。
  判断は API が毎回行う
- **型**: BFF と API は OpenAPI から両方の型を作り、画面と BFF は Hono RPC で型を共有する
- **ネットワーク**: 手元でもクラウドのサブネットと同じ考えで 6 つに分け、DB や API にブラウザーから届かない
- **クラウド**: AWS と Azure に移すときの構成と月額を見積もった。
  小さな本番で AWS は約 $298、Azure は約 $226〜$511（DB の HA しだい）
- **CI/CD**: ワークフローの見本がある。
  inventory の中では動かず、別のリポジトリに切り出すと動く

## 動かし方

要るもの: Docker（Docker Desktop など）。
ほかは全部コンテナの中で動く。

```bash
docker compose up --build
```

- 初回は、イメージの作成と Keycloak の起動で数分かかる
- 全部が動いたら、[localhost:8080](http://localhost:8080) を開く
- 止めるのは `docker compose down`。
  データも消して最初からにするなら `docker compose down -v`

### 試せる人

| 名前 | パスワード | 役 |
| --- | --- | --- |
| `alice` | `password` | ふつうの人 |
| `bob` | `password` | ふつうの人 |
| `carol` | `password` | 管理者（`taskboard-admin`） |

### 触ってみること

1. bob で一度ログインして、ログアウトする（招かれるには、一度ログインしている必要がある）
2. alice でプロジェクトを作り、タスクを足して「進める」で動かす
3. メンバーに `bob@example.com` を閲覧者で招く
4. bob でログインし直すと、ボタンが出ず、読むだけになっている
5. carol でログインすると、メンバーでないプロジェクトも「管理者として閲覧」で読める
6. ブラウザーの開発ツールで、クッキーが HttpOnly で、JavaScript から何も読めないことを見る

- IdP（Keycloak）の管理の画面は [localhost:8180](http://localhost:8180)（`admin` ／ `admin`）
- ポートは `127.0.0.1` にだけ開くので、同じ LAN のほかの機械からは触れない

## 構成

```mermaid
flowchart TB
  browser["ブラウザー（React の SPA）"]
  edge["edge（Caddy）<br/>SPA を配り、/api と /auth を BFF へ"]
  bff["bff（Hono）<br/>ログイン・セッション・画面向けの API"]
  api["api（Go）<br/>トークンの検証・認可・業務のルール"]
  pg[("postgres")]
  vk[("valkey<br/>セッション")]
  kc["keycloak<br/>IdP"]

  browser --> edge
  edge --> bff
  bff --> api
  bff --> vk
  api --> pg
  bff <--> kc
  api --> kc
  browser -->|"ログインの画面"| kc
```

| 層 | 主なもの |
| --- | --- |
| 画面 | React 19・React Router・TanStack Query・Vite |
| BFF | Hono・openid-client・iovalkey・zod（Node 26） |
| API | Go 1.27・net/http・oapi-codegen・sqlc・pgx・goose |
| データ | PostgreSQL 18・Valkey 9 |
| IdP | Keycloak 26（クラウドでは Cognito か Entra ID） |
| エッジ | Caddy（クラウドでは CloudFront か Front Door） |
| 道具 | pnpm・Biome・Vitest・Playwright・TypeScript 7 |

## フォルダー

```text
contracts/openapi.yaml   BFF と API の契約（ここから Go と TypeScript の型を作る）
backend/                 API（Go）。domain・app・httpapi・postgres・auth
bff/                     BFF（Hono）。routes・auth（OIDC とセッション）・backend（API の呼び出し）
web/                     画面（React）
packages/shared/         画面と BFF で共有する入力のスキーマ（zod）
tools/codegen/           OpenAPI から BFF の型を作る道具
e2e/                     ブラウザーで通しで確かめるテスト（Playwright）
infra/                   Keycloak の設定・Caddy・DB の初期化・デプロイの手順
docs/                    設計の考察（design/）と、調べた事実（facts/）
.github/                 CI/CD のワークフローと Dependabot の見本
compose.yaml             手元で全部を動かす
```

## 文書

設計の考察:

- [全体の構成と、BFF・バックエンドの設計](docs/design/architecture.md)
- [認証・認可・トークンの持ち方](docs/design/auth.md)
- [データの設計（DB の選び方）](docs/design/data.md)
- [ネットワークの設計](docs/design/network.md)
- [AWS に移すなら（構成と月額）](docs/design/aws.md)
- [Azure に移すなら（構成と月額）](docs/design/azure.md)
- [CI/CD](docs/design/cicd.md)

調べた事実:

- [ブラウザーのアプリの認証の標準](docs/facts/auth-standards.md)
- [AWS の単価（東京）](docs/facts/pricing-aws.md)
- [Azure の単価（東日本）](docs/facts/pricing-azure.md)

## 開発のしかた

コードを変えながら動かすときは、`watch` を使う。
保存すると、変えたサービスだけを作り直して入れ替える。

```bash
docker compose watch
```

テストとコードの生成（Node 24 以上・Go 1.27 以上が要る）:

```bash
npm install -g pnpm@12.30.1       # pnpm が無ければ
pnpm install
pnpm lint && pnpm typecheck && pnpm test
(cd backend && go vet ./... && go test ./...)
pnpm e2e                          # docker compose up のあとで。PW_CHANNEL=msedge で Edge を使う
```

契約や SQL を変えたら、型を作り直す（作ったコードもコミットする）:

```bash
(cd backend && go tool oapi-codegen -config oapi-codegen.yaml ../contracts/openapi.yaml)
(cd backend && docker run --rm -v "$PWD:/src" -w /src sqlc/sqlc:1.31.1 generate)
pnpm gen:api
```

## 別のリポジトリにする

このフォルダーは、外のファイルに頼らない形にしてある。
inventory の歴史ごと切り出すなら:

```bash
git subtree split --prefix=lab/modern-web-stack -b taskboard
git push <新しいリポジトリ> taskboard:main
```

- `.github/` のワークフローと Dependabot は、切り出したリポジトリの直下で動く
- デプロイには、GitHub の Environment（`build`・`staging`・`production`）と、そこに置く変数が要る（[CI/CD](docs/design/cicd.md)）

## 確かめたこと

- Go のテスト（ドメイン・ユースケース・トークンの検証）と、TypeScript のテスト（BFF 12 本・共有のスキーマ 5 本）が通る
- E2E 7 本が、手元の docker compose と Edge で通る。
  権限ごとの見え方・直接の API 呼び出しの 403・クッキーの属性・CSRF・ログアウト
- `govulncheck` と `pnpm audit --prod` で、既知の脆弱性が無い
- ワークフローは actionlint と zizmor、デプロイのスクリプトは shellcheck を通した
- デプロイのワークフローは動かしていない（クラウドの環境が無いため）
