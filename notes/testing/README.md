# テスト（AI エージェント時代のテスト設計）

AI エージェントにコードとテストを書かせる時代の、テストの考え方・E2E・認証・環境・CI・シナリオの作り方をまとめたフォルダー。
**事実（facts/）と考察（design/）を分けている**。

## まとめ

- **従来**: テストピラミッド（ユニットを多く、E2E を少なく）、トロフィー（統合を厚く）、ハニカム（サービス単位の統合）。E2E は遅く・不安定で・直すのが高いとされてきた
- **変わったこと（事実）**
  - エージェントには、合否を返すチェックやブラウザでの確認を渡すと強くなる（Anthropic・OpenAI・Willison）
  - ユニットテストだけで「完了」にして、E2E で壊れていた例がある（Anthropic）
  - エージェントはテストを弱める・消す・スキップすることがある（METR・ImpossibleBench・Thoughtworks）
  - AI が書いたテストは今の実装を追認しやすい（Vaccari）。レビューは量に追いつかない（Faros）
  - E2E を AI が書き・直すツールがそろってきた（Playwright Test Agents・CLI・MCP）
- **考察**
  - 問いは「どの層を何割」から「**期待値を誰が決め、何で守るか**」に変わった
  - 人が決めた受け入れ基準から作る**受け入れテスト**（E2E・API）を、エージェントが変えられない場所で守る
  - 内部テスト（ユニット・統合）は AI に任せ、質はミューテーションで測る
  - E2E は「エージェントの確認用（使い捨て）」と「CI の回帰用（資産）」に分ける

![二重のループ](images/two-loops.svg)

---

## 読む順番

1. 全体をつかむ: [テスト設計（考察）](design/test-strategy.md)
2. 根拠を見る: [従来のテスト戦略](facts/classic-test-strategies.md) → [AI エージェント時代のテスト](facts/ai-agent-era-testing.md)
3. 作る: [E2E の実装方法](facts/e2e-tools-and-architectures.md)・[認証のある E2E](facts/e2e-authentication.md) → [CI の設計](design/ci-pipeline.md)・[認証のテスト設計](design/auth-test-design.md)
4. 運用する: [シナリオの作り方](design/scenario-workflow.md)・[AI が書いたテストのレビュー](design/reviewing-ai-tests.md)・[エージェントへの指示](design/agent-instructions.md)
5. 始める: [テンプレート集](design/templates.md)

---

## ドキュメント一覧

### facts/ — 事実（出典つき、推測を入れない）

| ドキュメント | 概要 |
|---|---|
| [classic-test-strategies.md](facts/classic-test-strategies.md) | 従来のテスト戦略（ピラミッド・トロフィー・ハニカム・アイスクリームコーン・砂時計、Google のテストサイズ、Microsoft の L0〜L3、Test Desiderata、E2E の従来の評価） |
| [ai-agent-era-testing.md](facts/ai-agent-era-testing.md) | AI エージェント時代のテスト（確かめる手段・ユニットテストの限界・テストの改ざん・AI が書いたテストの質・TDD の賛否・レビューの統計・E2E ツールの変化・研究） |
| [e2e-tools-and-architectures.md](facts/e2e-tools-and-architectures.md) | E2E の実装方法（Playwright・Cypress・Selenium・Android のツール、アーキテクチャごとの公式の勧め、見た目の回帰、合成監視） |
| [e2e-authentication.md](facts/e2e-authentication.md) | 認証・認可のある E2E（storageState・Cognito・Entra ID の ROPC と MSAL・Easy Auth・ALB・モックの OIDC・役割ごとのテスト・CI の資格情報） |
| [test-environments.md](facts/test-environments.md) | テスト環境の選択肢（モック・エミュレーター・Docker Compose・Testcontainers・一時的なクラウド環境・LocalStack の変更） |
| [test-quality-techniques.md](facts/test-quality-techniques.md) | テストの品質を測る技法（カバレッジ・ミューテーション・プロパティベース・契約・見た目の回帰・オラクル・改ざんの防止・flaky） |
| [scenario-sources.md](facts/scenario-sources.md) | シナリオの材料（テスト設計の技法・Example Mapping・Figma MCP・REST API・Plugin API・Playwright の planner・仕様駆動開発） |
| [glossary.md](facts/glossary.md) | 用語集 |

### design/ — 考察（推測を含む）

| ドキュメント | 概要 |
|---|---|
| [test-strategy.md](design/test-strategy.md) | AI エージェント時代のテスト設計（何が変わったか・原則・層ごとの役割・E2E をどこまで増やすか・アーキテクチャ別の配分・始め方・弱いところ） |
| [ci-pipeline.md](design/ci-pipeline.md) | CI とテスト環境の設計（6 段階・環境の選び方・Compose と Testcontainers とエミュレーターとクラウド・テストデータ・テストの完全性の検査・flaky・GitHub Actions の例） |
| [auth-test-design.md](design/auth-test-design.md) | 認証・認可のテスト設計（認証の 5 段階・構成ごとのやり方・MSAL の sessionStorage・役割 × API の表・テスト用アカウント・エージェントと資格情報） |
| [scenario-workflow.md](design/scenario-workflow.md) | シナリオの作り方（Example Mapping の下書き・Figma の遷移から状態遷移・バリアントから状態・人の承認・対応表） |
| [reviewing-ai-tests.md](design/reviewing-ai-tests.md) | AI が書いたテストのレビュー（見る順番・赤信号・質問のテンプレート・わざと壊す・チェックリスト） |
| [agent-instructions.md](design/agent-instructions.md) | エージェントへの指示とガードレール（CLAUDE.md・permissions・PreToolUse と Stop のフック・確かめる役のサブエージェント・Playwright Test Agents） |
| [templates.md](design/templates.md) | テンプレート集（テスト方針 1 枚・受け入れ基準・PR の説明・バグから再現テスト） |

### images/ — 図

| 図 | 内容 |
|---|---|
| [test-shapes.svg](images/test-shapes.svg) | テストの形の比較 |
| [environment-spectrum.svg](images/environment-spectrum.svg) | テスト環境の本物らしさと速さ |
| [two-loops.svg](images/two-loops.svg) | エージェントのループと人のループ |
| [oracle-matrix.svg](images/oracle-matrix.svg) | 期待値を誰が決め、テストを誰が書くか |

---

## 調べた範囲と限界

- 調べた日: 2026-12-03。AI のツール（MCP・CLI・Agents）は変化が速いので、使う前に公式ドキュメントで確かめる
- 二次情報しか見つからなかったものは、本文にそう書いた
- 「AI の時代には E2E を増やすべき」と明言する有力な一次情報は見つからなかった。E2E の扱いは考察（design/）で述べている
