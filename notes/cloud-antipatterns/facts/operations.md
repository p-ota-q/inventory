# 運用と監視のアンチパターン

> - **結論**: 行動が要るアラームだけを人に送り、復旧の手順は書くだけでなく訓練で試す。
> - **読むとき**: 監視・アラート・ログ・障害の訓練の避けたい形を、公式の出典つきで確かめるとき。
> - **判断ガイド**: [クラウドと設計](../../../guides/cloud.md)

> **事実のまとめ**。
> 監視・アラート・観測・障害の訓練・変更の管理のアンチパターンを、AWS と Microsoft の公式ドキュメントから並べる。
> 調べた日: 2026-12-16

## まとめ

- AWS は DevOps Guidance で、監視と計測のアンチパターンを 9 個挙げている
- Microsoft は WAF の監視の設計ガイドに、**監視のアンチパターンを 10 個**、表でまとめている
- 両方に共通して多いのは、**行動につながらないアラームの多さ**・監視の抜け・技術の指標だけを見ること・部品ごとにばらばらの監視
- ログは少なすぎても多すぎてもいけない。
  量と費用を設計のときに見積もり、秘密や個人情報を書かない
- 復旧の手順は書くだけでなく、ゲームデーや障害の注入で試す。
  振り返りで人を責めない
- Microsoft の CAF は、クラウドの障害の主な原因は変更だと書いている

---

## 1. アラートとダッシュボード

### OPS-1 アラームが多すぎる

- **内容**: 行動につながらないアラームが頻繁に鳴る。
  閾値が低すぎる・高すぎる、使い方が変わっても閾値を変えない、自動で直せるものを人に送る
- **起きる理由**: 資料には書いていない（考察: [原因 5](../design/causes-and-avoidance.md#原因-5-作ったきり確かめない)）
- **まずい点**: アラームが信用されなくなり、本物を見逃す。
  閾値が高すぎると、大事な通知が一度も鳴らない
- **避け方**: 行動が要るものだけを人に送り、ほかはダッシュボードへ。
  機械で直せるものは自動化に送り、閾値は定期的に見直す
- **AWS**: REL06-BP03（リスク High）・REL11-BP01。
  CloudWatch の複合アラームで関連する雑音を減らす
- **Azure**: Alert fatigue。
  重大度を分け、アラートごとに持ち主を決め、要らないアラートを定期的に消す
- **出典**: [REL06-BP03](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel06-bp03.html)・[DevOps Guidance: 継続的な監視](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-continuous-monitoring.html)・[監視の設計ガイド](https://learn.microsoft.com/azure/well-architected/design-guides/monitoring)

### OPS-2 監視の抜け

- **内容**: アラーム無しで動かす、指標を集める間隔が長い、お客様に見えない部品を見ない
- **起きる理由**: 資料には書いていない（考察: [原因 1](../design/causes-and-avoidance.md#原因-1-小さく始めた形のまま育つ)）
- **まずい点**: お客様に言われて初めて障害に気づく。
  検知が遅れ、復旧の目標時間（RTO）を超える
- **避け方**: 復旧の目標から集める間隔を決め、全部の層を見る。
  合成監視（カナリア）を入れ、監視は別のリージョンやアカウントにも置く
- **AWS**: REL11-BP01（リスク High）。
  DevOps Guidance は、鳴るはずのアラートや指標が無いこと（"no dogs barking"）を兆候に挙げている
- **出典**: [REL11-BP01](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel11-bp01.html)・[DevOps Guidance: 継続的な監視](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-continuous-monitoring.html)

### OPS-3 技術の指標と平均だけを見る

- **内容**: CPU・メモリ・遅延などの技術の指標だけを見て、業務の指標を取らない。
  平均のような表面的な値だけを見る
- **起きる理由**: 資料には書いていない（考察: [原因 3](../design/causes-and-avoidance.md#原因-3-既定値と手軽さに任せる)）
- **まずい点**: 深い問題を見落とし、停止につながる。
  お客様への影響とアラートの重さがずれる
- **避け方**: 業務の KPI を技術の SLI と並べて取る。
  遅延はトリム平均などを使い、要求の大きさなどで分けて見る
- **AWS**: DevOps Guidance の Overlooking derived metrics・REL11-BP01
- **Azure**: Ignoring business context
- **出典**: [DevOps Guidance: 継続的な監視](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-continuous-monitoring.html)・[監視の設計ガイド](https://learn.microsoft.com/azure/well-architected/design-guides/monitoring)

### OPS-4 ダッシュボードを作って使わない

- **内容**: ダッシュボードを作ったきり、それを見て何かをしない。
  詰め込みすぎて、KPI や健全性のモデルに合っていない
- **起きる理由**: 資料には書いていない（考察: [原因 5](../design/causes-and-avoidance.md#原因-5-作ったきり確かめない)）
- **まずい点**: 見た目だけで、判断に使われない
- **避け方**: 誰が見るか（経営・運用・開発）を決め、健全性（可用性・遅延・エラー・飽和）に合わせ、飾りの指標を消す
- **AWS**: SEC04 の「Common issues」
- **Azure**: Poorly designed dashboards
- **出典**: [SEC04](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec04.html)・[監視の設計ガイド](https://learn.microsoft.com/azure/well-architected/design-guides/monitoring)

## 2. ログとテレメトリー

### OPS-5 ログが少なすぎる・多すぎる

- **内容**: 調べるのに要る情報が無い。
  逆に、詳しすぎて雑音になり、取り込みの費用が増え、検索が遅い
- **起きる理由**: 資料には書いていない（考察: [原因 3](../design/causes-and-avoidance.md#原因-3-既定値と手軽さに任せる)）
- **まずい点**: 障害のときに使えない。
  費用だけがかさむ
- **避け方**: 設計のときにログの決まりを作り、構造化して、相関 ID などの文脈を入れる。
  量の多い部品は間引き、役に立つかと費用を定期的に見直す
- **AWS**: DevOps Guidance の Excessive data collection（詳しいデータは保存期間を短くする）
- **Azure**: Logging too little, or too much・Ignoring monitoring costs。
  Unconfigured or mismanaged telemetry・Poor data governance も挙がっている
- **出典**: [DevOps Guidance: 計測の戦略](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-strategic-instrumentation.html)・[監視の設計ガイド](https://learn.microsoft.com/azure/well-architected/design-guides/monitoring)

Microsoft のデータのガバナンスの項目は、ログを規制のあるデータとして扱うよう書いている。
種類ごとに保存期間を決め、秘密や個人情報を書かない。
セキュリティのログの守り方は [SEC-14](security-iam.md#sec-14-ログを取らない守らない) にある。

### OPS-6 部品ごとにばらばらに見る

- **内容**: 部品を 1 つずつ別々に監視する。
  チームごとにログの形や名前が違い、相関 ID がサービスをまたいで渡らない
- **起きる理由**: 資料には書いていない（考察: [原因 1](../design/causes-and-avoidance.md#原因-1-小さく始めた形のまま育つ)）
- **まずい点**: 部品どうしのつながりが見えず、原因の特定が遅れる。
  誤ったアラートも出る
- **避け方**: 名前の付け方と共通の形を決め、共有のライブラリを配る。
  ログ・指標・トレースに共通の ID を持たせ、中央の基盤でまとめて見る
- **AWS**: DevOps Guidance の Monitoring in isolation・Lack of standardization
- **Azure**: Missing correlation across services・Inconsistent and fragmented telemetry
- **出典**: [DevOps Guidance: 計測の戦略](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-strategic-instrumentation.html)・[監視の設計ガイド](https://learn.microsoft.com/azure/well-architected/design-guides/monitoring)

### OPS-7 起きてから見る

- **内容**: 障害が起きてから監視を足す。
  今の失敗だけを見て、長い期間の傾向を見ない
- **起きる理由**: 資料には書いていない（考察: [原因 5](../design/causes-and-avoidance.md#原因-5-作ったきり確かめない)）
- **まずい点**: 停止の時間と費用が増える。
  容量や費用の伸びを前もって読めない
- **避け方**: 週や月の傾向を見るダッシュボードを作り、エラー率・遅延・容量の伸びから先を読む
- **AWS**: DevOps Guidance の Reactive monitoring
- **Azure**: No trend analysis or forecasting
- **出典**: [DevOps Guidance: 計測の戦略](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-strategic-instrumentation.html)・[監視の設計ガイド](https://learn.microsoft.com/azure/well-architected/design-guides/monitoring)

### OPS-8 SLO を片方だけで決める

- **内容**: SLO を業務の側だけで決め、技術の側が加わらない。
  チームごとに SLA・SLO・KPI の定義と形がそろっていない
- **起きる理由**: 資料には書いていない（考察: [原因 7](../design/causes-and-avoidance.md#原因-7-1-つの目的だけを追う)）
- **まずい点**: 達成できない目標になり、SLA の違反や KPI の未達が続く
- **避け方**: 業務と技術の両方で決め、定義と形の決まりを作る
- **AWS**: DevOps Guidance の Misaligned SLOs・Lack of standardization
- **出典**: [DevOps Guidance: 計測の戦略](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-strategic-instrumentation.html)

Microsoft の WAF の観測のページも、監視の失敗の多くは道具の限界でなく設計の選び方から来る、と書いている（[WAF: 監視の設計](https://learn.microsoft.com/azure/well-architected/operational-excellence/observability)）。

## 3. 訓練と文化

### OPS-9 復旧の手順を試さない

- **内容**: 復旧の手順を書くだけで、訓練しない。
  障害を入れて全体の動きを確かめない、本番に近い条件や負荷で試さない
- **起きる理由**: 資料には書いていない（考察: [原因 5](../design/causes-and-avoidance.md#原因-5-作ったきり確かめない)）
- **まずい点**: 本番の障害で、手順が動くか分からない。
  連携や判断が崩れ、隠れた弱点も見つからない
- **避け方**: 定常の状態と仮説を決め、止める条件を付けて障害を入れる。
  まず本番以外で試し、成功した実験はパイプラインで繰り返す。
  ゲームデーには業務の判断をする人も入れる
- **AWS**: REL12-BP04・REL12-BP05（どちらもリスク Medium）。
  Fault Injection Service・Resilience Hub
- **出典**: [REL12-BP04](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel12-bp04.html)・[REL12-BP05](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel12-bp05.html)

バックアップの復元と DR の訓練は [DATA-5](data.md#data-5-復元を試さない)・[DATA-7](data.md#data-7-フェイルオーバーを試さない) にある。

### OPS-10 人を責める

- **内容**: 誤りや失敗の責任を、個人に負わせる
- **起きる理由**: 資料には書いていない（考察: [原因 7](../design/causes-and-avoidance.md#原因-7-1-つの目的だけを追う)）
- **まずい点**: 問題が隠され、小さく報告され、みんなで原因を調べられなくなる
- **避け方**: 失敗を学ぶ機会とする共有の責任の文化を作り、振り返りで根本の原因と再発の防ぎ方を話す
- **AWS**: DevOps Guidance の Blame culture・REL12-BP05（責めない振り返り）
- **出典**: [DevOps Guidance: 継続的な監視](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-continuous-monitoring.html)・[REL12-BP05](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel12-bp05.html)

### OPS-11 変更を管理しない

- **内容**: 変更の手順を決めず、場当たりで変える
- **起きる理由**: 資料には書いていない（考察: [原因 4](../design/causes-and-avoidance.md#原因-4-手作業のまま回してしまう)）
- **まずい点**: CAF は、クラウドの障害の主な原因は変更だと書いている
- **避け方**: 変更の手順を標準化する。
  リソースの乱立と技術的負債には、定期的な運用のレビューで手を打つ
- **Azure**: CAF の「クラウドの運用の準備」
- **出典**: [CAF: クラウドの運用の準備](https://learn.microsoft.com/azure/cloud-adoption-framework/management/ready-cloud-operations)

変更の手順を人の承認の会議（CAB）に頼るのも、AWS はアンチパターンとしている（[CICD-11](iac-cicd.md#cicd-11-決まりを人の目で守らせる)）。
