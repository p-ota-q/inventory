# IaC と CI/CD のアンチパターン

> - **結論**: いちばん多いのは手作業で、IaC もコードとして扱い、ビルドは 1 回だけにして小さく段階的に出す。
> - **読むとき**: IaC・デプロイ・ガードレールの避けたい形を、公式の出典つきで確かめるとき。
> - **判断ガイド**: [クラウドと設計](../../../guides/cloud.md)

> **事実のまとめ**。
> インフラのコード化（IaC）・デプロイ・版の管理・ガードレールのアンチパターンを、AWS と Microsoft の公式ドキュメントから並べる。
> 調べた日: 2026-12-16

## まとめ

- AWS は Well-Architected の DevOps Guidance に、能力ごとの**アンチパターンのページ**を持つ（ここでは 5 ページを使った）
- 一番多いのは**手作業**: インフラの手での変更、手でのデプロイ、手での準拠の確認と修正
- IaC もアプリのコードと同じに扱う。
  版を管理し、レビューとテストを通し、ドリフト（実物とコードのずれ）を放っておかない
- ビルドは 1 回だけにし、同じ成果物を環境に順に出す。
  成果物は書き換えられないようにする
- 出し方は、小さく・頻繁に・段階的に。
  Microsoft は「本番へのリスクの低いデプロイは無い」と書いている
- 決まりは人の目でなく自動で守らせる。
  ただし予防だけに頼らず、見つける・直す仕組みと組み合わせる

---

## 1. IaC

### CICD-1 手でインフラを変える・ドリフトを放っておく

- **内容**: インフラや環境を手で変える。
  設定の変更を追わず、実物が望む状態からずれていく
- **起きる理由**: 資料には書いていない（考察: [原因 4](../design/causes-and-avoidance.md#原因-4-手作業のまま回してしまう)）
- **まずい点**: 時間がかかり誤りやすく、環境ごとの違いで問題の切り分けが難しい。
  不安定になり、セキュリティの穴にもなる
- **避け方**: 環境への手での変更を、仕組みで防ぐ。
  継続的な構成管理と自動のガバナンスで、安全な状態を保つ
- **AWS**: DevOps Guidance の Manual modifications to infrastructure・Ignoring configuration drift
- **Azure**: IaC から外したリソースを手で消し忘れると孤立する。
  孤立したリソースを探して消す方法を決める（デプロイスタックの `actionOnUnmanage` など）
- **出典**: [DevOps Guidance: Everything as code](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-everything-as-code.html)・[WAF: IaC](https://learn.microsoft.com/azure/well-architected/operational-excellence/infrastructure-as-code-design)

災害対策の待機側が本番とずれることは [DATA-7](data.md#data-7-フェイルオーバーを試さない) にある。

### CICD-2 IaC をアプリのコードと違う扱いにする

- **内容**: IaC を版の管理に入れない、レビューとテストを飛ばす、巨大な 1 つのファイルにする
- **起きる理由**: 資料には書いていない（考察: [原因 4](../design/causes-and-avoidance.md#原因-4-手作業のまま回してしまう)）
- **まずい点**: 変更を追えず、データの不整合や消失、不安定さにつながる
- **避け方**: アプリのコードと同じ品質保証を当てる。
  システムの形に合わせてモジュールに分け、版の管理に置く
- **AWS**: DevOps Guidance の Bypassing code review and testing・Inefficient IaC development practices。
  Monolithic network architectures も挙がっている
- **Azure**: デプロイのコードで道具や API の `latest` を指定しない。
  既定の設定しか使わないなら、モジュールを作らない
- **出典**: [DevOps Guidance: Everything as code](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-everything-as-code.html)・[WAF: IaC](https://learn.microsoft.com/azure/well-architected/operational-excellence/infrastructure-as-code-design)

### CICD-3 環境や利用者ごとに別のコードを持つ

- **内容**: 本番と検証で別の IaC のファイルを使う。
  利用者（テナント）ごとに、コード・インフラの定義・デプロイの手順を分岐させる
- **起きる理由**: 資料には書いていない（考察: [原因 1](../design/causes-and-avoidance.md#原因-1-小さく始めた形のまま育つ)）
- **まずい点**: 共通の土台から離れ、別々に保守が要る
- **避け方**: 全部の環境で 1 つのファイルを使い、環境ごとに値で変える。
  専用の環境も、共通のコードとテンプレートから作る
- **Azure**: WAF の IaC・マルチテナントのデプロイの「Antipatterns to avoid」（Tenant-specific forks）
- **出典**: [WAF: IaC](https://learn.microsoft.com/azure/well-architected/operational-excellence/infrastructure-as-code-design)・[マルチテナントのデプロイと構成](https://learn.microsoft.com/azure/architecture/guide/multitenant/approaches/deployment-configuration)

## 2. ビルドとデプロイ

### CICD-4 手でデプロイする

- **内容**: デプロイやテストを手で行う
- **起きる理由**: 資料には書いていない（考察: [原因 4](../design/causes-and-avoidance.md#原因-4-手作業のまま回してしまう)）
- **まずい点**: 毎回同じにならず、人の誤りが増え、遅い。
  Microsoft は、構成の不整合と安全でない設計の危険があると書いている
- **避け方**: パイプラインで自動でデプロイする。
  インフラの変更は、設定の変更も含めてコードだけで行う
- **AWS**: DevOps Guidance の Manual deployments
- **Azure**: WAF の IaC・マルチテナントのデプロイ（Manual deployment and testing）
- **出典**: [DevOps Guidance: 継続的デリバリー](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-continuous-delivery.html)・[WAF: IaC](https://learn.microsoft.com/azure/well-architected/operational-excellence/infrastructure-as-code-design)・[マルチテナントのデプロイと構成](https://learn.microsoft.com/azure/architecture/guide/multitenant/approaches/deployment-configuration)

### CICD-5 環境ごとにビルドし直す・成果物を書き換える

- **内容**: デプロイのたびにビルドし直す（build once, deploy many にしない）。
  置き場所の成果物を上書きや変更ができる
- **起きる理由**: 資料には書いていない（考察: [原因 3](../design/causes-and-avoidance.md#原因-3-既定値と手軽さに任せる)）
- **まずい点**: 検証で出なかった失敗が本番で起きる。
  書き換えられる成果物は、サプライチェーンを乗っ取る道になる
- **避け方**: 成果物は 1 回だけビルドし、信頼できる置き場所から直接デプロイする。
  置き場所はアクセス制御で上書きを防ぐ
- **AWS**: DevOps Guidance の Building more than once・Mutable artifacts
- **出典**: [DevOps Guidance: 継続的デリバリー](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-continuous-delivery.html)・[DevOps Guidance: 部品の管理](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-software-component-management.html)

### CICD-6 大きくまとめて一度に出す

- **内容**: 多くの変更を 1 回の大きなリリースにする。
  全体を 1 つの単位として同時に出す、新しい機能を全員に一度に出す
- **起きる理由**: 資料には書いていない（考察: [原因 1](../design/causes-and-avoidance.md#原因-1-小さく始めた形のまま育つ)）
- **まずい点**: 危険と待ち時間が増え、失敗すると影響が全体に及ぶ
- **避け方**: 小さく出す。
  段階的なデプロイ（wave・one-box・rolling）、カナリア、フィーチャーフラグ、ダークローンチで、実際の影響を見ながら広げる
- **AWS**: DevOps Guidance の Large batch deployments・Monolithic deployment model・Abrupt feature release。
  AppConfig
- **Azure**: 小さく頻繁なデプロイの方が、まれな大きなデプロイより望ましい。
  本番へのリスクの低いデプロイは無い
- **出典**: [DevOps Guidance: 継続的デリバリー](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-continuous-delivery.html)・[DevOps Guidance: 高度なデプロイ](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-advanced-deployment-strategies.html)・[WAF: 安全なデプロイ](https://learn.microsoft.com/azure/well-architected/operational-excellence/safe-deployments)

### CICD-7 本番にいきなり出す・戻し方を考えない

- **内容**: 本番の前の環境で試さずに、本番へ直接出す。
  自動で戻す仕組みを持たず、データの互換性を考えない
- **起きる理由**: 資料には書いていない（考察: [原因 5](../design/causes-and-avoidance.md#原因-5-作ったきり確かめない)）
- **まずい点**: 思わぬエラーや性能の問題で止まり、戻すのにも時間がかかる
- **避け方**: 本番に近い環境で先に試す。
  自動で戻す仕組みを用意し、データの置き場所とスキーマは後方互換を保つ
- **AWS**: DevOps Guidance の Deploying directly to production・Ignoring rollbacks and data compatibility
- **Azure**: 段階的に広げ、健全性を確かめ、すぐ止めて戻せるようにする。
  App Service のステージングスロット
- **出典**: [DevOps Guidance: 高度なデプロイ](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-advanced-deployment-strategies.html)・[WAF: 安全なデプロイ](https://learn.microsoft.com/azure/well-architected/operational-excellence/safe-deployments)

### CICD-8 確かめずにリソースを消す

- **内容**: 要らなそうに見えるリソースを、確かめずに消す
- **起きる理由**: 資料には書いていない（考察: [原因 2](../design/causes-and-avoidance.md#原因-2-持ち主がいない)）
- **まずい点**: 隠れた依存があると障害になる。
  消したものは戻しにくい
- **避け方**: 消すことは元に戻せないものとして扱う。
  使われていないことを確かめ、残すものは保存し、先に無効にして様子を見てから消す
- **Azure**: WAF の安全なデプロイ
- **出典**: [WAF: 安全なデプロイ](https://learn.microsoft.com/azure/well-architected/operational-excellence/safe-deployments)

## 3. コードと部品の管理

### CICD-9 長く生きるブランチと submodule

- **内容**: コードや IaC の版を管理しない。
  GitFlow のように長く生きるブランチを多く持つ、共通のコードを git submodule で共有する
- **起きる理由**: 資料には書いていない（考察: [原因 6](../design/causes-and-avoidance.md#原因-6-前の環境の考え方を持ち込む)）
- **まずい点**: リリースが遅れ、統合が長引き、マージの衝突が複雑になる。
  submodule は、古いコミットや消えたコミットを指しやすい
- **避け方**: トランクベース開発や GitHub flow のように、短いブランチを頻繁にマージする。
  共通のコードは、モノレポかパッケージで共有する
- **AWS**: DevOps Guidance の Avoiding version control・Traditional branching strategies・Using git submodules
- **出典**: [DevOps Guidance: 部品の管理](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-software-component-management.html)

### CICD-10 依存を管理しない

- **内容**: 直接の依存も、依存の依存（推移的な依存）も追わない
- **起きる理由**: 資料には書いていない（考察: [原因 2](../design/causes-and-avoidance.md#原因-2-持ち主がいない)）
- **まずい点**: 隠れた脆弱性、版の衝突、使えなくなった機能が残る
- **避け方**: 両方の依存を追い、脆弱性を検査し、承認した取得元だけを使う
- **AWS**: DevOps Guidance の Ignoring dependencies management
- **出典**: [DevOps Guidance: 部品の管理](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-software-component-management.html)

検査の道具の選び方は [構成まで含めたセキュリティ検査](../../security-scanning/README.md) にある。

### CICD-11 決まりを人の目で守らせる

- **内容**: 準拠の確認を手作業や特定の段階だけで行い、直すのも手で行う。
  リリースの承認を、変更の諮問委員会（CAB）の会議に頼る
- **起きる理由**: 資料には書いていない（考察: [原因 4](../design/causes-and-avoidance.md#原因-4-手作業のまま回してしまう)）
- **まずい点**: 変化の速い環境で統制を保てず、見つかるのが遅い。
  承認の日程合わせと議論に、数日から数週間かかる
- **避け方**: 自動の道具で決まりを守らせ、開発中・デプロイ中・デプロイ後に続けて確かめ、見つけたものを自動で直す。
  予防だけに頼らず、見つける・対応する統制と組み合わせる
- **AWS**: DevOps Guidance の 5 つ（Manual policy enforcement など）。
  SEC01 も、標準の統制を手で当てるとずれていく、と書いている
- **Azure**: CO:04 は、ガードレールは手作業より基盤の自動化を優先するよう書いている
- **出典**: [DevOps Guidance: 自動の準拠とガードレール](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-automated-compliance-and-guardrails.html)・[SEC01](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec01.html)・[コスト最適化のチェックリスト](https://learn.microsoft.com/azure/well-architected/cost-optimization/checklist)

### CICD-12 自動化が属人になる

- **内容**: 自動化のスクリプトが 1 人の手元にあり、文書・テスト・版の管理が無い。
  文書を後回しにする
- **起きる理由**: 資料には書いていない（考察: [原因 2](../design/causes-and-avoidance.md#原因-2-持ち主がいない)）
- **まずい点**: 環境が変わると黙って壊れ、レビュー・戻し・監査ができない。
  その人が辞めると消え、隠れた運用の負債になる
- **避け方**: 自動化もコードとして版を管理し、テストする。
  文書はシステムの変化に合わせて更新し続ける
- **AWS**: COST10・DevOps Guidance の Outdated or incomplete documentation
- **出典**: [COST10](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost10.html)・[DevOps Guidance: Everything as code](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-everything-as-code.html)
