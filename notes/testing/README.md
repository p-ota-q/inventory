# テスト（AI エージェント時代のテスト設計）

> - **結論**: 問いは「どの層を何割」から「期待値を誰が決め、何で守るか」に変わった。
> - **読むとき**: AI にコードとテストを書かせる開発で、テストの決め方の全体をつかむとき。
>   はじめに読む。
> - **判断ガイド**: [テスト](../../guides/testing.md)

AI エージェントにコードとテストを書かせる時代の、テストの考え方・E2E・認証・環境・CI・シナリオの作り方と、AI 機能の評価・セキュリティ・性能とアクセシビリティ・テストの運用をまとめたフォルダー。
**事実（facts/）と考察（design/）を分けている**。

## まとめ

- **従来**: テストピラミッド（ユニットを多く、E2E を少なく）、トロフィー（統合を厚く）、ハニカム（サービス単位の統合）。
  E2E は遅く・不安定で・直すのが高いとされてきた
- **変わったこと（事実）**
  - エージェントには、合否を返すチェックやブラウザでの確認を渡すと強くなる（Anthropic・OpenAI・Willison）
  - ユニットテストだけで「完了」にして、E2E で壊れていた例がある（Anthropic）
  - エージェントはテストを弱める・消す・スキップすることがある（METR・ImpossibleBench・Thoughtworks）
  - AI が書いたテストは今の実装を追認しやすい（Vaccari）。
    レビューは量に追いつかない（Faros）
  - E2E を AI が書き・直すツールがそろってきた（Playwright Test Agents・CLI・MCP）
- **考察**
  - 問いは「どの層を何割」から「**期待値を誰が決め、何で守るか**」に変わった
  - 人が決めた受け入れ基準から作る**受け入れテスト**（E2E・API）を、エージェントが変えられない場所で守る
  - 内部テスト（ユニット・統合）は AI に任せ、質はミューテーションで測る
  - E2E は「エージェントの確認用（使い捨て）」と「CI の回帰用（資産）」に分ける
  - E2E にするのは「**E2E でしか確かめられないつなぎ目**」かつ「**重要な流れ**（入口・目的・お金・戻せない・権限の境界）」だけ。
    1 つの流れにつき正常 1 ＋ 代表の失敗 0〜1。
    業務ルールの正しさは受け入れテスト、分岐の網羅は AI のユニットテストへ
  - トークンをメモリだけに置く SPA は `storageState` が効かない。
    使い捨てのユーザーを作り、各テストから「画面で登録 → 管理用 API で確認 → 画面でログイン」のフィクスチャ 1 本を通す
  - CI の runner に Cognito の管理用 API を持たせないなら、片付けは「自分のトークンで `DeleteUser`」と「AWS の中の夜のジョブ」で回る。
    確認は、テスト用のプールだけの自動確認・受信箱・テスト用の口・ローカルの代わりから、本番との近さと引き換えに選ぶ。
    DB はトランザクションで戻せないので、持ち主（使い捨てのユーザー・テナント）で区切り、テストの前と夜に消す
  - 会員登録・初期設定は入口なので E2E にするが、流れごとに 1 本だけ。
    メールは「送るか（統合）・中身（メーラーのテスト）・届いて使えるか（E2E 1 本）」に分け、受信箱はローカルが Mailpit、認証基盤のメールはステージングで読む
  - Cognito・SES・SMS に頼る構成の E2E は、実際の AWS だけで回す。
    会員登録は、メールを SES の受信で S3 に置き、SMS は E2E 用の番号のコードだけを DynamoDB に置いて読む
  - Cognito のメールを予約済みのドメインのまま読むなら、カスタム送信者で送り先を VPC の Mailpit に切り替える。
    Runner は AWS の権限なしで、Mailpit の API から登録用の URL を取り出す
  - FE と BE のリポジトリが分かれているなら、PR の E2E は既存の動線だけ。
    新機能は契約とモックで進め、両方がそろってから統合環境で E2E
  - 画面と API の形のずれは、E2E の前に契約テストで見つける。
    OpenAPI を先に書くなら、設計の差分・画面のモック・API の応答の 3 か所を CI で照らす
  - テストは開発チームが持ち、期待値は PO とリファインメントで決める。
    完了の定義にテストを入れ、スプリントレビューで動くものを見せる
  - 企業では、社内のネットワークとライセンス、セキュリティを先に確認する
  - E2E のトレースとレポートには、パスワード・トークン・クッキーが平文で入る。
    CI のランナーは「レビューの前のコードか」と「どの資格情報か」で分ける
  - コストは「作る・動かす・保つ・学ぶ・読む・待つ」で比べる。
    ランナー代より人の時間（flaky・保守・レビュー）のほうが高くつく
  - アプリの中で AI が動く機能は、決定的な部分を普通のテストで、出力の良さを **evals**（実際の失敗から 20〜50 件、合否の採点、率で見る）で守る
  - セキュリティは、速い検査（依存・SAST・シークレット）を PR に、重い検査（DAST・ファジング・人の診断）を右に置く。
    直した脆弱性は攻撃を再現するテストにする
  - 性能とアクセシビリティは、数字と例にしてから自動化し、揺れに強いしきい値にする。
    アクセシビリティの自動の検査で見つかるのは一部

![二重のループ](images/two-loops.svg)

---

## どの場面で何を読むか

| 場面 | まず読む | 次に読む |
|---|---|---|
| AI にコードとテストを書かせ始める | [テスト設計](design/test-strategy.md) | [エージェントへの指示](design/agent-instructions.md)・[テンプレート集](design/templates.md) |
| **E2E をこれから増やす・進め方を社内で決める** | [E2E テストの進め方](design/e2e-playbook.md) | [E2E の範囲](design/e2e-scope.md) |
| 何を E2E にするか迷う | [E2E の範囲](design/e2e-scope.md) | [E2E の実装方法](facts/e2e-tools-and-architectures.md) |
| AI が書いたテストの PR をレビューする | [AI が書いたテストのレビュー](design/reviewing-ai-tests.md) | [テストの品質を測る技法](facts/test-quality-techniques.md) |
| ログインのある画面・API をテストする | [認証のテスト設計](design/auth-test-design.md) | [認証のある E2E](facts/e2e-authentication.md) |
| 会員登録・メール・初期設定をテストする | [会員登録・初期設定・メールのテスト](design/signup-onboarding-email-tests.md) | [事実](facts/signup-and-email-testing.md) |
| 会員登録のメールと SMS を実際の AWS で通す | [会員登録の E2E](design/signup-e2e-on-aws.md) | [事実](facts/aws-signup-e2e-services.md) |
| 予約済みドメインのまま Cognito のメールを読む | [Cognito のメールのリンク](design/cognito-email-link-e2e.md) | [事実](facts/aws-signup-e2e-services.md#1-cognito-のメッセージのトリガー) |
| トークンをメモリに置く SPA を E2E にする | [トークンをメモリに置く SPA の E2E](design/memory-token-e2e.md) | [認証のテスト設計](design/auth-test-design.md) |
| テストユーザー・メール・DB のデータを作って消す | [E2E の状態づくりと後片付け](design/test-state-and-cleanup.md) | [事実](facts/test-state-and-cleanup.md) |
| CI とテスト環境を組む | [CI の設計](design/ci-pipeline.md) | [テスト環境の選択肢](facts/test-environments.md) |
| **画面と API のずれを、つなぐ前に見つける** | [契約テストの進め方](design/contract-testing.md) | [事実](facts/contract-testing-tools.md) |
| FE と BE のリポジトリが分かれている | [分かれたリポジトリの E2E](design/split-repos-e2e.md) | [事実](facts/split-repositories.md) |
| 要件や Figma からシナリオを作る | [シナリオの作り方](design/scenario-workflow.md) | [シナリオの材料](facts/scenario-sources.md) |
| Figma・Confluence から機能ごとのまとめとシナリオを作る仕組みを組む | [spec-to-e2e](../spec-to-e2e/README.md) | [ファイル一式](../spec-to-e2e/design/starter-kit.md) |
| **アプリに LLM・エージェントの機能を入れる** | [AI 機能のテスト設計](design/llm-feature-testing.md) | [AI 機能の評価（evals）](facts/llm-evals.md) |
| **脆弱性を直す・セキュリティの検査を CI に入れる** | [セキュリティテストの設計](design/security-testing.md) | [セキュリティテストの事実](facts/security-testing.md) |
| **応答の遅さ・負荷・アクセシビリティを確かめる** | [性能とアクセシビリティのテスト設計](design/nonfunctional-tests.md) | [事実](facts/performance-and-accessibility.md) |
| **flaky が多い・CI が遅い** | [テストの運用](design/test-operations.md) | [flaky の原因・テストの選択](facts/flaky-and-test-selection.md)・[CI の設計（flaky の扱い）](design/ci-pipeline.md#6-flaky-の扱い) |
| チーム・企業で運用する | [チーム開発・企業での開発の視点](design/team-and-enterprise-review.md) | [事実](facts/team-and-enterprise.md) |
| 費用と人の負担を説明する | [コスト・学習・保守・認知負荷](design/cost-and-cognitive-load.md) | [事実](facts/costs-and-human-factors.md) |
| 言葉の意味を確かめる | [用語集](facts/glossary.md) | — |

---

## 読む順番

E2E だけを急いで決めるなら、[E2E テストの進め方](design/e2e-playbook.md) から読む。
契約テストが初めてなら、[契約テストの進め方](design/contract-testing.md) だけで読める。

1. 全体をつかむ: [テスト設計（考察）](design/test-strategy.md) → [E2E の範囲（何を E2E にするか）](design/e2e-scope.md)
2. 根拠を見る: [従来のテスト戦略](facts/classic-test-strategies.md) → [AI エージェント時代のテスト](facts/ai-agent-era-testing.md)
3. 作る: [E2E の実装方法](facts/e2e-tools-and-architectures.md)・[認証のある E2E](facts/e2e-authentication.md) → [CI の設計](design/ci-pipeline.md)・[認証のテスト設計](design/auth-test-design.md)・[会員登録・初期設定・メールのテスト](design/signup-onboarding-email-tests.md)
4. 運用する: [シナリオの作り方](design/scenario-workflow.md)・[AI が書いたテストのレビュー](design/reviewing-ai-tests.md)・[エージェントへの指示](design/agent-instructions.md)
5. チーム・企業で運用するなら: [チーム開発・企業での開発の視点](design/team-and-enterprise-review.md)（事実は [team-and-enterprise.md](facts/team-and-enterprise.md)）
6. FE と BE のリポジトリが分かれているなら: [分かれたリポジトリの E2E](design/split-repos-e2e.md)（事実は [split-repositories.md](facts/split-repositories.md)）
7. コストと人の負担を見る: [コスト・学習・保守・認知負荷](design/cost-and-cognitive-load.md)（事実は [costs-and-human-factors.md](facts/costs-and-human-factors.md)）
8. 広げる（場面に応じて）: [AI 機能のテスト](design/llm-feature-testing.md)・[セキュリティテスト](design/security-testing.md)・[性能とアクセシビリティ](design/nonfunctional-tests.md)・[テストの運用（flaky・選択・トレース）](design/test-operations.md)
9. 始める: [テンプレート集](design/templates.md)

---

## ドキュメント一覧

### facts/ — 事実（出典つき、推測を入れない）

- [classic-test-strategies.md](facts/classic-test-strategies.md): 従来のテスト戦略。
  ピラミッド・トロフィー・ハニカム・アイスクリームコーン・砂時計、Google のテストサイズ、Microsoft の L0〜L3、Test Desiderata、E2E の従来の評価
- [ai-agent-era-testing.md](facts/ai-agent-era-testing.md): AI エージェント時代のテスト（確かめる手段・ユニットテストの限界・テストの改ざん・AI が書いたテストの質・TDD の賛否・レビューの統計・E2E ツールの変化・研究）
- [e2e-tools-and-architectures.md](facts/e2e-tools-and-architectures.md): E2E の実装方法（Playwright・Cypress・Selenium・Android のツール、アーキテクチャごとの公式の勧め、見た目の回帰、合成監視）
- [e2e-authentication.md](facts/e2e-authentication.md): 認証・認可のある E2E。
  storageState・Cognito・Entra ID の ROPC と MSAL・Easy Auth・ALB・モックの OIDC・役割ごとのテスト・CI の資格情報・トレースに入るもの・ランナーと秘密
- [test-environments.md](facts/test-environments.md): テスト環境の選択肢（モック・エミュレーター・Docker Compose・Testcontainers・一時的なクラウド環境・LocalStack の変更）
- [test-quality-techniques.md](facts/test-quality-techniques.md): テストの品質を測る技法（カバレッジ・ミューテーション・プロパティベース・契約・見た目の回帰・オラクル・改ざんの防止・flaky）
- [sms-code-testing.md](facts/sms-code-testing.md): SMS の認証コードをテストする仕組み（サンドボックス・番号・外部のサービス）
- [aws-signup-e2e-services.md](facts/aws-signup-e2e-services.md): 会員登録の E2E に使う AWS の部品（Cognito の 2 つのトリガー・番号の重複・SES の受信・AWS Emulator・料金）
- [signup-and-email-testing.md](facts/signup-and-email-testing.md): 会員登録・初期設定・メールのテスト。
  Cypress と Playwright の勧め、メールの確かめ方 3 つ、Rails のメーラーのテスト、Mailpit・LocalStack・受信箱のサービス・SES の受信
  SES のシミュレーターとサンドボックス、Cognito の確認コード・トリガー・メールの上限・パスワードのリセット、Entra External ID、CAPTCHA のテスト用キー、テスト用のアドレス
- [test-state-and-cleanup.md](facts/test-state-and-cleanup.md): E2E の状態づくりと後片付け。
  予約済みのドメインに送ったとき（Null MX・SES のバウンス率と抑制リスト）、IAM を評価しない Cognito の操作と `DeleteUser`、タグで絞る IAM、Cognito の上限
  EventBridge Scheduler・GitLab のスケジュールと動的な環境、cognito-local・LocalStack、Mailosaur の API キーと料金
  Cypress・Rails・DatabaseCleaner・PostgreSQL の片付け
- [scenario-sources.md](facts/scenario-sources.md): シナリオの材料（テスト設計の技法・Example Mapping・Figma MCP・REST API・Plugin API・Playwright の planner・仕様駆動開発）
- [costs-and-human-factors.md](facts/costs-and-human-factors.md): テストのコストと人の側面。
  GitHub Actions・Azure Pipelines・CodeBuild・Firebase Test Lab・Playwright Workspaces の料金、保守と flaky のコスト、トークン
  DevEx と Team Topologies の認知負荷、AI と学習の研究
- [contract-testing-tools.md](facts/contract-testing-tools.md): 契約テストの道具と考え方。
  Pact の定義、OpenAPI を契約テストに使う条件、oasdiff・Redocly・Orval・MSW 3・openapi_first・Schemathesis・Prism、更新が止まった道具
- [split-repositories.md](facts/split-repositories.md): リポジトリが分かれているときに使える仕組み。
  Pact の pending・WIP・can-i-deploy、Prism・MSW・HAR のモック、フィーチャーフラグのテスト、expand と contract、repository_dispatch
- [team-and-enterprise.md](facts/team-and-enterprise.md): チーム・企業での開発に関わる事実。
  Docker Desktop のライセンス、ランナーのプライベートネットワーク、プロキシ、Actions のセキュリティ、成果物の保存期間、プロンプトインジェクション、Claude Code の管理設定
  アクセシビリティの規制、スクラムガイドのスプリントレビューと完了の定義、Three Amigos
- [llm-evals.md](facts/llm-evals.md): AI 機能（LLM・エージェント）の評価。
  用語・採点の 3 つの方法と LLM の採点の偏り・pass@k と pass^k・Anthropic と OpenAI の勧め・誤りの分析・promptfoo と Inspect
- [security-testing.md](facts/security-testing.md): セキュリティテスト。
  SCA・SAST・シークレット・DAST・ファジング・人の診断、OWASP Top 10:2025・ASVS 5.0・WSTG・LLM Top 10、ZAP、GitHub の機能
  AI の生成コードの脆弱性・存在しないパッケージ・npm のワーム
- [performance-and-accessibility.md](facts/performance-and-accessibility.md): 性能とアクセシビリティ。
  負荷のテストの種類・k6 のしきい値・Azure Load Testing・Core Web Vitals・Lighthouse CI
  WCAG 2.2 と ISO/IEC 40500:2025・自動の検査で見つかる量・aria snapshot
- [flaky-and-test-selection.md](facts/flaky-and-test-selection.md): flaky の原因と対策（Fowler）・Playwright の flaky と選択の機能・テストの選択（Meta の予測による選択）・トレースを使ったテスト
- [glossary.md](facts/glossary.md): 用語集

### design/ — 考察（推測を含む）

- [e2e-playbook.md](design/e2e-playbook.md): E2E テストの進め方。
  分け方・中身の作り方・シナリオの持ち方 3 案・テストデータ・作るもの・費用・段階・決めること
- [contract-testing.md](design/contract-testing.md): 契約テストの進め方。
  契約テストとは・ほかのテストとの違い・Pact と OpenAPI の比べ方・3 つの検査・未実装の API と設計の変更・費用・段階
- [signup-e2e-on-aws.md](design/signup-e2e-on-aws.md): 会員登録の E2E を実際の AWS で通す（SES の受信・SMS のコード・片付け・本番に入れない検査）
- [sms-code-e2e.md](design/sms-code-e2e.md): SMS の認証コードを E2E で受け取る（4 つの案とチェックリスト）
- [e2e-scope.md](design/e2e-scope.md): AI 開発時代の E2E の範囲（何を E2E にし、何をユニットテストに任せるか・「主要な動線」の 5 つの条件と判定の問い・1 つの流れで何を確かめるか・判断表・例・削る判断）
- [test-strategy.md](design/test-strategy.md): AI エージェント時代のテスト設計（何が変わったか・原則・層ごとの役割・E2E をどこまで増やすか・アーキテクチャ別の配分・始め方・弱いところ）
- [ci-pipeline.md](design/ci-pipeline.md): CI とテスト環境の設計。
  6 段階・環境の選び方・Compose と Testcontainers とエミュレーターとクラウド・テストデータ・テストの完全性の検査・flaky・GitHub Actions の例
- [auth-test-design.md](design/auth-test-design.md): 認証・認可のテスト設計。
  認証の 5 段階・構成ごとのやり方・MSAL の sessionStorage・役割 × API の表・テスト用アカウント・エージェントと資格情報・トレースから漏れる・ランナーを分ける
- [signup-onboarding-email-tests.md](design/signup-onboarding-email-tests.md): 会員登録・初期設定・メールのテスト設計。
  E2E でやるか・メールの 3 つの確かめ方・受信箱の選び方・確認コードの通し方・初期設定の状態の作り方・パスワードの変更と退会・使い捨てのユーザー・落とし穴
- [cognito-email-link-e2e.md](design/cognito-email-link-e2e.md): Cognito のメールのリンクを E2E で読む。
  登録のメールを読む 16 の案（カスタム送信者と VPC の Mailpit・SES の受信と読み取り API・受信箱のサービス・ローカルの代わり・メールを通さない）の比較・URL の取り出し方・パスキーにしたとき・段階
  SMS の認証コード（CustomSMSSender で Mailpit へ回す案・予約された電話番号・シミュレーターの番号・ほかのサービスのテスト用の番号）
- [memory-token-e2e.md](design/memory-token-e2e.md): トークンをメモリに置く SPA の E2E（Cognito のメール＋パスワード・Playwright・GitLab CI）。
  フィクスチャでのログイン・使い捨てのユーザー・宛先・確認後のトリガー・CI の権限・トレース・増えたときの順番・パスキー
- [test-state-and-cleanup.md](design/test-state-and-cleanup.md): E2E の状態づくりと後片付け。
  runner に管理用 API を持たせない 6 つの案（夜の片付け・使い捨て環境・自動確認・受信箱・テスト用の口・ローカルの代わり）の比較と規模ごとのおすすめ・宛先・DB の片付け
- [scenario-workflow.md](design/scenario-workflow.md): シナリオの作り方（Example Mapping の下書き・Figma の遷移から状態遷移・バリアントから状態・人の承認・対応表）
- [reviewing-ai-tests.md](design/reviewing-ai-tests.md): AI が書いたテストのレビュー（見る順番・赤信号・質問のテンプレート・わざと壊す・チェックリスト）
- [agent-instructions.md](design/agent-instructions.md): エージェントへの指示とガードレール。
  CLAUDE.md・permissions・PreToolUse と Stop のフック・確かめる役のサブエージェント・Playwright Test Agents
- [team-and-enterprise-review.md](design/team-and-enterprise-review.md): チーム開発・企業での開発の視点（テストはチームが持つ・スプリントでの回し方と完了の定義・社内の制約・セキュリティ・テストデータ・非機能・複数のチーム・人と評価）
- [split-repos-e2e.md](design/split-repos-e2e.md): FE と BE のリポジトリが分かれているときの E2E（版の組み合わせ・新機能の進め方・E2E をいつ書くか・各リポジトリの CI・E2E の置き場所・契約・AI エージェント）
- [cost-and-cognitive-load.md](design/cost-and-cognitive-load.md): コスト・学習・保守・認知負荷から見たテスト設計（6 つのコスト・種類ごとの目安・ランナー代の試算・保守と学習と認知負荷の下げ方・見る指標・E2E を足す前のチェック）
- [templates.md](design/templates.md): テンプレート集（テスト方針 1 枚・受け入れ基準・PR の説明・バグから再現テスト・完了の定義とスプリントレビュー）
- [llm-feature-testing.md](design/llm-feature-testing.md): AI 機能のテスト設計。
  普通のテストと evals の分け方・始め方・採点の選び方・CI での回し方と promptfoo の例・エージェント機能・LLM Top 10 の守り方・evals をエージェントに作らせるとき
- [security-testing.md](design/security-testing.md): セキュリティテストの設計（段階ごとに何を回すか・脆弱性の対応を回帰テストにする・受け入れ基準・AI の時代に足すもの・落とす基準・手を動かして学ぶ）
- [nonfunctional-tests.md](design/nonfunctional-tests.md): 性能とアクセシビリティのテスト設計（期待値の決め方・どこで何を回すか・揺れに強くする・k6 の例・アクセシビリティの 3 段と Playwright の例・AI に任せるとき）
- [test-operations.md](design/test-operations.md): テストの運用（flaky を原因で直す・エージェントに直させるとき・回すテストの選び方・トレースの 2 つの使い方・結果をデータとして見る）

### images/ — 図

| 図 | 内容 |
|---|---|
| [test-shapes.svg](images/test-shapes.svg) | テストの形の比較 |
| [environment-spectrum.svg](images/environment-spectrum.svg) | テスト環境の本物らしさと速さ |
| [two-loops.svg](images/two-loops.svg) | エージェントのループと人のループ |
| [oracle-matrix.svg](images/oracle-matrix.svg) | 期待値を誰が決め、テストを誰が書くか |
| [cost-heatmap.svg](images/cost-heatmap.svg) | テストの種類ごとのコストの目安 |
| [e2e-scope-matrix.svg](images/e2e-scope-matrix.svg) | E2E にするかどうかの判断（つなぎ目か × 重要な流れか） |
| [version-matrix.svg](images/version-matrix.svg) | FE と BE の版の組み合わせと、どこで確かめるか |
| [llm-feature-layers.svg](images/llm-feature-layers.svg) | AI 機能のテストの層（普通のテストと evals） |
| [security-shift-left-right.svg](images/security-shift-left-right.svg) | セキュリティテストの置き場所（シフトレフトとシフトライト） |

---

## 調べた範囲と限界

- 調べた日: 2026-12-03（AI 機能の評価・セキュリティ・性能とアクセシビリティ・テストの運用は 2026-12-11、契約テストは 2026-12-31）。
  AI のツール（MCP・CLI・Agents）は変化が速いので、使う前に公式ドキュメントで確かめる
- 二次情報しか見つからなかったものは、本文にそう書いた
- 「AI の時代には E2E を増やすべき」と明言する有力な一次情報は見つからなかった。
  E2E の扱いは考察（design/）で述べている
