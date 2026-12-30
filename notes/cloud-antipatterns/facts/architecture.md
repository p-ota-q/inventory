# 設計・信頼性・性能のアンチパターン

> - **結論**: 目立つのは密結合・リトライの嵐・タイムアウトの未設定・1 つの AZ だけの本番。
> - **読むとき**: 設計・信頼性・性能の避けたい形を、公式の出典つきで確かめるとき。
> - **判断ガイド**: [クラウドと設計](../../../guides/cloud.md)

> **事実のまとめ**。
> 設計（アーキテクチャ）・信頼性・性能のアンチパターンを、AWS と Microsoft の公式ドキュメントから並べる。
> 調べた日: 2026-12-16

## まとめ

- AWS は Well-Architected の各ベストプラクティスに「Common anti-patterns」の節を持ち、リスクの高さ（High・Medium）も書いている
- Azure は Architecture Center に**性能のアンチパターンを 10 個**まとめ、それぞれに原因・見つけ方・直し方を書いている
- 信頼性で目立つのは、密結合・**リトライの嵐**・タイムアウトの未設定・1 つの AZ だけで動かすこと
- サーバーレス（Lambda）では、1 つの関数に全部を入れる、関数から関数を同期で呼ぶ、再帰の暴走が挙がる
- Azure の 10 個は、DB への詰め込み・細かい I/O の繰り返し・取りすぎ・キャッシュなし・同期 I/O など、コードと設計の癖が中心
- 起きる理由を書いているのは Azure の性能のページと Lambda のページで、AWS の Well-Architected はほとんど書いていない

各項目の見方は [README](../README.md#各項目の見方) にある。
起きる理由が資料に無いものは、[考察](../design/causes-and-avoidance.md)の原因の番号を付けた。

---

## 1. 結合と呼び出し

### ARC-1 密結合

- **内容**: モノリスにする、層をまたいで直接呼ぶ、部品どうしで DB を共有する、下流の遅れ（バックプレッシャー）を無視する
- **起きる理由**: 資料には書いていない（考察: [原因 1](../design/causes-and-avoidance.md#原因-1-小さく始めた形のまま育つ)）
- **まずい点**: 1 か所の障害が全体に広がる
- **避け方**: 版のあるインターフェースか、キュー・ストリーム・ワークフローを間に置く。
  DB は共有せず、下流が遅れたら受け付けを絞る
- **AWS**: REL04-BP02（リスク High）。
  EventBridge・SQS・SNS・Step Functions
- **出典**: [REL04-BP02](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel04-bp02.html)

DB の共有は [DATA-2](data.md#data-2-サービスどうしで-db-を共有する) で詳しく扱う。

### ARC-2 リトライの嵐

- **内容**: 失敗した呼び出しを、間を空けずに、回数の上限なく、何層でも繰り返す
- **起きる理由**: 資料には書いていない（考察: [原因 3](../design/causes-and-avoidance.md#原因-3-既定値と手軽さに任せる)）
- **まずい点**: 回復しかけた相手を押しつぶし、小さな障害が大きな障害になる。
  冪等でない処理は二重に動く
- **避け方**: 指数バックオフとジッター、回数か時間の上限を付け、リトライする層を 1 つに決める。
  権限・設定・入力の誤りはリトライしない
- **AWS**: REL05-BP03（リスク High）。
  SDK の既定のリトライ設定を確かめ、テストする
- **Azure**: Retry Storm。
  サーキットブレーカーを使い、`Retry-After` を守る。
  400 番台のエラーはリトライしても無駄
- **出典**: [REL05-BP03](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel05-bp03.html)・[Retry Storm](https://learn.microsoft.com/azure/architecture/antipatterns/retry-storm/)

### ARC-3 タイムアウトを決めない

- **内容**: 接続と要求のタイムアウトを設定しない、または既定値を知らずに任せる
- **起きる理由**: 既定値を知らない、正常なときにかかる時間を測っていない（資料）
- **まずい点**: 遅い呼び出しが資源を握り続ける。
  短すぎると、偽の失敗とリトライで負荷が増える
- **避け方**: 測った正常時の時間から、接続と要求の両方に決める。
  サーキットブレーカーと上限のあるリトライを組み合わせる
- **AWS**: REL05-BP05（リスク High）。
  API Gateway（REST API）の統合のタイムアウトは、既定で 50 ミリ秒〜29 秒。
  リージョンとプライベートの API は申請で 29 秒より長くできるが、アカウントのスロットリングの上限が下がることがある（2026-12-23 に確認）
- **出典**: [REL05-BP05](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel05-bp05.html)・[API Gateway の REST API のクォータ](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-execution-service-limits-table.html)

## 2. 置き場所と容量

### ARC-4 クォータに余裕がない

- **内容**: クォータ（上限）を今の使用量に合わせ、フェイルオーバーで増える分の余裕を残さない
- **起きる理由**: 使えなくなった資源も、消すまでクォータに数えられることを忘れる（資料）
- **まずい点**: 復旧のときに新しい資源を作れず、復旧が失敗する
- **避け方**: 障害時に重なる分を見込む。
  資料は、ピークの約 15% 上から始めることを勧めている
- **AWS**: REL01-BP06（リスク Medium）。
  Service Quotas・Quota Monitor for AWS
- **出典**: [REL01-BP06](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel01-bp06.html)

### ARC-5 1 つの AZ だけ・要らないマルチリージョン

- **内容**: 本番を 1 つのアベイラビリティーゾーン（AZ）で動かす。
  逆に、複数 AZ で足りるのにマルチリージョンにする
- **起きる理由**: 資料には書いていない（考察: [原因 7](../design/causes-and-avoidance.md#原因-7-1-つの目的だけを追う)）
- **まずい点**: 1 か所の障害で止まる。
  要らないマルチリージョンは、費用と複雑さだけが増える
- **避け方**: まず同じリージョンの複数 AZ にし、マルチリージョンは要件があるときだけ。
  リージョン間に同期の依存を作らず、配置は IaC でそろえる
- **AWS**: REL10-BP01（リスク High）。
  Route 53 のヘルスチェック・DynamoDB のグローバルテーブル
- **出典**: [REL10-BP01](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel10-bp01.html)

## 3. サーバーレス（Lambda）

### ARC-6 Lambda のモノリス

- **内容**: 全部のイベントと経路の処理を、1 つの関数に入れる
- **起きる理由**: サーバーからの移行で、コードをそのまま持ち込む（lift and shift）ことが多い（資料）
- **まずい点**: パッケージが大きく、権限を絞りにくく、更新のリスクが高い。
  保守・再利用・テストもしにくい
- **避け方**: 関数を 1 つの仕事に分ける。
  Web なら API Gateway のルートを単位にする
- **出典**: [Lambda: イベント駆動の設計](https://docs.aws.amazon.com/lambda/latest/dg/concepts-event-driven-architectures.html)

### ARC-7 関数から関数を同期で呼ぶ

- **内容**: Lambda 関数が、別の Lambda 関数を直接、同期で呼ぶ
- **起きる理由**: サーバーでの同期の関数呼び出しの考え方を、そのまま持ち込む（資料）
- **まずい点**: 待っている間も課金され、エラー処理が複雑になる。
  全体が一番遅い関数に縛られ、同時実行数も増える
- **避け方**: 間に SQS を置くか、流れを Step Functions に任せる。
  資料は、durable functions は例外としている
- **出典**: [Lambda: イベント駆動の設計](https://docs.aws.amazon.com/lambda/latest/dg/concepts-event-driven-architectures.html)

### ARC-8 1 つの関数の中で順に待つ

- **内容**: S3 に書いてから DynamoDB に書くような、前の結果に続く処理を、1 つの関数の中で順に待つ
- **起きる理由**: 資料には書いていない（考察: [原因 6](../design/causes-and-avoidance.md#原因-6-前の環境の考え方を持ち込む)）
- **まずい点**: 待ち時間が足し算になり、実行の費用も増える
- **避け方**: 関数を 2 つに分け、1 つ目は S3 に書いたら返し、S3 のイベントで 2 つ目を動かす
- **出典**: [Lambda: イベント駆動の設計](https://docs.aws.amazon.com/lambda/latest/dg/concepts-event-driven-architectures.html)

### ARC-9 再帰の暴走

- **内容**: 関数の出力先が、その関数を起動するもの（同じ S3 バケットなど）になっていて、無限に呼び合う
- **起きる理由**: 資料には書いていない（考察: [原因 3](../design/causes-and-avoidance.md#原因-3-既定値と手軽さに任せる)）
- **まずい点**: 同時実行数を使い切り、課金が膨らむ
- **避け方**: 起動元と出力先を分ける。
  再帰の検出（既定で有効）を切らず、請求のアラームと Cost Anomaly Detection で見張る
- **AWS**: 同じ要求の連鎖で約 16 回呼ばれると、Lambda が次の呼び出しを止める。
  止めた数は `RecursiveInvocationsDropped` で見える
- **出典**: [Lambda: イベント駆動の設計](https://docs.aws.amazon.com/lambda/latest/dg/concepts-event-driven-architectures.html)・[再帰ループの検出](https://docs.aws.amazon.com/lambda/latest/dg/invocation-recursion.html)

## 4. 性能（Azure の 10 個）

Azure Architecture Center は、性能のアンチパターンを 10 個まとめている。
ベストプラクティスの索引は、これを**設計レビューとコードレビューのチェックリスト**に使うよう書いている。
10 個のうち Retry Storm は [ARC-2](#arc-2-リトライの嵐) に、Monolithic Persistence はデータの話なので [DATA-1](data.md#data-1-1-つのストアに何でも入れる) に置いた。

出典: [Performance antipatterns](https://learn.microsoft.com/azure/architecture/antipatterns/)・[ベストプラクティスの索引](https://learn.microsoft.com/azure/architecture/best-practices/index-best-practices)

### ARC-10 Busy Database

- **内容**: 業務の処理や画面向けの整形を、ストアドプロシージャ・トリガー・SQL で DB にさせる
- **起きる理由**: DB を保存先でなくサービスとして扱う、取りすぎ（ARC-13）の対策で計算を DB に移す（資料）
- **まずい点**: DB は共有の資源で、横に増やしにくいので詰まる。
  従量課金なら費用も増える
- **避け方**: 処理を増やしやすいアプリの層へ移す。
  ただし集計など DB が得意な処理と、移すと転送が増える処理は残す
- **出典**: [Busy Database](https://learn.microsoft.com/azure/architecture/antipatterns/busy-database/)

### ARC-11 Busy Front End

- **内容**: 重い処理をフロントエンドの裏のスレッドに逃がし、通常の要求と同じ資源を取り合う
- **起きる理由**: 業務の処理を表示の層と同じ 1 つの層にまとめた、モノリスの作り（資料）
- **まずい点**: 応答が遅れ、タイムアウトや 500・503 が出る
- **避け方**: キューで負荷をならし（Queue-Based Load Leveling）、重い処理はバックエンドで動かす。
  資料は、フロントエンドを増やして解決しないよう書いている
- **出典**: [Busy Front End](https://learn.microsoft.com/azure/architecture/antipatterns/busy-front-end/)

### ARC-12 Chatty I/O

- **内容**: 小さな I/O（DB への 1 件ずつの問い合わせ、細かい HTTP 呼び出し、小さな書き込み）を大量に繰り返す
- **起きる理由**: 1 件ずつ問い合わせる（O/RM の N+1）、1 つの操作を HTTP の連続で行う（資料）
- **まずい点**: 遅延が増え、処理量が落ちる
- **避け方**: まとめて 1 回で取る・書く。
  REST はプロパティごとでなく、リソースの単位で取る
- **出典**: [Chatty I/O](https://learn.microsoft.com/azure/architecture/antipatterns/chatty-io/)

### ARC-13 Extraneous Fetching

- **内容**: 業務に要る量より多くのデータを取ってくる
- **起きる理由**: Chatty I/O を避けようとして、要るかもしれないデータを全部取る（資料）
- **まずい点**: 遅延が増え、DB の取り合いも起きる
- **避け方**: 要る列だけを取り、集計は DB でする。
  一覧はページに分ける
- **出典**: [Extraneous Fetching](https://learn.microsoft.com/azure/architecture/antipatterns/extraneous-fetching/)

### ARC-14 Improper Instantiation

- **内容**: 使い回す前提のオブジェクト（HTTP や DB のクライアント）を、要求ごとに作って捨てる
- **起きる理由**: 「必要なときだけ取って、すぐ手放すべき」という誤解（資料）
- **まずい点**: ソケットが尽き、メモリと GC が増え、遅くなる
- **避け方**: 1 つを作って使い回す（シングルトンやプール）。
  .NET なら `IHttpClientFactory` を使う
- **出典**: [Improper Instantiation](https://learn.microsoft.com/azure/architecture/antipatterns/improper-instantiation/)

### ARC-15 No Caching

- **内容**: 同じデータを毎回、元の保存先へ取りに行く
- **起きる理由**: キャッシュなしの方が単純、鮮度が心配、オンプレミスからの移行で検討しなかった（資料）
- **まずい点**: 応答が遅れ、保存先の取り合いが増える。
  外のサービスのクォータを超えて絞られることもある
- **避け方**: 読むときにキャッシュを見て、無ければ取って入れる（cache-aside）。
  キャッシュが使えないときはサーキットブレーカーで元を守る
- **出典**: [No Caching](https://learn.microsoft.com/azure/architecture/antipatterns/no-caching/)

### ARC-16 Noisy Neighbor

- **内容**: マルチテナントの共有の資源を、ある利用者が使いすぎ、ほかの利用者が遅くなる
- **起きる理由**: 資源を共有する以上、完全には避けられない。
  ほとんどの利用者は、わざと起こしていない（資料）
- **まずい点**: 遅くなる、時々ランダムに失敗するように見える
- **避け方**: 使う側は、絞られたときのリトライ・予約した容量・分離の強いプランへの移行。
  提供する側は、利用者ごとの監視・流量の制限・利用者の配置換え
- **出典**: [Noisy Neighbor](https://learn.microsoft.com/azure/architecture/antipatterns/noisy-neighbor/noisy-neighbor)

### ARC-17 Synchronous I/O

- **内容**: I/O が終わるまで、呼び出したスレッドを止めて待つ
- **起きる理由**: 同期の方が直感的、同期のメソッドしかないライブラリを使う（資料）
- **まずい点**: スレッドが足りなくなり、止まったように見える。
  タイムアウトや 503 が出る
- **避け方**: 非同期のメソッドに置き換える。
  短く取り合いのない I/O は同期のままでもよい、と資料は書いている
- **出典**: [Synchronous I/O](https://learn.microsoft.com/azure/architecture/antipatterns/synchronous-io/)
