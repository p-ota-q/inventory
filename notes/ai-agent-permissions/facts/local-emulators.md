# ローカルのエミュレーター

> - **結論**: 保存・キュー・DB の動作確認はローカルで足りることが多い。
>   権限・ネットワーク・性能は、本物でしか確かめられない。
> - **読むとき**: クラウドを触らせずに、AI に動作確認まで任せたいとき。
> - **判断ガイド**: [セキュリティ対策](../../../guides/security.md)

> **事実**。
> 公式のドキュメントで確かめた。
> 調べた日: 2026-12-23

## まとめ

- クラウドの資格情報なしで、作成・書き込み・削除まで試せる
- どれも開発とテスト用で、本物との違いがある
- **認証を確かめないものがある**。
  外から届く場所に出さない

## 1. Azure

| エミュレーター | 使えるもの | 使えないもの |
|---|---|---|
| Azurite | Blob・Queue・Table | Files・Data Lake Gen2 |
| Cosmos DB（vNext） | NoSQL の API の一部 | 認証の確認 |
| Service Bus | キューとトピック | Entra ID・仮想ネットワーク |
| Event Hubs | 送受信・Kafka の一部 | 本番での利用 |
| Functions Core Tools | 関数のローカルの実行 | つなぐ先は別に用意 |

- Azurite の Table はプレビュー
- Cosmos DB の vNext は、鍵を確かめずに通す。
  権限のテストは本物の環境でするよう書かれている
- Service Bus のエミュレーターは、再起動するとデータが残らない
- SQL Server は、コンテナのイメージで動かせる

出典: [Azurite](https://learn.microsoft.com/en-us/azure/storage/common/storage-use-azurite)・[Cosmos DB](https://learn.microsoft.com/en-us/azure/cosmos-db/emulator-linux)・[Service Bus](https://learn.microsoft.com/en-us/azure/service-bus-messaging/overview-emulator)・[Event Hubs](https://learn.microsoft.com/en-us/azure/event-hubs/overview-emulator)・[Functions Core Tools](https://learn.microsoft.com/en-us/azure/azure-functions/functions-run-local)・[SQL Server のコンテナ](https://learn.microsoft.com/en-us/sql/linux/install-upgrade/quickstart-install-docker)

## 2. AWS と Google Cloud

| 道具 | 使えるもの |
|---|---|
| DynamoDB local | DynamoDB の API |
| AWS SAM CLI | Lambda と API のローカルの実行 |
| gcloud のエミュレーター | Pub/Sub・Firestore・Bigtable・Spanner など |

- DynamoDB の文書は、新しく始めるなら ExtendDB を勧めている。
  AWS が公開した OSS で、要求の署名も確かめる
- gcloud の `beta emulators` は、予告なく変わることがあると書かれている
- LocalStack などの、ほかの会社の道具は未確認

出典: [DynamoDB local](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.html)・[SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/using-sam-cli-local.html)・[gcloud のエミュレーター](https://docs.cloud.google.com/sdk/gcloud/reference/beta/emulators)

## 3. ローカルで足りるもの・足りないもの

ここは筆者の考察。

| 確かめたいこと | ローカル | 専用のクラウド環境 |
|---|---|---|
| アプリの処理とデータの保存 | ○ | ○ |
| 画面と API の E2E | ○ | ○ |
| IaC の構文 | ○ | ○ |
| IaC を適用した結果 | × | ○ |
| ロール・マネージド ID | × | ○ |
| ネットワークと証明書 | × | ○ |
| 性能と上限 | × | △（大きさが違う） |

右の列が要るなら、[AI 専用のクラウド環境](../design/cloud-sandbox.md) に進む。
チームの決まりで使えないなら、そこだけ CI か人が確かめる。
