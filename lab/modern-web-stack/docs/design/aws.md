# AWS に移すなら

> - **結論**: 小さな本番で月約 $298 の見積もりで、いちばん大きいのは NAT Gateway の約 $99。
> - **読むとき**: コンテナの Web アプリを AWS に置くときの構成・月額・移す順番を知りたいとき。
> - **判断ガイド**: [クラウドと設計](../../../../guides/cloud.md)

> **考察（推測を含む）**。
> Taskboard を AWS の東京リージョンに移すときの構成・手順・月額の見積もり。
> 単価は [AWS の単価（事実）](../facts/pricing-aws.md) から取った。
> 書いた日: 2026-12-19

## まとめ

- 構成は CloudFront（＋WAF）・S3・内部の ALB・ECS Fargate・RDS for PostgreSQL・
  ElastiCache for Valkey・Cognito
- 手元の部品と 1 対 1 で置き換えられる。
  アプリのコードは変えず、環境変数と IdP の設定だけを変える
- 月額の目安（税抜き・1 ドル 150 円）は、検証の環境で**約 $122（約 1.8 万円）**、
  小さな本番で**約 $298（約 4.5 万円）**
- いちばん大きいのは NAT Gateway（本番で約 $99）。
  次が RDS の Multi-AZ と Fargate
- 利用者が 1 万 MAU を超えると、Cognito の料金が目立ってくる（5 万 MAU で月 $600）

## 置き換えの表

| 手元 | AWS |
| --- | --- |
| edge（Caddy） | CloudFront ＋ WAF ＋ S3（SPA） |
| bff・api | ECS Fargate（ARM）＋ 内部の ALB |
| bff から api | ECS Service Connect（`http://api:8080` のまま） |
| migrate | 同じイメージの ECS のタスク（デプロイで 1 回動かす） |
| postgres | RDS for PostgreSQL（Multi-AZ） |
| valkey | ElastiCache for Valkey（Serverless） |
| keycloak | Cognito のユーザープール |
| 環境変数の秘密 | Secrets Manager（タスク定義の `secrets`） |
| docker compose のネットワーク | VPC・サブネット・セキュリティグループ |

## 構成図

```mermaid
flowchart TB
  user["ブラウザー"]
  cf["CloudFront ＋ WAF"]
  s3[("S3<br/>SPA の静的なファイル")]
  subgraph vpc["VPC（東京・2 つの AZ）"]
    alb["内部の ALB<br/>（VPC オリジン）"]
    bff["ECS: BFF × 2"]
    api["ECS: API × 2"]
    rds[("RDS for PostgreSQL<br/>Multi-AZ")]
    vk[("ElastiCache<br/>for Valkey")]
    nat["NAT Gateway × 2"]
  end
  cognito["Cognito<br/>ユーザープール"]
  sm["Secrets Manager"]

  user --> cf
  cf -->|"/ と /assets"| s3
  cf -->|"/api と /auth"| alb
  alb --> bff
  bff -->|"Service Connect"| api
  bff --> vk
  api --> rds
  bff --> nat
  api --> nat
  nat --> cognito
  user -->|"ログインの画面"| cognito
  sm -.->|"起動時に渡す"| bff
  sm -.-> api
```

## 部品ごとの決めごと

### 入口（CloudFront）

- 既定の行き先は S3（オリジンアクセスコントロールで、CloudFront からだけ読める）
- `/api/*` と `/auth/*` は内部の ALB へ。
  キャッシュしない設定にし、クッキー・クエリ・`Origin` などのヘッダーをそのまま渡す
- SPA の道（`/projects/...`）は、CloudFront Functions で `/index.html` に書き換える。
  エラーの応答の差し替えは `/api` の 404 まで HTML にしてしまうので使わない
- CSP などのヘッダーは、レスポンスヘッダーのポリシーで付ける（手元の Caddyfile と同じ値）
- WAF は AWS のマネージドルール（よくある攻撃・既知の悪い入力）と、IP ごとの回数の制限

### コンテナ（ECS Fargate）

- BFF と API は ARM（Graviton）で、それぞれ 2 タスク以上を別の AZ に置く
- デプロイはローリングで、サーキットブレーカー（失敗したら前の版に戻す）を有効にする
- API は ALB に載せず、Service Connect の名前（`api`）でだけ呼べるようにする
- ログは CloudWatch Logs へ。
  JSON なので、Logs Insights で `requestId` から BFF と API をたどれる

### データ

- RDS for PostgreSQL は Multi-AZ、自動バックアップとポイントインタイムの復元を有効にする
- アプリ用とマイグレーション用の利用者を分ける（[データの設計](data.md)）
- ElastiCache for Valkey は Serverless。
  ノードの大きさを決めずに始められ、複数の AZ にまたがる
- 移す前に確かめること: RDS で PostgreSQL 18 を選べるか。
  選べないなら、`uuidv7()` の代わりに ID をアプリで作る

### 認証（Cognito）

| 設定 | 値 |
| --- | --- |
| BFF のアプリのクライアント | 秘密あり・認可コードのフローだけ |
| コールバックの URL | `https://<ドメイン>/auth/callback` |
| ログアウトの戻り先 | `https://<ドメイン>/` |
| リソースサーバー | API。スコープを 1 つ作る |
| 管理者 | グループ `taskboard-admin` |

API の環境変数:

```bash
OIDC_ISSUER=https://cognito-idp.ap-northeast-1.amazonaws.com/<ユーザープール ID>
OIDC_AUDIENCE=                      # Cognito のアクセストークンには aud が無い
OIDC_CLIENT_IDS=<BFF のクライアント ID>
OIDC_REQUIRED_SCOPE=<リソースサーバー>/<スコープ>
OIDC_ROLES_CLAIM=cognito:groups
```

- BFF のログアウトは、Cognito の独自のログアウトのエンドポイントに合わせて URL の作り方を足す
- 移す前に確かめることは、[認証の文書](auth.md)の「IdP の差し替え」に書いた

### 秘密の値

- Secrets Manager に、DB のパスワード 2 つ・OIDC のクライアントの秘密・セッションの鍵を置く
- ECS のタスク定義の `secrets` で、起動のときに環境変数として渡す。
  イメージやリポジトリには入れない
- GitHub からのデプロイは OIDC で IAM ロールを借りる（[CI/CD](cicd.md)）

## 月額の見積もり

前提:

- 東京リージョン・オンデマンド・1 か月 730 時間・税抜き・1 ドル 150 円
- 通信は月 50 GB・500 万リクエスト、ログは検証 1 GB・本番 5 GB
- 利用者は 1 万 MAU まで

| 項目 | 検証 | 小さな本番 |
| --- | --- | --- |
| Fargate（ARM） | $18.0（0.25 vCPU × 2） | $72.0（0.5 vCPU × 4） |
| ALB | $23.6 | $23.6 |
| NAT Gateway | $49.5（1 台） | $99.1（2 台） |
| RDS for PostgreSQL | $21.0（t4g.micro） | $79.2（t4g.small Multi-AZ） |
| ElastiCache for Valkey | $7.4 | $7.4 |
| CloudFront・S3 | $0（無料枠） | $0（無料枠） |
| WAF | なし | $11.0 |
| Cognito | $0 | $0 |
| Secrets Manager・ログ・ECR | $2.6 | $5.8 |
| **合計** | **約 $122（約 1.8 万円）** | **約 $298（約 4.5 万円）** |

- Fargate のタスクは、ARM で 0.5 vCPU・1 GB なら 1 つ月 $18.0
- NAT Gateway は固定の IP（$0.005 / 時）を含む。
  通る量（$0.062 / GB）は 10 GB として入れた
- 入れていないもの: ドメインと Route 53・AZ をまたぐ通信・CloudWatch のメトリクスとアラーム・サポートの契約

### 下げ方

| 手 | 下がる額（月） | 引き換え |
| --- | --- | --- |
| NAT を 1 台にする | 約 $50 | その AZ が止まると外に出られない |
| 検証の環境を夜と休日に止める | 半分ほど | 朝の立ち上げの待ち |
| Compute Savings Plans・RDS の予約 | 2〜4 割 | 1 年か 3 年の約束 |
| CloudFront の定額プラン | 使い方しだい | プランごとに機能の差がある |

### 増えるところ

- 利用者が増えると、Cognito（Essentials）は 1 万 MAU を超えた分が $0.015 / MAU。
  5 万 MAU で月 $600 になり、ほかの全部より大きい
- 機能が足りるなら Lite（$0.0055 / MAU）にする手がある
- アクセスが増えたら、まずタスクの数を増やす（自動のスケール）。
  DB は t4g.medium（Multi-AZ で月 $153.0）などに上げる

## 移す順番

1. IaC（Terraform か CDK）で、VPC・ECR・ECS・RDS・ElastiCache・Secrets Manager・CloudFront・S3・WAF を作る
2. Cognito のユーザープールとアプリのクライアントを作り、BFF と API の環境変数を決める
3. GitHub Actions に OIDC の IAM ロールを用意し、イメージを ECR に載せる
4. マイグレーションのタスクを流し、API と BFF のサービスを立ち上げる
5. SPA を S3 に置き、CloudFront の道とヘッダーを確かめる
6. E2E をステージングの URL に向けて流す（`BASE_URL` を変え、ログインの画面の操作を Cognito に合わせる）

## 関連

- [AWS の単価（事実）](../facts/pricing-aws.md)
- [Azure に移すなら](azure.md)
- [ネットワークの設計](network.md)
- [CI/CD](cicd.md)
