# テスト

テストの層・E2E の範囲・CI・AI が書いたテストの扱いを、状況から選ぶための判断ガイドです。
順番に読みたいときは、[テストの文書の入口](../notes/testing/README.md)から始めます。

## まとめ

- **期待値は人が決める**: 受け入れテストは、AI エージェントが変えられないように守る
- **E2E は絞る**: つなぎ目で、かつ重要な流れだけにする
- **PR は速く、main のあとは本物に近く**: 環境を二段に分ける
- **不安定なテストは原因で直す**: 待ち時間やリトライで隠さない

## 方針を決める

| 状況・条件 | 案 | 文書 |
|---|---|---|
| 新しく始める | 受け入れと内部のテストに分ける | [テスト設計](../notes/testing/design/test-strategy.md) |
| すぐ文書にしたい | 5 つのひな形を使う | [テンプレート集](../notes/testing/design/templates.md) |
| 何を E2E にするか迷う | つなぎ目 × 重要な流れ | [E2E の範囲](../notes/testing/design/e2e-scope.md) |
| チームや企業で回す | 完了の定義にテストを入れる | [チームの視点](../notes/testing/design/team-and-enterprise-review.md) |
| 費用や待ち時間が気になる | 不安定なテストと保守から減らす | [コストと認知負荷](../notes/testing/design/cost-and-cognitive-load.md) |

## 画面と API をそろえる

| 状況・条件 | 案 | 文書 |
|---|---|---|
| OpenAPI を先に書いている | 設計・画面・API の 3 か所で照らす | [契約テスト](../notes/testing/design/contract-testing.md) |
| 未実装の API がある | draft の印と、設計から作るモック | [設計が動くとき](../notes/testing/design/contract-testing.md#6-設計が動くときの回し方) |
| 道具の今の状態を知りたい | 更新が止まったものを避ける | [契約テストの道具](../notes/testing/facts/contract-testing-tools.md) |

## AI と一緒に書く

| 状況・条件 | 案 | 文書 |
|---|---|---|
| AI がテストを弱める | 編集の禁止・フック・CI で守る | [エージェントへの指示](../notes/testing/design/agent-instructions.md) |
| AI のテストをレビューする | テストの差分から見る | [AI のテストのレビュー](../notes/testing/design/reviewing-ai-tests.md) |
| 要件や Figma から作る | AI が下書き、人が決める | [シナリオの作り方](../notes/testing/design/scenario-workflow.md) |
| 仕様の資料が散らばっている | 機能ごとにまとめてから作る | [仕様から E2E](../notes/spec-to-e2e/README.md) |
| アプリの中で LLM が動く | 失敗 20〜50 件の評価から | [AI 機能のテスト](../notes/testing/design/llm-feature-testing.md) |

## E2E を作る

| 状況・条件 | 案 | 文書 |
|---|---|---|
| 進め方をまとめて決めたい | 実際の AWS で、流れごとに 1〜2 本 | [E2E の進め方](../notes/testing/design/e2e-playbook.md) |
| 道具を選ぶ | Web は Playwright を軸にする | [E2E の道具](../notes/testing/facts/e2e-tools-and-architectures.md) |
| ログインや役割がある | 本物の IdP は少しだけ | [認証のテスト設計](../notes/testing/design/auth-test-design.md) |
| トークンがメモリだけ | 登録からのフィクスチャ 1 本 | [メモリのトークン](../notes/testing/design/memory-token-e2e.md) |
| 会員登録やメールがある | 流れごとに 1 本だけ通す | [会員登録とメール](../notes/testing/design/signup-onboarding-email-tests.md) |
| 登録のメールと SMS を実環境で読む | SES の受信と、SMS の横取り | [会員登録の E2E](../notes/testing/design/signup-e2e-on-aws.md) |
| SMS のコードの受け取り方を選ぶ | チェックリストで 4 案から選ぶ | [SMS の認証コード](../notes/testing/design/sms-code-e2e.md) |
| 予約済みドメインのまま読む | 送り先を Mailpit に切り替える | [Cognito のメール](../notes/testing/design/cognito-email-link-e2e.md) |
| テストのデータが残る | 自分で削除し、夜にも片付ける | [状態づくりと片付け](../notes/testing/design/test-state-and-cleanup.md) |
| シナリオを読める仕様として動かす | 日本語の Gherkin と playwright-bdd | [gherkin-e2e](../lab/typescript/gherkin-e2e/README.md) |
| リポジトリが分かれている | 自分の PR × 相手の main | [分かれたリポジトリ](../notes/testing/design/split-repos-e2e.md) |

## CI で回す・広げる

| 状況・条件 | 案 | 文書 |
|---|---|---|
| CI の段階を決める | PR はコンテナ、後で実環境 | [CI の設計](../notes/testing/design/ci-pipeline.md) |
| 不安定・遅い | 5 つの原因で直し、回す分を選ぶ | [テストの運用](../notes/testing/design/test-operations.md) |
| 脆弱性も調べたい | 直した穴を回帰テストに残す | [セキュリティテスト](../notes/testing/design/security-testing.md) |
| 性能やアクセシビリティ | 数字の目標としきい値を決める | [非機能のテスト](../notes/testing/design/nonfunctional-tests.md) |
| 言葉が分からない | 用語集を引く | [用語集](../notes/testing/facts/glossary.md) |

## 詳細ページ

この分野の文書の一覧です。
どんなときに読むかは、各文書の冒頭にあります。

### testing

- [テスト（AI エージェント時代のテスト設計）](../notes/testing/README.md)
- [エージェントへの指示とガードレール](../notes/testing/design/agent-instructions.md)
- [認証・認可のテスト設計](../notes/testing/design/auth-test-design.md)
- [AI エージェント時代の CI とテスト環境の設計](../notes/testing/design/ci-pipeline.md)
- [Cognito のメールのリンクを E2E で読む](../notes/testing/design/cognito-email-link-e2e.md)
- [コスト・学習・保守・認知負荷から見たテスト設計](../notes/testing/design/cost-and-cognitive-load.md)
- [E2E テストの進め方](../notes/testing/design/e2e-playbook.md)
- [契約テストの進め方](../notes/testing/design/contract-testing.md)
- [会員登録の E2E を実際の AWS で通す](../notes/testing/design/signup-e2e-on-aws.md)
- [SMS の認証コードを E2E で受け取る](../notes/testing/design/sms-code-e2e.md)
- [AI 開発時代の E2E の範囲](../notes/testing/design/e2e-scope.md)
- [AI 機能（LLM・エージェント）のテスト設計](../notes/testing/design/llm-feature-testing.md)
- [トークンをメモリに置く SPA の E2E](../notes/testing/design/memory-token-e2e.md)
- [性能とアクセシビリティのテスト設計](../notes/testing/design/nonfunctional-tests.md)
- [AI が書いたテストのレビュー](../notes/testing/design/reviewing-ai-tests.md)
- [テストシナリオの作り方（要件・Figma・既存アプリから）](../notes/testing/design/scenario-workflow.md)
- [セキュリティテストの設計（シフトレフト・シフトライト）](../notes/testing/design/security-testing.md)
- [会員登録・初期設定・メールのテスト設計](../notes/testing/design/signup-onboarding-email-tests.md)
- [リポジトリが分かれているときの E2E](../notes/testing/design/split-repos-e2e.md)
- [チーム開発・企業での開発の視点](../notes/testing/design/team-and-enterprise-review.md)
- [テンプレート集（テスト方針・受け入れ基準・PR・バグ）](../notes/testing/design/templates.md)
- [テストの運用](../notes/testing/design/test-operations.md)
- [E2E の状態づくりと後片付け](../notes/testing/design/test-state-and-cleanup.md)
- [AI エージェント時代のテスト設計](../notes/testing/design/test-strategy.md)
- [AI エージェント時代のテスト（発言・調査・ツールの動き）](../notes/testing/facts/ai-agent-era-testing.md)
- [従来のテスト戦略（ピラミッド・トロフィー・ハニカムなど）](../notes/testing/facts/classic-test-strategies.md)
- [テストのコストと人の側面（料金・保守・学習・認知負荷）](../notes/testing/facts/costs-and-human-factors.md)
- [認証・認可のある E2E テスト](../notes/testing/facts/e2e-authentication.md)
- [E2E テストの実装方法とアーキテクチャごとの考え方](../notes/testing/facts/e2e-tools-and-architectures.md)
- [flaky の原因・テストの選択・トレースを使ったテスト](../notes/testing/facts/flaky-and-test-selection.md)
- [用語集（テストと AI エージェント）](../notes/testing/facts/glossary.md)
- [AI 機能（LLM・エージェント）の評価（evals）](../notes/testing/facts/llm-evals.md)
- [性能とアクセシビリティのテスト](../notes/testing/facts/performance-and-accessibility.md)
- [テストシナリオの材料（技法・Figma・AI のツール）](../notes/testing/facts/scenario-sources.md)
- [セキュリティテスト（シフトレフト・シフトライト）](../notes/testing/facts/security-testing.md)
- [会員登録の E2E に使う AWS の部品（事実）](../notes/testing/facts/aws-signup-e2e-services.md)
- [SMS の認証コードをテストする仕組み（事実）](../notes/testing/facts/sms-code-testing.md)
- [会員登録・初期設定・メールのテスト（事実）](../notes/testing/facts/signup-and-email-testing.md)
- [契約テストの道具と考え方（事実）](../notes/testing/facts/contract-testing-tools.md)
- [リポジトリが分かれているときに使える仕組み](../notes/testing/facts/split-repositories.md)
- [チーム・企業での開発に関わる事実](../notes/testing/facts/team-and-enterprise.md)
- [テスト環境の選択肢](../notes/testing/facts/test-environments.md)
- [テストの品質を測る・補う技法](../notes/testing/facts/test-quality-techniques.md)
- [E2E の状態づくりと後片付け（事実）](../notes/testing/facts/test-state-and-cleanup.md)

### gherkin-e2e

- [gherkin-e2e](../lab/typescript/gherkin-e2e/README.md)
