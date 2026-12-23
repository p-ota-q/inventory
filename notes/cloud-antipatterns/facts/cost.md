# コストのアンチパターン

> - **結論**: 持ち主のいないリソースとタグの抜けが目立ち、単価だけでなく運用の手間や転送料まで比べる。
> - **読むとき**: クラウドの費用が増えたときや、買い方・タグの決まりを見直すとき。
> - **判断ガイド**: [クラウドと設計](../../../guides/cloud.md)

> **事実のまとめ**。
> クラウドの費用で起きやすいアンチパターンを、AWS と Microsoft の公式ドキュメントから並べる。
> 調べた日: 2026-12-16

## まとめ

- AWS は Well-Architected のコスト最適化の柱の各項目に「Common issues to watch for」を持ち、原因まで書いたものが多い
- 目立つのは、**持ち主のいないリソース**、タグの抜けと遅れ、月の請求書が来るまで見ないこと
- 買い方では、安定した負荷をずっとオンデマンドで払う、逆にピークに合わせて約定（コミット）して余らせる、が挙がる
- サービスは見かけの単価で選ばず、運用の手間・ライセンス・転送料まで含めて比べる
- Microsoft は、費用を削るために**信頼性・セキュリティ・観測を削りすぎる**ことを、トレードオフとして注意している
- マルチテナントでは、費用を測らないことも、精密に測りすぎることも、アンチパターンとしている

---

## 1. 予算と目標

### COST-1 固定の年間予算をそのまま当てはめる

- **内容**: 伸び縮みするクラウドの費用に、固定の年間の IT 予算を当てる。
  予測を過去の傾向だけで作る
- **起きる理由**: 資料には書いていない（考察: [原因 6](../design/causes-and-avoidance.md#原因-6-前の環境の考え方を持ち込む)）
- **まずい点**: 毎月予算と合わず、使いすぎは請求書が届いて初めて分かる。
  新製品や地域の拡大など、事業の計画した変化を予測が拾わない
- **避け方**: 初期費用と毎月の費用を見積もる費用のモデルを作り、予定外の分の余裕を持たせる
- **AWS**: COST01
- **Azure**: CO:02（費用のモデル）
- **出典**: [COST01](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost01.html)・[コスト最適化のチェックリスト](https://learn.microsoft.com/azure/well-architected/cost-optimization/checklist)

### COST-2 総額だけで成否を見る

- **内容**: 費用の総額だけを成否の物差しにし、売上や利用者あたりなどの単位あたりの費用を持たない。
  目標に数字・期限・持ち主が無い
- **起きる理由**: 資料には書いていない（考察: [原因 7](../design/causes-and-avoidance.md#原因-7-1-つの目的だけを追う)）
- **まずい点**: 健全な成長と無駄が同じに見え、本当の改善が見えない。
  最適化が「つもり」のまま評価できない
- **避け方**: 単位あたりの費用を持つ。
  Microsoft は、費用の物差しを、クラウドが生む価値の物差しと並べるよう書いている
- **出典**: [COST01](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost01.html)・[COST02](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost02.html)・[CAF: 戦略](https://learn.microsoft.com/azure/cloud-adoption-framework/strategy/)

## 2. 見える化

### COST-3 タグが無い・ばらばら・後から付ける

- **内容**: タグを付けない、アカウントごとに名前が違う、作った後で付ける。
  コスト配分のタグを有効にするのが遅い
- **起きる理由**: 有効にする前の費用には、さかのぼって付かない（資料）
- **まずい点**: 費用を組織の形で集計できない。
  有効にする前の費用は、ずっと持ち主が分からない
- **避け方**: タグの決まりを作り、作る時点で付ける。
  共有の基盤やタグを付けられない費用も、配分の対象に入れる
- **AWS**: COST02・COST02-BP01。
  タグポリシー（AWS Organizations）で強制する
- **Azure**: 共有のリソースにもタグを付け、Azure Policy でタグを強制する
- **出典**: [COST02](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost02.html)・[COST02-BP01](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost02-bp01.html)・[Cost Management のベストプラクティス](https://learn.microsoft.com/azure/cost-management-billing/costs/cost-mgt-best-practices)

### COST-4 月に 1 回、財務だけが見る

- **内容**: 費用を月の請求書が来たときだけ見る。
  費用のデータが財務にとどまり、決めている技術者に届かない
- **起きる理由**: 資料には書いていない（考察: [原因 2](../design/causes-and-avoidance.md#原因-2-持ち主がいない)）
- **まずい点**: 無駄が何週間も続く。
  決まった閾値のアラートだけだと、誰も想定しなかった問題を見逃す
- **避け方**: 日ごとの費用を集め、技術者も見る。
  予算とアラートを自動で作り、異常な動きを定期的に調べる
- **AWS**: COST02・COST02-BP03。
  AWS Budgets・Cost Anomaly Detection
- **Azure**: Cost Management の予算とアラート、Budgets API での自動化
- **出典**: [COST02](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost02.html)・[COST02-BP03](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost02-bp03.html)・[Cost Management のベストプラクティス](https://learn.microsoft.com/azure/cost-management-billing/costs/cost-mgt-best-practices)

アラートを低くしすぎたり広く送りすぎたりすると雑音になる、という注意も COST02 にある（[OPS-1](operations.md#ops-1-アラームが多すぎる) と同じ話）。

## 3. 作ったものの後片付け

### COST-5 持ち主のいないリソースを残す

- **内容**: プロジェクトが終わってもリソースが残る。
  本番だけを追い、開発・検証や自動で作った一時的なリソースを追わない
- **起きる理由**: 廃止の持ち主がいない。
  タグの多くは「いつ廃止するか」を持っていない（資料）
- **まずい点**: 誰も使わないリソースに課金が続く
- **避け方**: 環境・目的・持ち主・廃止の期限をタグで持ち、期限切れを自動で見つける。
  開発・サンドボックスのアカウントは自動で片付ける
- **AWS**: COST01・COST03-BP01・COST10。
  Cost Optimization Hub・Trusted Advisor
- **Azure**: 使っていないリソースを消すのが一番早い節約、と書いている。
  Azure Advisor で使用率の低い VM を見つける。
  CO:07 は、古い・要らない・使われない部品を定期的に消すよう書いている
- **出典**: [COST03-BP01](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost03-bp01.html)・[COST10](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost10.html)・[Cost Management のベストプラクティス](https://learn.microsoft.com/azure/cost-management-billing/costs/cost-mgt-best-practices)

### COST-6 開発・検証環境を夜も動かす

- **内容**: 開発・検証環境を、使わない時間も全部の容量で動かす
- **起きる理由**: 止める役目の人がいない（資料）
- **まずい点**: 使わない時間の分が、まるごと無駄になる
- **避け方**: 業務時間の外は止める（EC2・RDS・Redshift の一時停止など）
- **AWS**: COST01・COST08・COST07-BP01
- **Azure**: CO:08 は、本番以外は稼働時間を考えて費用を絞るよう書いている。
  Dev/Test 用のサブスクリプションの割引もある
- **出典**: [COST08](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost08.html)・[コスト最適化のチェックリスト](https://learn.microsoft.com/azure/well-architected/cost-optimization/checklist)

## 4. 大きさと買い方

### COST-7 勘で大きめに作る

- **内容**: リソースの種類・大きさ・数を、測った値でなく勘で決める
- **起きる理由**: 大きめに見積もる方が安全に感じる（資料）
- **まずい点**: 過剰な構成がずっと続き、適正化の推奨も実行されずに残る
- **避け方**: 測った値で選び、指標に合わせて自動で増減させる
- **AWS**: COST06・COST06-BP02。
  Compute Optimizer
- **Azure**: Azure Advisor の推奨で、使用率の低い VM を止めるか小さくする
- **出典**: [COST06](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost06.html)・[COST06-BP02](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost06-bp02.html)・[Cost Management のベストプラクティス](https://learn.microsoft.com/azure/cost-management-billing/costs/cost-mgt-best-practices)

### COST-8 ピークに合わせて常に確保する

- **内容**: ピークの需要に合わせた容量を、いつも動かしておく
- **起きる理由**: 資料には書いていない（考察: [原因 6](../design/causes-and-avoidance.md#原因-6-前の環境の考え方を持ち込む)）
- **まずい点**: ピーク以外の時間も、ピークの費用を払う
- **避け方**: 需要を調べ、バッファや流量の制限でならし、需要に合わせて自動で増減させる
- **AWS**: COST08
- **Azure**: 逆向きの注意もある。
  費用のために急に縮めすぎると、急な需要に耐えられず、増減を繰り返す（トレードオフのページ）
- **出典**: [COST08](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost08.html)・[コスト最適化のトレードオフ](https://learn.microsoft.com/azure/well-architected/cost-optimization/tradeoffs)

### COST-9 料金モデルを選ばない

- **内容**: 安定した負荷を、割引なしのオンデマンドで払い続ける。
  逆に、約定をピークや短命の負荷に合わせて買い、余らせる
- **起きる理由**: 中断に耐える処理が、スポットの候補として見つけられていない（資料）
- **まずい点**: 割引の対象になる分に高い単価を払う。
  需要が下がると、使わない約定の分を払う
- **避け方**: 使い方を調べ、常に動く下限に合わせて約定を買い、定期的に見直す。
  中断に耐える処理はスポットへ
- **AWS**: COST07・COST07-BP01。
  Savings Plans・リザーブドインスタンス・スポット
- **Azure**: 予約（Reservations）と Savings Plan。
  CO:05 は、料金モデルを定期的に見直すよう書いている
- **出典**: [COST07](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost07.html)・[COST07-BP01](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost07-bp01.html)・[Cost Management のベストプラクティス](https://learn.microsoft.com/azure/cost-management-billing/costs/cost-mgt-best-practices)

AWS は、On-Demand Capacity Reservations は割引でなく、容量を確保する仕組みだと書いている。

### COST-10 見かけの単価でサービスを選ぶ

- **内容**: 一番安い単価でサービスを選び、運用の手間・ライセンス・転送料を数えない。
  選んだ後、見直さない
- **起きる理由**: 比べるときにインフラの値段だけを数え、パッチ当てや運用の人の時間を入れない（資料）
- **まずい点**: 後から出る費用が、最初の節約を上回る。
  自分で運用するものが、マネージドより安く見えてしまう
- **避け方**: 運用の時間まで入れた総額で比べ、規模が伸びたときの費用も見る。
  新しいサービスや値下げを追う役目を決める
- **AWS**: COST05・COST01
- **出典**: [COST05](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost05.html)・[COST01](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost01.html)

### COST-11 データ転送を 1 行にまとめる

- **内容**: 通信の費用を 1 つの項目として追い、どの経路・部品が費用を生むか分けない
- **起きる理由**: 資料には書いていない（考察: [原因 2](../design/causes-and-avoidance.md#原因-2-持ち主がいない)）
- **まずい点**: 見直す材料が無く、手を打てない
- **避け方**: 経路と転送料を書き出し、設計のときに転送の費用を見積もる
- **AWS**: COST04
- **出典**: [COST04](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost04.html)

## 5. 見直し

### COST-12 見直しが急増のときだけ

- **内容**: 費用が急に増えたときか、年の予算の時期にだけ見直す。
  見直した結果を記録するだけで、バックログに入れない
- **起きる理由**: 資料には書いていない（考察: [原因 5](../design/causes-and-avoidance.md#原因-5-作ったきり確かめない)）
- **まずい点**: 無駄は使いすぎた後にしか見つからず、報告書だけが残って節約が実行されない
- **避け方**: 費用の大きさに合わせて見直す頻度を決める。
  資料は、全体の約 10% を超える負荷は四半期か半年ごとに深く見直すとしている
- **AWS**: COST09
- **Azure**: CO:03 は、予算と費用のモデルに照らして定期的に見直すよう書いている
- **出典**: [COST09](https://docs.aws.amazon.com/wellarchitected/latest/framework/cost09.html)・[コスト最適化のチェックリスト](https://learn.microsoft.com/azure/well-architected/cost-optimization/checklist)

### COST-13 費用のためにほかを削りすぎる

- **内容**: 費用を下げるために、冗長性・セキュリティの部品・ログと指標の量を削る
- **起きる理由**: 資料には書いていない（考察: [原因 7](../design/causes-and-avoidance.md#原因-7-1-つの目的だけを追う)）
- **まずい点**: 急な需要や同時の障害に弱くなる。
  ハードな支出の上限は、正当な需要に合わせた拡張も止める
- **避け方**: 障害の費用と信頼性の設計の費用を比べる。
  合意したリスクの水準を下回るような、セキュリティの削減はしない
- **Azure**: コスト最適化のトレードオフのページ（信頼性・セキュリティ・観測・縮めすぎ）
- **出典**: [コスト最適化のトレードオフ](https://learn.microsoft.com/azure/well-architected/cost-optimization/tradeoffs)

### COST-14 マルチテナントの費用を測らない・測りすぎる

- **内容**: 利用者（テナント）ごとの費用を測らない、推測で済ませる、精密すぎる・即時の仕組みを作る、監視の道具で課金の量を測る
- **起きる理由**: 資料には書いていない（考察: [原因 7](../design/causes-and-avoidance.md#原因-7-1-つの目的だけを追う)）
- **まずい点**: 測らないと、比べる基準が無く、利用者が増えたときの費用を予測できない。
  精密すぎると、仕組みが複雑で壊れやすい
- **避け方**: 実際のデータに基づく概算にし、量のデータを記録して後でまとめて集計する。
  アプリの監視（Application Insights など）は間引くので、課金の計測に向かない
- **Azure**: マルチテナントのコスト管理のページの「Antipatterns to avoid」
- **出典**: [マルチテナントのコスト管理と配分](https://learn.microsoft.com/azure/architecture/guide/multitenant/approaches/cost-management-allocation)
