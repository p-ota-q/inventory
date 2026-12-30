# Azure に移すなら

> - **結論**: 小さな本番で、DB の高可用性を入れると月約 $511、入れなければ約 $226 の見積もり。
> - **読むとき**: コンテナの Web アプリを Azure に置くときの構成・月額や、AWS との差を知りたいとき。
> - **判断ガイド**: [クラウドと設計](../../../../guides/cloud.md)

> **考察（推測を含む）**。
> Taskboard を Azure の東日本リージョンに移すときの構成・手順・月額の見積もり。
> 単価は [Azure の単価（事実）](../facts/pricing-azure.md) から取った。
> 書いた日: 2026-12-19

## まとめ

- 構成は Front Door（＋WAF）・Storage（SPA）・Container Apps・PostgreSQL Flexible Server・
  Azure Managed Redis・Entra ID ／ External ID
- AWS と同じく、アプリのコードは変えず、環境変数と IdP の設定を変える
- 月額の目安（税抜き・1 ドル 150 円）は、検証の環境で**約 $116（約 1.7 万円）**
- 小さな本番は、DB の高可用性（HA）を入れると**約 $511（約 7.7 万円）**、入れなければ約 $226（約 3.4 万円）
- 差の元は PostgreSQL。
  Burstable は HA に対応しないので、HA には汎用（2 vCore）の 2 台分が要る
- Container Apps は、待機中の安い単価が効くので、アクセスの少ないアプリでは安い。
  ずっと忙しいなら Fargate より高い

## 置き換えの表

| 手元 | Azure |
| --- | --- |
| edge（Caddy） | Front Door Standard ＋ WAF ＋ Storage の静的 Web サイト |
| bff | Container Apps（外からの入口あり・Front Door からだけ受ける） |
| api | Container Apps（環境の中からだけ呼べる入口） |
| migrate | Container Apps のジョブ（手動で起動） |
| postgres | PostgreSQL Flexible Server（VNet 統合） |
| valkey | Azure Managed Redis（プライベートエンドポイント） |
| keycloak | Entra ID（社内向け）か Entra External ID（社外向け） |
| 環境変数の秘密 | Key Vault（マネージド ID で読む） |
| docker compose のネットワーク | VNet・サブネット・NSG |

## 構成図

```mermaid
flowchart TB
  user["ブラウザー"]
  fd["Front Door Standard ＋ WAF"]
  st[("Storage<br/>静的 Web サイト（SPA）")]
  subgraph vnet["VNet（東日本）"]
    subgraph env["Container Apps の環境"]
      bff["BFF（外の入口）"]
      api["API（中の入口）"]
      job["マイグレーションのジョブ"]
    end
    pg[("PostgreSQL<br/>Flexible Server")]
    redis[("Azure Managed Redis")]
    kv["Key Vault"]
  end
  entra["Entra ID ／ External ID"]

  user --> fd
  fd -->|"/ と /assets"| st
  fd -->|"/api と /auth"| bff
  bff --> api
  bff --> redis
  api --> pg
  job --> pg
  bff --> entra
  api --> entra
  user -->|"ログインの画面"| entra
  kv -.->|"マネージド ID"| bff
  kv -.-> api
```

## 部品ごとの決めごと

### 入口（Front Door）

- 既定の行き先は Storage の静的 Web サイト。
  `/api/*` と `/auth/*` は BFF の Container App へ、キャッシュせずに送る
- SPA の道（`/projects/...`）は、ルールエンジンで `/index.html` に書き換える
- CSP などのヘッダーも、ルールエンジンで付ける
- Standard の WAF はカスタムルールだけ（回数の制限・国や IP の制限）。
  マネージドの規則集とオリジンへの Private Link が要るなら Premium（基本料金が月 $330）

### BFF を Front Door からだけ受けるには

- Standard では、BFF の入口はインターネットに開いている
- BFF に、`X-Azure-FDID` のヘッダーが自分の Front Door の ID かを確かめる処理を足す（今は無い）
- 入口の IP の制限に、Front Door の送り元の範囲を入れる手もある

### コンテナ（Container Apps）

- 環境は VNet に入れ、Consumption のプロファイルだけを使う
- BFF と API は、最小のレプリカ数を 2 にする（0 まで縮めると、最初の 1 回が遅い）
- API の入口は「環境の中だけ」にし、BFF は `http://api` のような環境の中の名前で呼ぶ
- マイグレーションは手動で起動するジョブ。
  デプロイの手順の中で起動し、終わるのを待つ
- イメージは Container Registry から、マネージド ID で取る（パスワードを置かない）

### データ

- PostgreSQL Flexible Server は、VNet 統合（専用のサブネット）で外に出さない
- 検証は Burstable の B1ms、本番は汎用の D2ds v5 にゾーン冗長の HA を付ける
- Azure Managed Redis は B0 から始め、プライベートエンドポイントでつなぐ
- 移す前に確かめること: Flexible Server で PostgreSQL 18 を選べるか

### 認証（Entra）

| 設定 | 値 |
| --- | --- |
| BFF のアプリの登録 | Web・クライアントの秘密か証明書・リダイレクト URI |
| API のアプリの登録 | スコープを公開し、アプリのロール `taskboard-admin` を作る |
| ロールの割り当て | 管理者のユーザーかグループに `taskboard-admin` |

API の環境変数:

```bash
OIDC_ISSUER=https://login.microsoftonline.com/<テナント ID>/v2.0
OIDC_JWKS_URL=https://login.microsoftonline.com/<テナント ID>/discovery/v2.0/keys
OIDC_AUDIENCE=<API のクライアント ID>
OIDC_CLIENT_IDS=<BFF のクライアント ID>
OIDC_REQUIRED_SCOPE=<公開したスコープの名前>
OIDC_ROLES_CLAIM=roles
```

- スコープは `scp` に、ロールは `roles` に入る（[認証の標準（事実）](../facts/auth-standards.md)）
- 移す前に確かめること: API のアクセストークンの版（v1 と v2 で `iss` と `aud` の形が変わる）。
  External ID なら、発行者の URL の形

### 秘密の値

- Key Vault に、DB のパスワード 2 つ・クライアントの秘密・セッションの鍵を置く
- Container Apps のシークレットから Key Vault を参照し、マネージド ID で読む
- GitHub からのデプロイは、Entra ID のフェデレーション資格情報で OIDC ログインする（[CI/CD](cicd.md)）

## 月額の見積もり

前提:

- 東日本・従量課金・1 か月 730 時間・税抜き・1 ドル 150 円
- 通信は月 50 GB・500 万リクエスト、ログは 5 GB まで（無料の枠に収まる）
- 利用者は 5 万 MAU まで（External ID の無料の枠）
- Container Apps は、2 割の時間だけ動き、8 割は待機中とした

| 項目 | 検証 | 小さな本番 |
| --- | --- | --- |
| Container Apps | $11.9（0.25 vCPU × 2） | $65.2（0.5 vCPU × 4） |
| Front Door Standard | $46.1 | $46.1 |
| PostgreSQL | $23.4（B1ms） | $365.1（D2ds v5・HA） |
| Managed Redis | $14.6（B0） | $14.6（B0） |
| プライベートエンドポイント | $14.6（2 つ） | $14.6（2 つ） |
| Container Registry・Key Vault | $5.4 | $5.4 |
| Storage・ログ・Entra | $0 | $0 |
| **合計** | **約 $116（約 1.7 万円）** | **約 $511（約 7.7 万円）** |

- Container Apps の額は、毎月の無料枠（18 万 vCPU 秒・36 万 GiB 秒・200 万リクエスト）を引いた
- 本番で HA を外し、Burstable の B2s にすると、PostgreSQL は $80.3 になり、合計は約 $226
- Managed Redis の $14.6 は 1 ノードの分。
  公式が本番で勧める 2 ノード（高可用性）にすると $29.2 になり、合計は $14.6 増える
- Container Apps がずっと動いている（待機にならない）なら、本番で $88 ほど増える
- 入れていないもの: DNS・ゾーンをまたぐ通信・Azure Monitor のアラーム・サポートの契約

### 決めきれない料金

- Container Apps の「Environment」の時間の課金（$0.1 / 時・月 $73）は、入れていない。
  公式の資料の書き方が揃わないため（[Azure の単価（事実）](../facts/pricing-azure.md)）。
  料金のページは、管理の料金を Dedicated のプラン・環境のプライベートエンドポイント・計画メンテナンスに付くものとしている。
  この構成は従量（Consumption）だけで、環境にプライベートエンドポイントも付けないので、掛からない見込み
- 計画メンテナンスの時間帯を設定するとかかる、という Q&A の回答がある。
  設定しないか、請求で確かめる

### 下げ方と増えるところ

- 検証は Front Door の代わりに、手元と同じ edge（Caddy）のコンテナを入口にすると、$46 ほど下がる。
  ただし本番と形が変わり、WAF も無くなる
- 本番の DB は、予約（1 年か 3 年）で下がる
- 利用者が 5 万 MAU を超えると、External ID は超えた分が $0.03 / MAU（10 万 MAU で月 $1,500）

## AWS との比べ

| 点 | AWS | Azure |
| --- | --- | --- |
| 小さな本番（DB の HA あり） | 約 $298 | 約 $511 |
| DB の HA の最小 | t4g.small の Multi-AZ（$73.7） | 汎用 2 vCore の 2 台（$356.2） |
| 出口 | NAT Gateway が要る（2 台で $99.1） | 環境の既定の出口で足りる |
| CDN の固定費 | 無い（無料枠） | Front Door Standard の $35 |
| 認証の無料の枠 | 1 万 MAU | 5 万 MAU |

- 小さいうちは AWS が安い。
  差のほとんどは DB の HA の最小の大きさ
- 利用者が多い（数万 MAU）なら、IdP の無料の枠の差で Azure が近づく
- どちらも、DB と出口と CDN の固定費が大半で、コンテナの額は小さい

## 移す順番

1. IaC（Bicep か Terraform）で、VNet・Container Apps の環境・PostgreSQL・Managed Redis・Key Vault・
   Container Registry・Storage・Front Door を作る
2. Entra でアプリを 2 つ登録し、スコープとアプリのロールを作る
3. GitHub Actions のフェデレーション資格情報を作り、イメージを Container Registry に載せる
4. マイグレーションのジョブを流し、API と BFF を立ち上げる
5. SPA を Storage に置き、Front Door の道とヘッダーを確かめる
6. E2E をステージングの URL に向けて流す（ログインの画面の操作は Entra に合わせる）

## 関連

- [Azure の単価（事実）](../facts/pricing-azure.md)
- [AWS に移すなら](aws.md)
- [ネットワークの設計](network.md)
- [CI/CD](cicd.md)
