# 参考文献

> - **結論**: 公式と第三者に分けた、クラウドのアンチパターンの出典の一覧。
> - **読むとき**: このフォルダーの文書の根拠をたどるとき。
> - **判断ガイド**: [クラウドと設計](../../guides/cloud.md)

このフォルダーの文書で使った資料の一覧。
発行元と資料の種類を付けた。

- 調べた日: 2026-12-16
- 調べ方: Web 検索で探し、ページそのものを開いて確かめた。
  数字・リスクの高さ・引いた文は、ページの本文で確かめた
- 種類の見方
  - **公式**: 製品を出している会社のドキュメント
  - **第三者**: 製品を出していない会社や個人の記事
- AWS の Well-Architected のページには、番号とリスクの高さ（High・Medium）がある。
  2026 年の時点で、URL は `rel05-bp03.html` の形で、古い形（`rel_...html`）は開けない

---

## 1. 全体

使ったところ: [README](README.md)・[design/causes-and-avoidance.md](design/causes-and-avoidance.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [DevOps Guidance](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/devops-guidance.html) | AWS | 公式 |
| [Performance antipatterns](https://learn.microsoft.com/azure/architecture/antipatterns/) | Microsoft | 公式 |
| [ベストプラクティスの索引](https://learn.microsoft.com/azure/architecture/best-practices/index-best-practices) | Microsoft | 公式 |

## 2. 設計・信頼性・性能

使ったところ: [facts/architecture.md](facts/architecture.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [REL01-BP06 クォータの余裕](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel01-bp06.html) | AWS | 公式 |
| [REL04-BP02 疎結合](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel04-bp02.html) | AWS | 公式 |
| [REL05-BP03 リトライの制御](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel05-bp03.html) | AWS | 公式 |
| [REL05-BP05 タイムアウト](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel05-bp05.html) | AWS | 公式 |
| [REL10-BP01 複数の場所](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel10-bp01.html) | AWS | 公式 |
| [Lambda: イベント駆動の設計](https://docs.aws.amazon.com/lambda/latest/dg/concepts-event-driven-architectures.html) | AWS | 公式 |
| [Lambda: 再帰ループの検出](https://docs.aws.amazon.com/lambda/latest/dg/invocation-recursion.html) | AWS | 公式 |
| [Busy Database](https://learn.microsoft.com/azure/architecture/antipatterns/busy-database/) | Microsoft | 公式 |
| [Busy Front End](https://learn.microsoft.com/azure/architecture/antipatterns/busy-front-end/) | Microsoft | 公式 |
| [Chatty I/O](https://learn.microsoft.com/azure/architecture/antipatterns/chatty-io/) | Microsoft | 公式 |
| [Extraneous Fetching](https://learn.microsoft.com/azure/architecture/antipatterns/extraneous-fetching/) | Microsoft | 公式 |
| [Improper Instantiation](https://learn.microsoft.com/azure/architecture/antipatterns/improper-instantiation/) | Microsoft | 公式 |
| [No Caching](https://learn.microsoft.com/azure/architecture/antipatterns/no-caching/) | Microsoft | 公式 |
| [Noisy Neighbor](https://learn.microsoft.com/azure/architecture/antipatterns/noisy-neighbor/noisy-neighbor) | Microsoft | 公式 |
| [Retry Storm](https://learn.microsoft.com/azure/architecture/antipatterns/retry-storm/) | Microsoft | 公式 |
| [Synchronous I/O](https://learn.microsoft.com/azure/architecture/antipatterns/synchronous-io/) | Microsoft | 公式 |

Lambda の「関数から関数を呼ぶ」「再帰の暴走」の個別のページは、本文を取れなかった。
同じ内容が「イベント駆動の設計」のページの節にあるので、そちらを使った。

## 3. コスト

使ったところ: [facts/cost.md](facts/cost.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [COST01 クラウドの財務管理](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost01.html) | AWS | 公式 |
| [COST02 費用と使用量の監視](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost02.html) | AWS | 公式 |
| [COST02-BP01 タグ](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost02-bp01.html) | AWS | 公式 |
| [COST02-BP03 費用の先回りの監視](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost02-bp03.html) | AWS | 公式 |
| [COST03-BP01 生涯にわたる追跡](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost03-bp01.html) | AWS | 公式 |
| [COST04 データ転送](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost04.html) | AWS | 公式 |
| [COST05 サービスの選び方](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost05.html) | AWS | 公式 |
| [COST06 種類・大きさ・数](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost06.html) | AWS | 公式 |
| [COST06-BP02 データで選ぶ](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost06-bp02.html) | AWS | 公式 |
| [COST07 料金モデル](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost07.html) | AWS | 公式 |
| [COST07-BP01 料金モデルの分析](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost07-bp01.html) | AWS | 公式 |
| [COST08 需要と供給](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost08.html) | AWS | 公式 |
| [COST09 継続的な最適化](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost09.html) | AWS | 公式 |
| [COST10 運用の自動化](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost10.html) | AWS | 公式 |
| [コスト最適化のチェックリスト](https://learn.microsoft.com/azure/well-architected/cost-optimization/checklist) | Microsoft | 公式 |
| [コスト最適化のトレードオフ](https://learn.microsoft.com/azure/well-architected/cost-optimization/tradeoffs) | Microsoft | 公式 |
| [Cost Management のベストプラクティス](https://learn.microsoft.com/azure/cost-management-billing/costs/cost-mgt-best-practices) | Microsoft | 公式 |
| [マルチテナントのコスト管理と配分](https://learn.microsoft.com/azure/architecture/guide/multitenant/approaches/cost-management-allocation) | Microsoft | 公式 |
| [CAF: 戦略](https://learn.microsoft.com/azure/cloud-adoption-framework/strategy/) | Microsoft | 公式 |

AWS の COST01〜10 の各ページは、アンチパターンを「Common issues to watch for」の名前で載せている。

## 4. セキュリティと IAM

使ったところ: [facts/security-iam.md](facts/security-iam.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [責任共有モデル](https://aws.amazon.com/compliance/shared-responsibility-model/) | AWS | 公式 |
| [SEC01-BP01 アカウントで分ける](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec01-bp01.html) | AWS | 公式 |
| [SEC02-BP02 一時的な資格情報](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec02-bp02.html) | AWS | 公式 |
| [SEC02-BP03 秘密の保管](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec02-bp03.html) | AWS | 公式 |
| [SEC02-BP05 資格情報の監査と交換](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec02-bp05.html) | AWS | 公式 |
| [SEC03-BP01 最小権限](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec03-bp01.html) | AWS | 公式 |
| [SEC04-BP01 ログ](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec04-bp01.html) | AWS | 公式 |
| [SEC05 ネットワークの保護](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec05.html) | AWS | 公式 |
| [SEC08-BP02 保存時の暗号化](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec08-bp02.html) | AWS | 公式 |
| [ルートユーザーのベストプラクティス](https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html) | AWS | 公式 |
| [IAM のベストプラクティス](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html) | AWS | 公式 |
| [S3 のブロックパブリックアクセス](https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html) | AWS | 公式 |
| [Shared responsibility in the cloud](https://learn.microsoft.com/azure/security/fundamentals/shared-responsibility) | Microsoft | 公式 |
| [WAF: ID とアクセス管理](https://learn.microsoft.com/azure/well-architected/security/identity-access) | Microsoft | 公式 |
| [WAF: アプリケーションの秘密](https://learn.microsoft.com/azure/well-architected/security/application-secrets) | Microsoft | 公式 |
| [WAF: セグメント化](https://learn.microsoft.com/azure/well-architected/security/segmentation) | Microsoft | 公式 |
| [WAF: ネットワーク](https://learn.microsoft.com/azure/well-architected/security/networking) | Microsoft | 公式 |
| [Azure RBAC のベストプラクティス](https://learn.microsoft.com/azure/role-based-access-control/best-practices) | Microsoft | 公式 |
| [PIM とは](https://learn.microsoft.com/entra/id-governance/privileged-identity-management/pim-configure) | Microsoft | 公式 |
| [マネージド ID のベストプラクティス](https://learn.microsoft.com/entra/identity/managed-identities-azure-resources/managed-identity-best-practice-recommendations) | Microsoft | 公式 |
| [Blob の匿名アクセスを防ぐ](https://learn.microsoft.com/azure/storage/blobs/anonymous-read-access-prevent) | Microsoft | 公式 |

## 5. 運用と監視

使ったところ: [facts/operations.md](facts/operations.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [DevOps Guidance: 継続的な監視](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-continuous-monitoring.html) | AWS | 公式 |
| [DevOps Guidance: 計測の戦略](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-strategic-instrumentation.html) | AWS | 公式 |
| [REL06-BP03 通知とアラーム](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel06-bp03.html) | AWS | 公式 |
| [REL11-BP01 全部の部品の監視](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel11-bp01.html) | AWS | 公式 |
| [REL12-BP04 カオスエンジニアリング](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel12-bp04.html) | AWS | 公式 |
| [REL12-BP05 ゲームデー](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel12-bp05.html) | AWS | 公式 |
| [SEC04 検知](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec04.html) | AWS | 公式 |
| [監視の設計ガイド](https://learn.microsoft.com/azure/well-architected/design-guides/monitoring) | Microsoft | 公式 |
| [WAF: 監視の設計](https://learn.microsoft.com/azure/well-architected/operational-excellence/observability) | Microsoft | 公式 |
| [CAF: クラウドの運用の準備](https://learn.microsoft.com/azure/cloud-adoption-framework/management/ready-cloud-operations) | Microsoft | 公式 |

監視の設計ガイドの「Monitoring antipatterns and how to avoid them」の表に、10 個のアンチパターンがある。

## 6. IaC と CI/CD

使ったところ: [facts/iac-cicd.md](facts/iac-cicd.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [DevOps Guidance: Everything as code](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-everything-as-code.html) | AWS | 公式 |
| [DevOps Guidance: 継続的デリバリー](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-continuous-delivery.html) | AWS | 公式 |
| [DevOps Guidance: 高度なデプロイ](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-advanced-deployment-strategies.html) | AWS | 公式 |
| [DevOps Guidance: 部品の管理](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-software-component-management.html) | AWS | 公式 |
| [DevOps Guidance: 準拠とガードレール](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-automated-compliance-and-guardrails.html) | AWS | 公式 |
| [SEC01 安全な運用](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec01.html) | AWS | 公式 |
| [WAF: IaC](https://learn.microsoft.com/azure/well-architected/operational-excellence/infrastructure-as-code-design) | Microsoft | 公式 |
| [WAF: 安全なデプロイ](https://learn.microsoft.com/azure/well-architected/operational-excellence/safe-deployments) | Microsoft | 公式 |
| [マルチテナントのデプロイと構成](https://learn.microsoft.com/azure/architecture/guide/multitenant/approaches/deployment-configuration) | Microsoft | 公式 |

COST10 とコスト最適化のチェックリストは、3 節のものを使った。

## 7. データ

使ったところ: [facts/data.md](facts/data.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [REL09-BP01 バックアップの対象](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel09-bp01.html) | AWS | 公式 |
| [REL09-BP02 バックアップの保護](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel09-bp02.html) | AWS | 公式 |
| [REL09-BP04 復元の試し](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel09-bp04.html) | AWS | 公式 |
| [REL13 災害対策](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel13.html) | AWS | 公式 |
| [REL13-BP01 復旧の目標](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel13-bp01.html) | AWS | 公式 |
| [REL13-BP03 DR の試し](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel13-bp03.html) | AWS | 公式 |
| [SEC08 保存データの保護](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec08.html) | AWS | 公式 |
| [共有データベース](https://docs.aws.amazon.com/prescriptive-guidance/latest/modernization-data-persistence/shared-database.html) | AWS | 公式 |
| [DevOps Guidance: データの取り込みと処理](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-data-ingestion-and-processing.html) | AWS | 公式 |
| [Monolithic Persistence](https://learn.microsoft.com/azure/architecture/antipatterns/monolithic-persistence/) | Microsoft | 公式 |
| [データモデルを理解する](https://learn.microsoft.com/azure/architecture/data-guide/technology-choices/understand-data-store-models) | Microsoft | 公式 |
| [マイクロサービスのデータ](https://learn.microsoft.com/azure/architecture/microservices/design/data-considerations) | Microsoft | 公式 |
| [WAF: 災害対策](https://learn.microsoft.com/azure/well-architected/reliability/disaster-recovery) | Microsoft | 公式 |

## 8. マルチクラウドとロックイン

使ったところ: [facts/multicloud-lockin.md](facts/multicloud-lockin.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [CAF: 戦略](https://learn.microsoft.com/azure/cloud-adoption-framework/strategy/) | Microsoft | 公式 |
| [Don't get locked up into avoiding lock-in](https://martinfowler.com/articles/oss-lockin.html) | Gregor Hohpe（2019） | 第三者 |
| [Generic cloud usage](https://www.thoughtworks.com/radar/techniques/generic-cloud-usage) | Thoughtworks（2018） | 第三者 |

Thoughtworks の項目は Hold（使わない方がよい）の評価で、今の版の Technology Radar には載っていない。

## 9. 開けなかった・使わなかった資料

- **Microsoft の CAF のアンチパターン**: plan・ready・migrate・govern・manage・organize の各ページは、開くと別のページ（導入の計画やランディングゾーンなど）の本文が返ってきた。
  一覧のページは 404。
  本文で確かめられないので、出典に使っていない
- **Microsoft の WAF の backup-and-restore のページ**: 404。
  災害対策のページを使った
- **AWS の古い形の URL**: `sec_permissions_least_privileges.html` などは 404。
  同じ番号の新しい形のページを使った
- **Google Cloud のハイブリッドとマルチクラウドのパターン**: 最初は [導入の部分](https://docs.cloud.google.com/architecture/hybrid-multicloud-patterns)しか読めなかった。
  2026-12-23 に[選ぶ理由のページ](https://docs.cloud.google.com/architecture/hybrid-multicloud-patterns/drivers)を読み、[マルチクラウドとロックイン](facts/multicloud-lockin.md)に足した
- **AWS の公式のロックインの資料**: 見つけられなかった
