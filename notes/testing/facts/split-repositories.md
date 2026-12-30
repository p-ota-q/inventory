# リポジトリが分かれているときに使える仕組み

> - **結論**: 契約テスト・モック・フラグ・後方互換の変更は、進みのずれを前提にして使える。
> - **読むとき**: 分かれたリポジトリをつなぐ仕組みの機能を、出典つきで確かめるとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

契約・モック・フラグ・互換性・CI の連携

> **事実のまとめ**。
> フロントエンドとバックエンドのリポジトリが分かれ、開発の進みとデプロイがずれる場合に使える仕組みを、出典つきで並べる。
> どう組み合わせるかの考察は [design/split-repos-e2e.md](../design/split-repos-e2e.md) に分ける。
> 調べた日: 2026-12-04

## まとめ

- **契約テスト（Pact）には、進みのずれを前提にした機能がある**
  - **pending pacts**: 利用側（フロント）が足した新しい期待が、提供側（バックエンド）のビルドを壊さない。
    提供側が一度でも検証に成功するまでは「保留」になる
  - **WIP pacts**: 新しい契約を、提供側の設定を変えずに自動で検証の対象に入れる
  - **can-i-deploy**: デプロイしようとする版が、その環境にある相手の版と互換かを、検証の結果から判定する
- **API のモック**: OpenAPI からモックサーバーを作る（Prism）、ネットワークの層で差し替える（MSW）、E2E の中で差し替える・記録を再生する（Playwright の `page.route`・`routeFromHAR`）
- **フィーチャーフラグ**: 未完成のコードを本番に出して隠せる（リリーストグル）。
  テストは「本番で有効にする予定の組み合わせ」と「それを切った組み合わせ」を確かめるよう勧められている
- **後方互換で変える**: expand → migrate → contract（Parallel Change）、知らないものを無視して読む（Tolerant Reader）
- **リポジトリをまたいだ CI**: GitHub Actions の `repository_dispatch` で、別のリポジトリのワークフローを API から起動できる
- **モノレポ**: Google は単一のリポジトリで運用し、その利点とトレードオフを論文にしている

関連: [テストの品質を測る技法（契約テスト）](test-quality-techniques.md#契約テスト)、[E2E の実装方法](e2e-tools-and-architectures.md)

---

## 1. 契約テスト（Pact）

### 流れ

```mermaid
sequenceDiagram
  participant C as 利用側（フロント）の CI
  participant B as Pact Broker
  participant P as 提供側（バックエンド）の CI
  C->>B: 利用側のテストで作った契約（pact）を公開
  B->>P: webhook（検証が必要な契約が公開された）
  P->>B: 提供側で契約を検証し、結果を公開
  C->>B: can-i-deploy（この版を本番に出してよいか）
  B-->>C: 本番にある提供側の版と互換なら OK
  C->>B: record-deployment（本番に出した版を記録）
```

### 機能

- **pending pacts**
  - 内容: この機能が無いと「利用側の契約の変更が、提供側のデプロイを止めてしまう」。
    有効にすると、ビルドが失敗するのは「前に満たしていた契約を壊したとき」だけ。
    新しい契約は、提供側が一度検証に成功するまで pending で、その間の不一致は全体の失敗にならない（結果は公開され、利用側はその版をデプロイできない）。
    提供側の設定で `enablePending: true`
  - 出典: [Pending pacts](https://docs.pact.io/pact_broker/advanced_topics/pending_pacts)
- **WIP pacts**
  - 内容: 新しい契約を、提供側の設定を変えずに、提供側の main のビルドで自動的に検証する。
    `includeWipPactsSince` で期間を決める（30 日から始め、長くても 3 か月を勧める）。
    WIP の契約は常に pending 扱い。
    「WIP は利用側のための機能、pending は提供側のための機能」
  - 出典: [WIP pacts](https://docs.pact.io/pact_broker/advanced_topics/wip_pacts)
- **can-i-deploy**
  - 内容: デプロイしようとする版が、その環境にある相手の版と互換か（成功した検証の結果があるか）を調べる。
    終了コード 0 なら可、1 なら不可。
    `pact-broker can-i-deploy --pacticipant 名前 --version 版 --to-environment 環境`
  - 出典: [Can I Deploy](https://docs.pact.io/pact_broker/can_i_deploy)
- **record-deployment / record-release**
  - 内容: どの版がどの環境にあるかを Broker に記録する。
    デプロイの最後に呼ぶ。
    モバイルアプリのように複数の版が同時に使われるものは record-release
  - 出典: [Recording deployments and releases](https://docs.pact.io/pact_broker/recording_deployments_and_releases)
- **webhook**
  - 内容: 内容の変わった契約が公開されると、提供側の main の最新版と、各環境に出ている版について、検証のビルドを起動できる（`contract_requiring_verification_published`）
  - 出典: [Webhooks](https://docs.pact.io/pact_broker/webhooks)
- **双方向の契約テスト（PactFlow）**
  - 内容: 利用側の契約（pact）と、提供側の能力を表す契約（OpenAPI など）を比べて互換を確かめる静的な方法。
    Pact の置き換えではなく、Pact が向かない場面の代わり
  - 出典: [Bi-Directional Contract Testing Guide（SmartBear）](https://support.smartbear.com/pactflow-on-premises/docs/en/user-guide/contract-testing/bi-directional-contract-testing/overview.html)、[PactFlow](https://pactflow.io/bi-directional-contract-testing/)

### 契約テストと E2E

- Pact のドキュメントは、契約テストを従来の E2E と**組み合わせて、または置き換えて**使うと長期的に安いとしつつ、**E2E のシナリオの一部はパイプラインの後ろの方でスモークテストとして残す**ことを勧めている
- Pact が向かないもの: 相手側のチームが Pact を使わない API、性能・負荷のテスト、提供側の機能のテスト、ブラウザのテストの汎用のモック
- 検証では、リクエストを実行したときの**副作用**（DB の変化など）は確かめない
- 出典: [Convince me](https://docs.pact.io/faq/convinceme)、[What is Pact good for?](https://docs.pact.io/getting_started/what_is_pact_good_for)

---

## 2. API のモック

- **Prism（Stoplight）**
  - 内容: OpenAPI（2・3）と Postman Collection から、モックの API サーバーを作る。
    既定は仕様の例を返す（静的）。
    `-d` で例を動的に生成。
    不正なリクエストを検証して知らせる。
    別に、実際のサーバーと OpenAPI のずれを見つける「検証プロキシ」もある
  - 出典: [Prism](https://github.com/stoplightio/prism)、[HTTP Mocking](https://github.com/stoplightio/prism/blob/main/docs/guides/01-mocking.md)、[Validation Proxy](https://github.com/stoplightio/prism/blob/main/docs/guides/03-validation-proxy.md)
- **MSW**
  - 内容: ブラウザと Node.js のための API のモックのライブラリ。
    Service Worker でネットワークの層のリクエストを横取りする
  - 出典: [MSW](https://mswjs.io/docs/)
- Playwright `page.route`
  - 内容: E2E の中で、特定の API の呼び出しを横取りして、決めた応答を返す
  - 出典: [Mock APIs](https://playwright.dev/docs/mock)
- Playwright `routeFromHAR`
  - 内容: `update: true` で実際の通信を HAR ファイルに記録し、外すと記録を再生する。
    再生は URL と HTTP メソッドで厳密に照合する
  - 出典: [Mock APIs](https://playwright.dev/docs/mock)

---

## 3. フィーチャーフラグ

- Pete Hodgson「Feature Toggles (aka Feature Flags)」（martinfowler.com、2017）
- 種類: リリーストグル・実験トグル・運用トグル・権限トグル。
  **リリーストグル**は「未完成でテストもしていないコードを、隠れたコードとして本番に出せる」
- テストについて:
  - すべての組み合わせを試す必要はない
  - 最も大事なのは、**本番で有効にする予定の組み合わせ**を試すこと
  - 出す予定のトグルを**切った組み合わせ**（元に戻したとき）も試すのが賢明
  - 将来の回帰を避けるため、**全部オン**でも試すチームが多い
- 出典: [Feature Toggles (aka Feature Flags)](https://martinfowler.com/articles/feature-toggles.html)

---

## 4. 後方互換で変える

- **Parallel Change（expand and contract）**
  - 内容: 変更を 3 段階に分ける。
    **expand**: 古い形と新しい形の両方を受け付ける。
    **migrate**: 使う側をすべて新しい形に移す。
    **contract**: 古い形を消す
  - 出典: [ParallelChange（Danilo Sato、2014）](https://martinfowler.com/bliki/ParallelChange.html)
- **Tolerant Reader**
  - 内容: サービスからデータを読むときは、できるだけ寛容に読む。
    提供側が、こちらを壊すべきでない変更を自由にできるようにする
  - 出典: [TolerantReader（Fowler、2011）](https://martinfowler.com/bliki/TolerantReader.html)

---

## 5. リポジトリをまたいだ CI

- `repository_dispatch`: GitHub の API（`POST /repos/{owner}/{repo}/dispatches`）で、対象のリポジトリのワークフローを起動する。
  `event_type` が必須で、`client_payload` で値を渡せる。
  ワークフローのファイルは既定のブランチにある必要がある。
  トークンには `repo` のスコープが要る（classic の場合）
- `workflow_dispatch`: 手動・API・GitHub CLI で、任意のブランチやタグを指定してワークフローを起動する

- 出典: [Events that trigger workflows](https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows#repository_dispatch)、[Create a repository dispatch event](https://docs.github.com/en/rest/repos/repos#create-a-repository-dispatch-event)

---

## 6. モノレポ

- Google は大部分のコードを単一のリポジトリで管理しており、その仕組みと、この方式の利点とトレードオフを論文にまとめている（Potvin・Levenberg、CACM 2016）
- 出典: [Why Google Stores Billions of Lines of Code in a Single Repository](https://research.google/pubs/why-google-stores-billions-of-lines-of-code-in-a-single-repository/)
