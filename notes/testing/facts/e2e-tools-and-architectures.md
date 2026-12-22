# E2E テストの実装方法とアーキテクチャごとの考え方

> - **結論**: Web は Playwright が、AI エージェント向けの機能をいちばんそろえている。
> - **読むとき**: E2E の道具を選ぶときや、構成ごとの公式の勧めを確かめるとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

> **事実のまとめ**。
> ツールの機能と、公式ドキュメント・著名な記事が勧めている内容を出典つきで並べる。
> 筆者の推測・考察は入れない。
> 調べた日: 2026-12-03

## まとめ

- **Web の E2E の主なツール**: Playwright（Microsoft）、Cypress、Selenium（WebDriver）。
  Playwright は MCP・CLI・Test Agents と、AI エージェント向けの機能がいちばん揃っている
- **モバイル（Android）**: Espresso・Compose のテスト・UI Automator（公式）、Maestro（YAML でフローを書く）、Appium。
  CI ではエミュレーターを Gradle Managed Devices か GitHub Actions のアクションで起動する
- **アーキテクチャごとの公式の勧め**
  - Next.js: 非同期の Server Components はユニットテストのツールが対応しきれていないので **E2E を勧める**
  - AWS のサーバーレス: モック・エミュレーター・**クラウド上のテスト**を組み合わせる。
    IAM やクォータはモックやエミュレーターでは確かめられない。
    E2E ではモックを使わない
  - マイクロサービス: サービス単位の統合テスト（ハニカム）、契約テスト（Pact）、E2E は最小
  - .NET Aspire: アプリ全体を別プロセスで起動し、本物のコンテナで確かめる（中身のモックはできない）
- **見た目の回帰**: Playwright の `toHaveScreenshot` は OS・ブラウザごとに基準画像を持つ。
  CI と同じ環境で基準を作る
- **本番での定期実行（合成監視）**: E2E のシナリオを本番に対して定期的に流す仕組みとして、CloudWatch Synthetics・Application Insights の可用性テストなどがある

関連: [認証・認可のある E2E](e2e-authentication.md)、[テスト環境](test-environments.md)

---

## Web の E2E ツール

- [Playwright](https://playwright.dev/)
  - 動き方: ブラウザの外からプロトコルで操作。
    要素が操作できるまで自動で待つ
  - ブラウザ: Chromium・Firefox・WebKit
  - 言語: TS/JS・Python・Java・.NET
  - AI エージェント向け: MCP、CLI、Test Agents
- [Cypress](https://www.cypress.io/)
  - 動き方: ブラウザの中でテストを動かす。
    v12 から `cy.origin()` で別オリジン（IdP のログイン画面など）も操作できる
  - ブラウザ: Chromium 系・Firefox・WebKit（実験的）
  - 言語: JS/TS
- [Selenium](https://www.selenium.dev/)
  - 動き方: W3C WebDriver（と WebDriver BiDi）
  - ブラウザ: 主要ブラウザ
  - 言語: 多数
  - AI エージェント向け: Selenium の MCP がある（Thoughtworks Radar で言及）

### Playwright の主な機能

- **プロジェクトと依存**
  - 内容: `setup` プロジェクトで先にログインし、ほかのプロジェクトが `dependencies: ['setup']` で後に動く
  - 出典: [Authentication](https://playwright.dev/docs/auth)
- **storageState**
  - 内容: クッキーと localStorage（v1.51 から IndexedDB も任意で）を保存・再利用する
  - 出典: 同上
- **ネットワークの差し替え**
  - 内容: `page.route()` で API の応答を差し替える
  - 出典: [Mock APIs](https://playwright.dev/docs/mock)
- **トレース**
  - 内容: 失敗した実行の操作・DOM・ネットワークを後から見る
  - 出典: [Trace viewer](https://playwright.dev/docs/trace-viewer)
- **見た目の比較**
  - 内容: `toHaveScreenshot()`
  - 出典: [Visual comparisons](https://playwright.dev/docs/test-snapshots)
- **リトライと flaky**
  - 内容: リトライで通ったテストは「flaky」として報告される
  - 出典: [Retries](https://playwright.dev/docs/test-retries)
- **シャーディング**
  - 内容: 複数のマシンに分けて実行する
  - 出典: [Sharding](https://playwright.dev/docs/test-sharding)

### Playwright 公式のベストプラクティス

- **利用者に見える振る舞いをテストする**: 「自動テストは、アプリのコードがエンドユーザーにとって動くことを確かめるべき」。
  関数名・配列・CSS のクラスなどの実装の詳細に頼らない
- **テストをできるだけ独立させる**: 各テストは、ほかのテストから完全に独立して動く。
  ストレージ・セッション・データ・クッキーも分ける
- **管理していない外部をテストしない**: 自分で管理していない外部サイトやサーバーはテストしない。
  必要なら Network API で差し替える
- **DB を使うテスト**: DB を使うなら、データを自分で管理できる環境（ステージングなど）で
- **ロケーターを使う**: `getByRole` などの、利用者に見える属性で要素を探す。
  自動待機と再試行がある
- **Web-first のアサーション**: `await expect(locator).toBeVisible()` のように待つアサーションを使う。
  待たない手動の確認を使わない
- **すべてのブラウザで・CI で動かす**: Chromium・Firefox・WebKit。
  CI では Linux が安い
- **テストをリントする**: 型チェックと ESLint（`no-floating-promises` など）
- **並列とシャーディング**: ファイル内の並列化と、マシンをまたぐシャーディング

- 出典: [Playwright: Best Practices](https://playwright.dev/docs/best-practices)

### Playwright の AI エージェント向け機能

- **Playwright MCP**: MCP クライアント（Claude Code など）からブラウザを操作する。
  構造化されたパラメーターでツールを呼ぶ
- **Playwright CLI**: `@playwright/cli`。
  エージェントがシェルのコマンドでブラウザを操作する。
  ドキュメントは「大きなコードベースで作業するコーディングエージェント向け」で、MCP より**トークンが少ない**と説明している。
  既定はヘッドレス
- **Test Agents（v1.56〜）**
  - **planner**: アプリを探索して Markdown のテスト計画を作る（入力: 依頼、シードテスト、任意で PRD）
  - **generator**: 計画からテストファイルを作る
  - **healer**: 失敗したテストを再生・調査して直す。
    機能が壊れていると判断したらテストをスキップにする

- Test Agents の導入: `npx playwright init-agents --loop=claude`（ほかに `vscode`・`codex`・`opencode`）。
  Playwright を更新したら定義も作り直す
- 出力: `specs/`（Markdown の計画）、`tests/`（生成されたテスト）、`tests/seed.spec.ts`（準備済みの `page` を渡すシードテスト）
- 出典: [Test agents](https://playwright.dev/docs/test-agents)、[Playwright CLI](https://playwright.dev/agent-cli/introduction)、[リリースノート](https://playwright.dev/docs/release-notes)

### クラウドのブラウザ

- Azure: **Azure App Testing の Playwright Workspaces**（クラウドのブラウザで並列実行）。
  前身の Microsoft Playwright Testing は 2026-03-08 に廃止
- 出典: [Azure App Testing の発表](https://techcommunity.microsoft.com/blog/appsonazureblog/introducing-azure-app-testing-scalable-end-to-end-app-validation/4440496)、[廃止の通知](https://learn.microsoft.com/en-us/rest/api/playwright)

---

## モバイル（Android）の E2E

- [Espresso](https://developer.android.com/training/testing/espresso)
  - 種類: 公式・インストルメンテーション
  - 特徴: アプリ内の View を操作する
- [Compose のテスト](https://developer.android.com/develop/ui/compose/testing)
  - 種類: 公式
  - 特徴: Jetpack Compose の UI をセマンティクスで操作する
- [UI Automator](https://developer.android.com/training/testing/other-components/ui-automator)
  - 種類: 公式
  - 特徴: アプリをまたぐ操作（システム UI・通知など）
- [Robolectric](https://robolectric.org/)
  - 種類: JVM 上
  - 特徴: エミュレーターなしで Android の API を使うテストを動かす
- [Maestro](https://docs.maestro.dev/)
  - 種類: 外部・ブラックボックス
  - 特徴: YAML でフロー（`launchApp`・`tapOn`・`inputText`・`assertVisible` など）を書く。
    iOS・Android・React Native・Flutter
- [Appium](https://appium.io/)
  - 種類: 外部・WebDriver
  - 特徴: 多言語・多プラットフォーム

### CI でエミュレーターを使う

- [Gradle Managed Devices](https://developer.android.com/studio/test/gradle-managed-devices): `build.gradle.kts` に端末を宣言すると、Gradle がシステムイメージの取得・起動・テスト・終了まで行う
- [android-emulator-runner](https://github.com/ReactiveCircus/android-emulator-runner): GitHub Actions のアクション。
  Linux・macOS のランナーでハードウェアアクセラレーションを使ってエミュレーターを起動し、`./gradlew connectedCheck` などを流す。
  AVD のスナップショットをキャッシュして起動を速くできる
- [Firebase Test Lab](https://firebase.google.com/docs/test-lab): クラウドの実機・仮想端末

- 出典: [CI features（Android Developers）](https://developer.android.com/training/testing/continuous-integration/features)

---

## アーキテクチャごとの公式・著名な勧め

### SPA ＋ API

- E2E はブラウザで画面を操作する。
  API の応答は Playwright の `page.route()` などで差し替えられる
- 画面の部品の単位では、コンポーネントテストで確かめる（Testing Library の「使われ方に近いほど自信が得られる」の原則）
- 認証は [認証・認可のある E2E](e2e-authentication.md) を参照

### SSR（Next.js の App Router）

- Next.js の公式ドキュメント: 非同期の Server Components は React のエコシステムで新しく、**一部のツールが十分に対応していない**ので、当面は**ユニットテストより E2E テストを勧める**
- 同期のコンポーネントはユニットテストできる
- 出典: [Next.js: Testing](https://nextjs.org/docs/app/guides/testing)

### マイクロサービス

- テストの種類: ユニット・統合・コンポーネント・契約・E2E（Clemson）
- サービス単位の統合テストを主にし、他システムの正しさに依存するテストは最小（Spotify のハニカム）
- 契約テスト（Pact など）は、全サービスを同時にデプロイしなくてもサービス間の互換を確かめられる。
  E2E は業務のシナリオを確かめるもので、契約テストで置き換えるものではない、という説明が多い
- 出典: [Clemson](https://martinfowler.com/articles/microservice-testing/)、[Spotify](https://engineering.atspotify.com/2018/01/testing-of-microservices)、[Pact](https://docs.pact.io/)

### サーバーレス（AWS）

AWS のガイダンスの要点（Prescriptive Guidance の英語版は 2026-12-03 時点で 404 だったので、日本語版にリンクしている）:

- テストは**クラウド上のテスト・モック・（ときどき）エミュレーター**を組み合わせる
- Lambda のガイド: 「クラウドでのテストが、コードの品質をもっとも正確に測る」。
  キュー・DB のテーブル・イベントバス・セキュリティのポリシーを含め、クラウドの環境はローカルで完全には再現できない
- モックはサービス障害など再現しにくい失敗に向く。
  ただし **IAM の権限違反・クォータ・ペイロードのサイズ**は見つけられない
- エミュレーターは便利な場面もあるが控えめに使う。
  IAM やクォータは普通エミュレートされず、ローカルで通ってもクラウドで失敗しうる。
  エミュレーターが無いサービスもある
- クラウドでのフィードバックを速くする手段として、AWS SAM Accelerate や CDK の watch モードがある
- **E2E ではモックを使わない**
- 出典:
  - [Testing serverless applications on AWS（Prescriptive Guidance）](https://docs.aws.amazon.com/ja_jp/prescriptive-guidance/latest/serverless-application-testing/introduction.html)
  - [Best practices](https://docs.aws.amazon.com/ja_jp/prescriptive-guidance/latest/serverless-application-testing/best-practices.html)
  - [How to test serverless functions（Lambda）](https://docs.aws.amazon.com/lambda/latest/dg/testing-guide.html)

### .NET Aspire（Azure 向けの分散アプリ）

- `Aspire.Hosting.Testing` の `DistributedApplicationTestingBuilder` で、アプリ全体（AppHost とリソース）を**別プロセスとして起動**してテストする
- 依存性注入でサービスを差し替える・モックにすることはできない（閉じた箱としてのテスト）
- インフラは本物のコンテナで動くので、ネットワーク・設定・サービス間の通信まで確かめられる
- 出典: [Testing overview（Microsoft Learn）](https://learn.microsoft.com/dotnet/aspire/testing/overview)

### Android アプリ

- JVM のテスト（ユニット・Robolectric）と、端末で動くインストルメンテーションのテスト（Espresso・Compose）に分かれる
- CI のエミュレーターは上の一覧のとおり
- 出典: [Fundamentals of testing Android apps](https://developer.android.com/training/testing/fundamentals)

---

## 見た目の回帰（ビジュアルリグレッション）

- Playwright の `toHaveScreenshot()` は、基準画像と比べる。
  ファイル名にブラウザと OS が入る
- 描画は OS・ブラウザのバージョン・ハードウェア・ヘッドレスかどうかで変わるので、**CI と同じ環境（Docker など）**で基準を作る
- 差の許容は `maxDiffPixels`・`threshold`、アニメーションは `animations: 'disabled'` で止める
- 意図した変更のあとは `--update-snapshots` で基準を作り直す
- 出典: [Visual comparisons](https://playwright.dev/docs/test-snapshots)

---

## 本番での定期実行（合成監視）

| サービス | 内容 |
|---|---|
| [Amazon CloudWatch Synthetics](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Synthetics_Canaries.html) | canary（スクリプト）を定期実行し、画面やAPI を監視する |
| [Application Insights の可用性テスト](https://learn.microsoft.com/azure/azure-monitor/app/availability) | URL や独自のテストを定期実行する |
| [Checkly](https://www.checklyhq.com/) | Playwright のスクリプトを監視として定期実行する |

---

## 出典

- Playwright: [Authentication](https://playwright.dev/docs/auth) / [Test agents](https://playwright.dev/docs/test-agents) / [Playwright CLI](https://playwright.dev/agent-cli/introduction) / [Visual comparisons](https://playwright.dev/docs/test-snapshots) / [Release notes](https://playwright.dev/docs/release-notes)
- Next.js: [Testing](https://nextjs.org/docs/app/guides/testing)
- AWS: [Testing serverless applications on AWS](https://docs.aws.amazon.com/ja_jp/prescriptive-guidance/latest/serverless-application-testing/introduction.html)
- Microsoft: [.NET Aspire testing](https://learn.microsoft.com/dotnet/aspire/testing/overview) / [Azure App Testing](https://techcommunity.microsoft.com/blog/appsonazureblog/introducing-azure-app-testing-scalable-end-to-end-app-validation/4440496)
- Android: [CI features](https://developer.android.com/training/testing/continuous-integration/features) / [android-emulator-runner](https://github.com/ReactiveCircus/android-emulator-runner) / [Maestro](https://docs.maestro.dev/)
- マイクロサービス: [Clemson](https://martinfowler.com/articles/microservice-testing/) / [Spotify](https://engineering.atspotify.com/2018/01/testing-of-microservices) / [Pact](https://docs.pact.io/)
