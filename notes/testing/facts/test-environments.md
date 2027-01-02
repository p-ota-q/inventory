# テスト環境の選択肢

> - **結論**: IAM やクォータは、モックやエミュレーターでは確かめられない。
> - **読むとき**: モック・エミュレーター・コンテナ・クラウドの、できることと制約を確かめるとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

モック・エミュレーター・コンテナ・クラウド

> **事実のまとめ**。
> ツールとクラウドの公式ドキュメントにある内容を並べる。
> どれを選ぶかの考察は [design/ci-pipeline.md](../design/ci-pipeline.md) に分ける。
> 調べた日: 2026-12-03（AWS Emulator は 2026-12-31）

## まとめ

- テストの依存先は、**メモリ内のフェイク → エミュレーター → 本物のソフトのコンテナ → 一時的なクラウド環境 → 共有ステージング → 本番**の順に本物に近くなり、遅く・高く・不安定になる
- **コンテナ**: Docker Compose で環境ごと立てるか、Testcontainers でテストのコードから DB などを起動する（Java・.NET・Go・Node.js・Python・Rust など）
- **AWS**: 公式はクラウド上のテストを中心に勧め、エミュレーターは控えめに。
  IAM・クォータはモックやエミュレーターでは確かめられない。
  LocalStack は **2026-03 からアカウントのトークンが必須**。
  2026-11 に、公式の **AWS Emulator** が出た（無料）
- **Azure**: Azurite（Storage）、Cosmos DB の Linux エミュレーター（vNext、2026-06 に GA）、Service Bus のエミュレーターなど、公式のエミュレーターが増えている。
  .NET Aspire はアプリ全体をテストから起動できる
- **一時的な環境**: Azure Static Web Apps などは PR ごとにプレビュー環境を作り、PR を閉じると消す
- **認証**: CI からクラウドへは OIDC で入る（長期の鍵を置かない）

![テスト環境の本物らしさと速さ](../images/environment-spectrum.svg)

関連: [E2E の実装方法](e2e-tools-and-architectures.md)、[認証・認可のある E2E](e2e-authentication.md)

---

## 1. メモリ内のフェイク・モック

| ツール | 内容 |
|---|---|
| [MSW（Mock Service Worker）](https://mswjs.io/) | ブラウザと Node.js で HTTP をネットワークの層で差し替える |
| Playwright の `page.route()` | E2E の中で特定の API の応答を差し替える（[Mock APIs](https://playwright.dev/docs/mock)） |
| [WireMock](https://wiremock.org/) | HTTP のスタブサーバー。コンテナでも動く |
| テストダブル | 各言語のモックライブラリ。Fowler の用語では solitary なテストになる |

- AWS のガイダンス: モックはサービス障害など再現しにくい失敗に向くが、IAM の権限違反・クォータ・ペイロードのサイズの問題は見つけられない
- 出典: [AWS: Testing techniques for serverless applications](https://docs.aws.amazon.com/ja_jp/prescriptive-guidance/latest/serverless-application-testing/techniques.html)

---

## 2. エミュレーター

### AWS

- [AWS Emulator](https://docs.aws.amazon.com/emulator/latest/userguide/what-is-service.html)
  - 内容: AWS 公式（2026-11-11〜）。
    多くのサービスの API を手元や CI で動かす。
    無料で、アカウントは要らない
  - 注意: IAM などのポリシーは AWS と同じには評価しない。
    まだ無い操作は 501 を返す（[詳しく](aws-signup-e2e-services.md#5-aws-emulator)）
- [DynamoDB Local](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.html)
  - 内容: AWS 公式。
    DynamoDB をローカルで動かす
- [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/using-sam-cli-local-invoke.html)
  - 内容: Lambda・API Gateway をローカルで呼ぶ（`sam local`）
- [LocalStack](https://www.localstack.cloud/)
  - 内容: 多くの AWS サービスを模す
  - 注意: **2026-03-23 から単一のイメージになり、起動にトークンが必要**（バージョン 2026.03.0〜）。
    古い Community 版のイメージを固定して使うこともできるが、修正は入らない。
    Cognito などは有料の機能
- [moto](https://docs.getmoto.org/)
  - 内容: Python のライブラリ・サーバー。
    多くの AWS API を模す

- AWS のガイダンスは、エミュレーターを控えめに使うよう勧めている（[サーバーレスのテストの指針](aws-signup-e2e-services.md#6-サーバーレスのテストの指針)）
- 出典: [LocalStack: single image](https://blog.localstack.cloud/localstack-single-image-next-steps/)、[LocalStack 2026.03.0](https://blog.localstack.cloud/localstack-for-aws-release-2026-03-0/)、[AWS: Testing techniques](https://docs.aws.amazon.com/ja_jp/prescriptive-guidance/latest/serverless-application-testing/techniques.html)

### Azure

- [Azurite](https://learn.microsoft.com/azure/storage/common/storage-use-azurite): Blob・Queue・Table の Storage
- [Cosmos DB の Linux エミュレーター（vNext）](https://learn.microsoft.com/azure/cosmos-db/emulator-linux): Docker イメージ。
  Linux・macOS・Windows、x64・ARM64。
  2026-06-02 に GA。
  互換性の高い検証には従来の Windows 版も残る
- [Service Bus のエミュレーター](https://learn.microsoft.com/azure/service-bus-messaging/overview-emulator): Linux のコンテナ。
  開発・テスト専用（SLA なし）
- [Event Hubs のエミュレーター](https://learn.microsoft.com/azure/event-hubs/overview-emulator): 開発・テスト用
- [Azure Functions Core Tools](https://learn.microsoft.com/azure/azure-functions/functions-run-local): Functions をローカルで動かす

- 出典: [Cosmos DB vNext の GA](https://devblogs.microsoft.com/cosmosdb/announcing-general-availability-of-the-azure-cosmos-db-vnext-emulator/)

### Android

- エミュレーター（AVD）。
  CI では Gradle Managed Devices や android-emulator-runner で起動する（[E2E の実装方法](e2e-tools-and-architectures.md#ci-でエミュレーターを使う)）

---

## 3. 本物のソフトのコンテナ

### Docker Compose

- アプリ・DB・キャッシュ・モックの IdP などを 1 つの定義で起動する
- `depends_on` の `condition: service_healthy` で、ヘルスチェックが通るまで待てる
- 出典: [Docker Compose: Control startup order](https://docs.docker.com/compose/how-tos/startup-order/)

### Testcontainers

- テストのコードから Docker のコンテナを起動し、本番と同じ種類のサービス（DB・メッセージブローカーなど）に対してテストする。
  「モックやメモリ内のサービスを使わずに」
- 対応言語: Java・.NET・Go・Node.js・Python・Rust・Haskell など。
  DB・NoSQL・検索エンジン・ブローカーなどの**モジュール**があり、ポートの対応や起動待ちを済ませてくれる
- Docker API 互換のランタイム（ローカルの Docker か Testcontainers Cloud）が必要
- 出典: [Testcontainers: Getting Started](https://testcontainers.com/getting-started/)、[Docker Docs: Testcontainers](https://docs.docker.com/testcontainers/)、[Modules](https://testcontainers.com/modules)

### .NET Aspire のテスト

- `DistributedApplicationTestingBuilder` でアプリ全体を起動し、本物のコンテナでネットワーク・設定・サービス間の通信まで確かめる。
  中のサービスをモックにはできない
- 出典: [.NET Aspire: Testing overview](https://learn.microsoft.com/dotnet/aspire/testing/overview)

---

## 4. 一時的なクラウド環境（PR ごと）

- [Azure Static Web Apps のプレビュー環境](https://learn.microsoft.com/azure/static-web-apps/preview-environments): PR ごとに一時的な環境を作り、PR を閉じると消す。
  数の上限は Free 3・Standard 10（[クォータ](https://learn.microsoft.com/azure/static-web-apps/quotas)）。
  独自ドメインは使えない
- [AWS Amplify Hosting のプレビュー](https://docs.aws.amazon.com/amplify/latest/userguide/pr-previews.html): PR ごとのプレビュー
- [Vercel のプレビューデプロイ](https://vercel.com/docs/deployments/environments): ブランチ・PR ごとの URL
- **IaC で PR ごとにスタックを作る**: AWS CDK・SAM・Bicep・Terraform で、名前に PR の番号を付けたスタックを作り、閉じたら消す

- AWS のガイダンスは、クラウドでのテストのフィードバックを速くする手段として **SAM Accelerate**（`sam sync`）と **CDK の watch モード**を挙げている
- 出典: [AWS: Testing serverless applications](https://docs.aws.amazon.com/ja_jp/prescriptive-guidance/latest/serverless-application-testing/introduction.html)

---

## 5. 共有ステージング・本番

- 認証は本物の IdP の**テスト用テナント・テスト用ユーザープール**を使う（[認証・認可のある E2E](e2e-authentication.md)）
- Entra ID のドキュメントは、本番で MFA など対話が必須のポリシーがあるなら、テスト用テナントを使うよう勧めている
- 本番では E2E のシナリオを合成監視として定期実行できる（CloudWatch Synthetics、Application Insights の可用性テストなど）

---

## 6. CI から環境に入る資格情報

- GitHub Actions は OIDC で AWS・Azure に入れる。
  長期のアクセスキーやクライアントシークレットを置かなくてよい
- 出典: [GitHub: OIDC in Azure](https://docs.github.com/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-azure)、[GitHub: OIDC in AWS](https://docs.github.com/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws)

---

## 出典

- AWS: [Testing serverless applications on AWS](https://docs.aws.amazon.com/ja_jp/prescriptive-guidance/latest/serverless-application-testing/introduction.html) / [Testing techniques](https://docs.aws.amazon.com/ja_jp/prescriptive-guidance/latest/serverless-application-testing/techniques.html) / [DynamoDB Local](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.html)
- LocalStack: [single image](https://blog.localstack.cloud/localstack-single-image-next-steps/) / [2026.03.0](https://blog.localstack.cloud/localstack-for-aws-release-2026-03-0/)
- Azure: [Azurite](https://learn.microsoft.com/azure/storage/common/storage-use-azurite) / [Cosmos DB Linux emulator](https://learn.microsoft.com/azure/cosmos-db/emulator-linux) / [Service Bus emulator](https://learn.microsoft.com/azure/service-bus-messaging/overview-emulator) / [Static Web Apps preview environments](https://learn.microsoft.com/azure/static-web-apps/preview-environments)
- Testcontainers: [Getting Started](https://testcontainers.com/getting-started/)
- .NET Aspire: [Testing overview](https://learn.microsoft.com/dotnet/aspire/testing/overview)
