# AWS の単価（東京リージョン）

> - **結論**: 常に動く固定費は ALB・NAT Gateway・RDS の Multi-AZ が大きい（2026-12-23 の東京の単価）。
> - **読むとき**: コンテナの Web アプリの AWS の月額を、単価から見積もるとき。
> - **判断ガイド**: [クラウドと設計](../../../../guides/cloud.md)

> **事実のまとめ**。
> この構成を AWS に移すときに使うサービスの、東京リージョン（ap-northeast-1）のオンデマンドの単価。
> 調べた日: 2026-12-19（主な単価は 2026-12-23 に確かめ直し、変わっていなかった）

## まとめ

- 単価は AWS の公式の Price List API（一括のファイル）から取った。
  2026-12-23 に見た版の公開日は、多くが 2026-12-10〜18（Cognito は 11-19、WAF は 12-03）
- 値はすべて米ドルで、税を含まない。
  1 か月は 730 時間として月額を書いた
- コンテナ（Fargate）は Graviton（ARM）が x86 より 2 割ほど安い
- 常に動く固定費は、ALB・NAT Gateway・RDS の Multi-AZ が大きい
- Cognito は 1 か月のアクティブユーザー（MAU）1 万人までは無料
- CloudFront には、使った分の料金のほかに定額のプラン（月 $0・$15・$200・$1,000 から）もある

## 調べ方

- [Price List API の一括のファイル](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/using-the-aws-price-list-bulk-api.html)を、
  サービスごとに東京リージョンの分だけ落とした
- `terms.OnDemand` の `pricePerUnit.USD` を読んだ。
  リザーブドや Savings Plans の割引は入れていない
- 各サービスの料金のページ（下の「出典」）でも、同じ単価の考え方を確かめられる

## コンテナ（ECS Fargate）

| 項目 | 単価 |
| --- | --- |
| vCPU（x86） | $0.05056 / vCPU・時 |
| メモリ（x86） | $0.00553 / GB・時 |
| vCPU（ARM） | $0.04045 / vCPU・時 |
| メモリ（ARM） | $0.00442 / GB・時 |

- ARM で 0.5 vCPU・1 GB のタスクを 1 か月動かすと、約 $18.0
- ARM で 0.25 vCPU・0.5 GB なら、約 $9.0

## 入口とネットワーク

| 項目 | 単価 |
| --- | --- |
| ALB | $0.0243 / 時 |
| ALB の LCU | $0.008 / LCU・時 |
| NAT Gateway | $0.062 / 時 |
| NAT Gateway の処理量 | $0.062 / GB |
| パブリック IPv4 | $0.005 / 時（使っていても） |
| インターフェイス型の VPC エンドポイント | $0.014 / 時（AZ ごと） |
| VPC エンドポイントの処理量 | $0.01 / GB |

- ALB を 1 か月置くと、LCU を 1 として約 $23.6
- NAT Gateway は 1 台で、固定 IP（$0.005 / 時）と合わせて月 $48.9（処理量を除く）
- [CloudFront の VPC オリジン](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-vpc-origins.html)
  （プライベートなサブネットの ALB を CloudFront の宛先にする仕組み）は、追加の料金が無い

## CloudFront（日本のエッジ）

| 項目 | 単価 |
| --- | --- |
| インターネットへの転送（最初の 10 TB） | $0.114 / GB |
| HTTPS のリクエスト | $0.012 / 1 万回 |

- [料金のページ](https://aws.amazon.com/cloudfront/pricing/)によると、使った分の料金には無料枠がある。
  毎月 1 TB の転送と 1,000 万回のリクエスト
- [定額のプラン](https://docs.aws.amazon.com/PricingPlanManager/latest/UserGuide/plans.html)は、
  Free（$0）・Pro（$15）・Business（$200）・Premium（$1,000 から。使う量の段階で上がる）で、配信（ディストリビューション）ごとの月額
- 定額のプランは超過の料金が無く、プランごとに使える機能が違う

## データベース（RDS for PostgreSQL）

| 項目 | 単価 |
| --- | --- |
| db.t4g.micro（1 AZ） | $0.025 / 時 |
| db.t4g.small（1 AZ） | $0.050 / 時 |
| db.t4g.small（Multi-AZ） | $0.101 / 時 |
| db.t4g.medium（Multi-AZ） | $0.202 / 時 |
| db.m7g.large（Multi-AZ） | $0.468 / 時 |
| gp3 ストレージ（1 AZ） | $0.138 / GB・月 |
| gp3 ストレージ（Multi-AZ） | $0.276 / GB・月 |
| Aurora Serverless v2 | $0.15 / ACU・時 |

- Multi-AZ は、インスタンスもストレージも 1 AZ のちょうど 2 倍
- db.t4g.small の Multi-AZ に 20 GB を付けると、約 $79.2

## セッションの置き場（Valkey）

| 項目 | 単価 |
| --- | --- |
| Serverless のデータ | $0.101 / GB・時 |
| Serverless の処理（ECPU） | $0.0027 / 100 万 ECPU |
| ノード cache.t3.micro | $0.0208 / 時 |
| ノード cache.t4g.small | $0.0392 / 時 |

- [料金のページ](https://aws.amazon.com/elasticache/pricing/)によると、Serverless の Valkey は 1 キャッシュあたり最低 100 MB で数える。
  東京の単価だと、最低でも月 $7.4 ほど
- Valkey は、ほかのエンジン（Redis OSS・Memcached）より安い単価が付いている

## 認証（Cognito のユーザープール）

| 項目 | 単価 |
| --- | --- |
| 無料枠（Essentials） | 1 万 MAU まで $0 |
| Essentials | $0.015 / MAU |
| Lite（9 万 MAU まで） | $0.0055 / MAU |
| Plus | $0.02 / MAU |

- MAU は、その月にサインインなどをしたユーザーの数
- 5 万 MAU を Essentials で使うと、無料の 1 万を除いて月 $600

## そのほか

| 項目 | 単価 |
| --- | --- |
| Secrets Manager | $0.40 / シークレット・月 |
| CloudWatch Logs の取り込み | $0.76 / GB |
| CloudWatch Logs の保存 | $0.033 / GB・月 |
| WAF の Web ACL | $5.00 / 月 |
| WAF のルール | $1.00 / ルール・月 |
| WAF のリクエスト | $0.60 / 100 万回 |
| S3 Standard（最初の 50 TB） | $0.025 / GB・月 |
| ECR の保存 | $0.10 / GB・月 |

## 出典

- 単価の元: [Price List API の一覧](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/index.json)から、
  各サービスの `ap-northeast-1/index.json`（CloudFront は全体の `index.json`）
- 料金のページ:
  [Fargate](https://aws.amazon.com/fargate/pricing/)・
  [ELB](https://aws.amazon.com/elasticloadbalancing/pricing/)・
  [VPC](https://aws.amazon.com/vpc/pricing/)・
  [CloudFront](https://aws.amazon.com/cloudfront/pricing/)・
  [RDS for PostgreSQL](https://aws.amazon.com/rds/postgresql/pricing/)・
  [ElastiCache](https://aws.amazon.com/elasticache/pricing/)
- 料金のページ（続き）:
  [Cognito](https://aws.amazon.com/cognito/pricing/)・
  [Secrets Manager](https://aws.amazon.com/secrets-manager/pricing/)・
  [CloudWatch](https://aws.amazon.com/cloudwatch/pricing/)・
  [WAF](https://aws.amazon.com/waf/pricing/)・
  [S3](https://aws.amazon.com/s3/pricing/)・
  [ECR](https://aws.amazon.com/ecr/pricing/)
