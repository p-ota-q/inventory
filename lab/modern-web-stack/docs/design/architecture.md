# 全体の構成と、BFF・バックエンドの設計

> - **結論**: ブラウザーが話すのは同じオリジンの BFF だけにし、認可の判断は API が毎回行う。
> - **読むとき**: 画面・BFF・API の役割の分け方と、型の共有のしかたを決めるとき。
> - **判断ガイド**: [クラウドと設計](../../../../guides/cloud.md)

> **考察（推測を含む）**。
> 試しのアプリ（Taskboard）を、いま理想と考える形で作ったときの、層の分け方と各層の役割。
> 書いた日: 2026-12-19

## まとめ

- 層は 3 つ。
  画面（React の SPA）・BFF（Hono）・API（Go）で、ブラウザーが話すのは BFF だけ
- SPA と BFF は**同じオリジン**に置く。
  エッジ（ローカルは Caddy、クラウドは CloudFront や Front Door）が道で振り分ける
- BFF は「画面のための窓口」。
  ログインとトークンの保管・画面向けの集約・入力の検証・守りを受け持ち、業務のルールと認可の判断は持たない
- API は自分でトークンを確かめ、自分で認可する。
  BFF を信じ切らない（ゼロトラスト）
- バックエンドはヘキサゴナル（ポートとアダプター）。
  ドメインは何にも依存せず、HTTP と DB は外側の差し替えられる部品
- 型は 2 つの契約でつなぐ。
  BFF と API は OpenAPI から両方の型を作り、SPA と BFF は Hono RPC で BFF のコードがそのまま契約になる
- 生成したコードは、CI で「作り直しても差分が出ない」ことを確かめる

## 全体の図

```mermaid
flowchart TB
  browser["ブラウザー<br/>SPA（React）"]
  edge["エッジ<br/>Caddy ／ CloudFront ／ Front Door"]
  static["SPA の静的なファイル"]
  bff["BFF（Hono）<br/>OIDC のクライアント"]
  valkey[("Valkey<br/>セッション（暗号化）")]
  api["API（Go）<br/>トークンの検証と認可"]
  pg[("PostgreSQL")]
  idp["IdP<br/>Keycloak ／ Cognito ／ Entra ID"]

  browser -->|"HTTPS・クッキーだけ"| edge
  edge -->|"/ と /assets"| static
  edge -->|"/api と /auth"| bff
  bff --> valkey
  bff -->|"Bearer のアクセストークン"| api
  api --> pg
  bff <-->|"認可コード・トークン"| idp
  api -->|"公開鍵（JWKS）"| idp
  browser -->|"ログインの画面"| idp
```

## 1 回の操作の流れ

タスクを「進める」ボタンを押したときの流れ。

```mermaid
sequenceDiagram
  participant S as SPA
  participant B as BFF
  participant V as Valkey
  participant A as API
  participant D as PostgreSQL
  S->>B: PUT /api/projects/:id/tasks/:taskId<br/>クッキーと X-Taskboard-Csrf
  B->>B: CSRF の確認・入力の検証（共有の zod）
  B->>V: セッションを読む（暗号化をほどく）
  B->>B: 期限が近ければトークンを更新
  B->>A: PUT /v1/projects/{id}/tasks/{taskId}<br/>Authorization: Bearer・X-Request-Id
  A->>A: JWT の検証（署名・iss・aud・azp・scope・期限）
  A->>D: 利用者を引き、プロジェクトでの役割を引く
  A->>A: 方針の表で、task:update を持つか判断
  A->>D: version が同じときだけ更新
  A-->>B: 200 のタスク（または 403・404・409）
  B-->>S: 画面向けの形で返す
```

## BFF の役割

### やること

| 役割 | 中身 |
| --- | --- |
| 認証の窓口 | OIDC の機密クライアント。トークンを持ち、更新し、取り消す |
| セッション | HttpOnly のクッキーと、Valkey の暗号化したデータ |
| 画面向けの集約 | 複数の API を並べて呼び、1 つの形にまとめる |
| 画面向けの変換 | 権限の一覧を、ボタンの出し分けの真偽値に変える |
| 入力の検証 | SPA と同じ zod のスキーマ。項目ごとのメッセージを返す |
| 守り | CSRF・本文の上限・キャッシュの禁止・エラーの言い換え |

- 集約の例は、プロジェクトの画面（`GET /api/projects/:id`）。
  プロジェクト・メンバー・タスクの 3 つの API を並べて呼び、担当者の名前を引いて列に分ける
- バックエンドのエラーは、画面に出してよいものだけを通す。
  400・403・404・409 は中身ごと、それ以外は「しばらくしてからやり直す」にする

### やらないこと

- **業務のルールと認可の判断**は持たない。
  BFF が「出さない」ボタンは見た目だけで、断るのは API（E2E で、閲覧者が直接 API を呼んでも 403 になることを確かめている）
- DB には触らない。
  BFF が持つ状態はセッションだけ
- 名前やロールは、IdP のトークンから直接は取らない。
  API が検証したトークンから決めた値（`GET /v1/me`）をセッションに写す

### BFF を置く理由

- **トークンをブラウザーに置かない**ため。
  標準（RFC 10017）が、ブラウザーのアプリの形の中で最も安全とする形（[認証の標準](../facts/auth-standards.md)）
- 画面の都合（集約・形・文言）を、API に持ち込まないため。
  API は画面が増えても同じ契約のまま使える
- 画面と同じ言語（TypeScript）で書け、型を共有できる。
  画面を作る人が BFF も持てる

BFF のための注意:

- BFF が止まると全部止まる。
  2 つ以上で動かし、セッションは BFF の外（Valkey）に置いて、どの BFF でも読めるようにした
- 集約が増えすぎると、BFF が第 2 のバックエンドになる。
  計算や判断が要るものは API に足す

## バックエンドの設計

### 層と依存の向き

```mermaid
flowchart TB
  main["cmd/api<br/>組み立て・設定・起動"]
  http["internal/httpapi<br/>HTTP のアダプター（生成した型）"]
  auth["internal/auth<br/>JWT の検証"]
  app["internal/app<br/>ユースケースと Store のポート"]
  domain["internal/domain<br/>モデル・方針の表・エラー"]
  pg["internal/postgres<br/>Store の実装（sqlc）"]

  main --> http
  main --> pg
  main --> auth
  http --> app
  http --> auth
  auth --> app
  app --> domain
  pg --> app
  pg --> domain
```

- `domain` は標準ライブラリのほかに何も使わない。
  役割ごとの権限の表（`policy.go`）もここにあり、表を読むだけでテストできる
- `app` は「何をするか」だけを書く。
  DB は `Store` というインターフェイス（ポート）で、テストではメモリの偽物に差し替える
- `httpapi` と `postgres` は外側の部品。
  Web の枠組みや DB を変えても、`domain` と `app` は変えない

### 部品ごとの決めごと

| 決めごと | 中身 |
| --- | --- |
| HTTP | Go 1.22 からの標準の道の振り分けと、oapi-codegen の strict server |
| DB の呼び出し | sqlc。SQL を書き、型の付いた関数を作る（ORM は使わない） |
| マイグレーション | goose。バイナリに埋め込み、別のジョブ（`api migrate`）で流す |
| エラー | ドメインの種類を、RFC 9457 の problem+json に写す |
| 同時の更新 | タスクの `version` で楽観的にロックし、ずれたら 409 |
| 不変条件 | 「最後のオーナーは外せない」を、行ロックとトランザクションで守る |
| 利用者 | 初めて来たトークンの `sub` で登録する（JIT）。名前とメールはログインごとに更新 |
| ログ | slog の JSON。`X-Request-Id` を BFF から引き継ぐ |

### 見せない・漏らさない

- 見えないプロジェクトは、あっても 404 にする（あることを漏らさない）
- 見えるが権限が足りない操作は 403
- 画面に返す「できること」（`permissions`）は表示のためだけ。
  判断は毎回、DB の役割と方針の表から行う

### Go にした理由

- 1 つの静的なバイナリになり、シェルも無い最小のイメージ（distroless）に載せられる
- 標準ライブラリだけで、HTTP の道の振り分け・ログ・暗号がそろう
- 生成したコード（OpenAPI・SQL）と型で、手で書く変換が少ない

## 契約と型の共有

```mermaid
flowchart TB
  oas["contracts/openapi.yaml<br/>BFF と API の契約"]
  go["backend/internal/httpapi/api.gen.go"]
  ts["bff/src/backend/schema.gen.ts"]
  routes["bff/src/routes/api.ts<br/>型 ApiType"]
  web["web/src/api.ts<br/>hc（ApiType）"]
  shared["packages/shared<br/>入力の zod スキーマ"]

  oas -->|"oapi-codegen"| go
  oas -->|"openapi-typescript"| ts
  ts --> routes
  routes -->|"Hono RPC（型だけ）"| web
  shared --> routes
  shared --> web
```

| 境界 | 契約 | 破ったときに気づく所 |
| --- | --- | --- |
| BFF と API | OpenAPI（先に書く） | Go と BFF の型検査 |
| SPA と BFF | BFF のルートの型 | SPA の型検査 |
| 入力 | zod のスキーマ | SPA のフォームと BFF の検証の両方 |

- BFF と API は別の言語なので、言語に依らない OpenAPI を先に書く（契約ファースト）
- SPA と BFF は同じ言語なので、BFF のコードから型を作る方が手間が少ない。
  SPA は BFF の実装ではなく、型だけを読む（`import type`）
- 生成したコードはコミットする。
  CI で作り直して、差分が出たら失敗にする

## 画面（SPA）

- React 19・React Router・TanStack Query
- サーバーの状態は TanStack Query に任せ、画面の状態だけを React に持つ
- 401 が返ったらセッションを読み直し、ログインの画面に戻す。
  409 が返ったら最新を読み直す
- サーバーで描く（SSR）枠組みは使わない。
  ログインの後ろの業務の画面で、検索エンジン向けの描画が要らないため。
  静的なファイルなら CDN と S3 ／ Storage に置け、安い

## 入れなかったもの

| もの | 入れなかった理由 |
| --- | --- |
| マイクロサービス | 1 つのチームと 1 つの業務。分けるのはチームが分かれてから |
| GraphQL | 画面向けの形は BFF が作る。契約は OpenAPI で足りる |
| Next.js などの SSR | ログインの後ろの画面で、静的な配信の方が安く単純 |
| ドキュメント DB | [データの設計](data.md)で、表の方が合う理由を書いた |

## このあと足すなら

- OpenTelemetry の分散トレース。
  今の `X-Request-Id` を、W3C の `traceparent` に置き換える
- 監査のログ（誰がいつ何を変えたか）を、同じトランザクションで表に書く
- 非同期の処理（通知など）が要るなら、アウトボックスの表とワーカーを足す
- 負荷のテストと、レート制限（エッジの WAF と BFF の両方）
