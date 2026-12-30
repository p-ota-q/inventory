# データのアンチパターン

> - **結論**: 1 つのストアで足りるうちは 1 つでよく、バックアップは取るだけでなく復元を試す。
> - **読むとき**: DB の分け方・バックアップ・災害対策の避けたい形を確かめるとき。
> - **判断ガイド**: [クラウドと設計](../../../guides/cloud.md)

> **事実のまとめ**。
> データの置き方・データベースの分け方・バックアップ・災害対策（DR）・データのガバナンスのアンチパターンを、AWS と Microsoft の公式ドキュメントから並べる。
> 調べた日: 2026-12-16

## まとめ

- 置き方では、**性質の違うデータを 1 つのストアに入れる**ことと、**サービスどうしで DB を共有する**ことが挙がる
- ただし Microsoft は、**早すぎる分割**も避けるよう書いている。
  1 つで目標を満たせるうちは 1 つでよい
- バックアップは、取るだけでなく**復元を試す**。
  復元の時間を測らず、復元したデータを読んで確かめないのはアンチパターン
- バックアップは本番と同じ権限で触れないようにし、暗号化する。
  ハードウェアの故障だけを想定すると、ランサムウェアや誤った削除から戻せない
- RTO・RPO は業務への影響から決める。
  「ゼロ」はたいてい達成できず、いつも高くつく
- DR を本番で試すかは、AWS と Microsoft で書き方が違う（[考察](../design/causes-and-avoidance.md#3-資料どうしの違い)）

保存時の暗号化は [SEC-13](security-iam.md#sec-13-既定で暗号化しない1-つの鍵で全部)、公開の設定は [SEC-12](security-iam.md#sec-12-ストレージを公開のままにする) にある。

---

## 1. データの置き方

### DATA-1 1 つのストアに何でも入れる

- **内容**: 業務のデータ・ログ・文書・キャッシュなど性質の違うデータを、1 つのデータストアに入れる
- **起きる理由**: 設計を単純にするため、または開発チームの今のスキルに合わせるため（資料）
- **まずい点**: ストアの取り合いで応答が遅れ、接続が失敗する。
  データの種類によっては、そのストアが合わない
- **避け方**: 使い方と読み書きの仕方でデータを分け、それぞれに合うストアを選ぶ。
  ログは別のストアに書く
- **Azure**: Monolithic Persistence（性能のアンチパターンの 1 つ）。
  文書は Cosmos DB、キャッシュは Azure Managed Redis
- **出典**: [Monolithic Persistence](https://learn.microsoft.com/azure/architecture/antipatterns/monolithic-persistence/)

同じ Microsoft のデータモデルのページは、逆向きの注意も書いている。

- 1 つのストアで全部の読み書きの形を効率よく満たせることは、まれ
- 一方で**早すぎる分割は避ける**。
  性能・規模・ガバナンスの目標を満たすうちは、1 つのサービスでよい
- 監視やバックアップの準備が無いまま、ストアの種類を増やすのはアンチパターン
- 検索のインデックスを、正本のデータストアにするのもアンチパターン

出典: [データモデルを理解する](https://learn.microsoft.com/azure/architecture/data-guide/technology-choices/understand-data-store-models)

### DATA-2 サービスどうしで DB を共有する

- **内容**: 複数のサービス（マイクロサービス）が、同じスキーマや同じテーブルを読み書きする
- **起きる理由**: 共有のスキーマに頼ると、意図しないまま結合が生まれる（Microsoft）
- **まずい点**: スキーマを変えるたびに、そのデータに頼る全部のサービスと調整が要り、別々にデプロイできない。
  長いトランザクションがほかのサービスのテーブルをロックする
- **避け方**: サービスごとに自分のストアを持ち、ほかのサービスは API かイベントで使う。
  同じ DB サーバーを共有すること自体は問題ない
- **AWS**: REL04-BP02 は部品どうしの DB の共有をアンチパターンに挙げる。
  Prescriptive Guidance は、共有するしかないときは、複数のサービスが書く 1 つのテーブル（ホットテーブル）を避け、変更を後方互換にするよう書いている
- **Azure**: 2 つのサービスは 1 つのデータストアを共有しない
- **出典**: [REL04-BP02](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel04-bp02.html)・[共有データベース](https://docs.aws.amazon.com/prescriptive-guidance/latest/modernization-data-persistence/shared-database.html)・[マイクロサービスのデータ](https://learn.microsoft.com/azure/architecture/microservices/design/data-considerations)

AWS の Prescriptive Guidance は、共有データベースをアンチパターンとは呼ばず、トレードオフのある形（shared-database-per-service）として説明している。

## 2. バックアップ

### DATA-3 何を守るか決めずに一部だけ取る

- **内容**: 重要度で守るものを決めずに、一部のデータだけバックアップする。
  RPO を決めていない、またはバックアップの頻度が RPO に届かない
- **起きる理由**: 資料には書いていない（考察: [原因 1](../design/causes-and-avoidance.md#原因-1-小さく始めた形のまま育つ)）
- **まずい点**: 大事なデータが守られないまま失われる
- **避け方**: データごとに重要度で分け、RPO・RTO を割り当て、頻度を決める
- **AWS**: REL09-BP01（リスク High）。
  機能の例は AWS Backup。
  元から安く速く作り直せるデータは、作り直す手順と時間が RTO に収まるなら、バックアップしなくてよい
- **出典**: [REL09-BP01](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel09-bp01.html)

### DATA-4 バックアップを本番と同じに守る

- **内容**: バックアップと復元の自動化に、本番のデータと同じアクセスを与える。
  暗号化しない、鍵のポリシーを管理せず誰でも復号できる
- **起きる理由**: 資料には書いていない（考察: [原因 3](../design/causes-and-avoidance.md#原因-3-既定値と手軽さに任せる)）
- **まずい点**: 1 つの ID が破られると、データと唯一の控えが同時に危険になる。
  ハードウェアの故障だけを想定すると、ランサムウェアや誤った削除から戻せない
- **避け方**: バックアップへのアクセスを本番と分け、復元と削除の権限は必要な役割だけにする。
  暗号化し、書き換えられない控えを持つ
- **AWS**: REL09-BP02（リスク High）・SEC08 の「Common issues」。
  リージョン間でコピーするなら、コピー先のリージョンにも鍵が要る
- **出典**: [REL09-BP02](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel09-bp02.html)・[SEC08](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec08.html)

### DATA-5 復元を試さない

- **内容**: バックアップがあると思い込んで確かめない。
  復元の時間を測らない、復元したデータを読んで使えるか確かめない、本番の障害のときにだけ復元する
- **起きる理由**: 資料には書いていない（考察: [原因 5](../design/causes-and-avoidance.md#原因-5-作ったきり確かめない)）
- **まずい点**: 障害のときに初めて、バックアップが欠けている・壊れている・遅いと分かる
- **避け方**: 隔離した環境で定期的に復元し、件数やチェックサムで中身を確かめ、かかった時間を RTO と比べる。
  手順は自動にして、決まった間隔で動かす
- **AWS**: REL09-BP04（リスク Medium）。
  AWS Backup の復元テスト
- **出典**: [REL09-BP04](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel09-bp04.html)

## 3. 災害対策（DR）

### DATA-6 RTO・RPO を決めない・ゼロにする

- **内容**: 復旧の目標を決めない、業務と関係のない値にする。
  構成では達成できない「止まらない」「失わない」を目標にする
- **起きる理由**: 資料には書いていない（考察: [原因 7](../design/causes-and-avoidance.md#原因-7-1-つの目的だけを追う)）
- **まずい点**: 復旧への投資が足りないか、多すぎる。
  依存する先の復旧の力と合わないと、自分も復旧できない
- **避け方**: 業務への影響（お金・評判・運用・規制）から、重要度の段ごとに決めて合意する。
  依存する先の RTO・RPO と矛盾しないか確かめる
- **AWS**: REL13-BP01（リスク High）。
  ゼロの停止やゼロのデータ損失は、たいてい達成できず、いつも高くつく
- **出典**: [REL13-BP01](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel13-bp01.html)

### DATA-7 フェイルオーバーを試さない

- **内容**: 本番でフェイルオーバーを試さず、確かめていない前提に頼る。
  待機側が本番の負荷に耐えると思い込む、本番の変更が待機側に入らずずれる
- **起きる理由**: 資料には書いていない（考察: [原因 5](../design/causes-and-avoidance.md#原因-5-作ったきり確かめない)）
- **まずい点**: ずれや容量の不足は、フェイルオーバーするまで見えない。
  復旧の経路が増えると、どれも信用できるほど試されなくなる
- **避け方**: 復旧の形を少なく絞り、定期的に試し、結果を手順書に戻す。
  待機側の構成を本番とそろえ、ずれを見つける
- **AWS**: REL13-BP03（リスク High）・REL13。
  本番の条件で定期的に試し、複雑な経路や大事な経路は本番で試す、と書いている
- **Azure**: 本番でいきなり DR の訓練をすると、予期しない重い障害を招きうる。
  先に本番以外で確かめる。
  フェイルバックはフェイルオーバーとは別の手順として持つ
- **出典**: [REL13-BP03](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel13-bp03.html)・[REL13](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel13.html)・[WAF: 災害対策](https://learn.microsoft.com/azure/well-architected/reliability/disaster-recovery)

Microsoft の災害対策のページは、ほかにも次を注意している。

- 1 つの道具で全部を守れることは無い。
  サービスごとにバックアップの方法を選ぶ
- DR の手順書・スクリプト・資格情報は、可用性の高い安全な場所に置き、リージョンをまたいで複製する
- 自動化にも危険がある。
  要る所に承認の関門を置き、訓練で各段階を確かめる

## 4. データの取り込みと管理

### DATA-8 データのガバナンスが無い

- **内容**: データの品質の検査、細かいアクセス制御、来歴の追跡が無い。
  データの処理を ETL の道具に頼りすぎる
- **起きる理由**: 資料には書いていない（考察: [原因 2](../design/causes-and-avoidance.md#原因-2-持ち主がいない)）
- **まずい点**: データが不正確になり、判断を誤り、規制の面でも危険になる。
  ETL に頼りすぎると、データの元の変化に追いつけない
- **避け方**: データのガバナンスの方針を決めて守らせる。
  使えるなら、ETL の要らないネイティブの連携を使う
- **AWS**: DevOps Guidance の Lack of data governance・Over-reliance on ETL tools
- **出典**: [DevOps Guidance: データの取り込みと処理](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-data-ingestion-and-processing.html)
