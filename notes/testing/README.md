# テスト（AI エージェント時代のテスト設計）

> - **結論**: 問いは「どの層を何割」から「期待値を誰が決め、何で守るか」に変わった。
> - **読むとき**: テスト・E2E・契約テストの文書を、どれから読むか決めるとき。
>   はじめに読む。
> - **判断ガイド**: [テスト](../../guides/testing.md)

AI エージェントにコードとテストを書かせる時代の、テストの文書の入口です。
下の順に読めば、全体の考え方から、E2E・契約テスト・会員登録まで進めます。
困っていることが決まっているなら、[判断ガイド](../../guides/testing.md)の表から直接選べます。

## まとめ

- **期待値は人が決める**: 受け入れ基準から作るテストを、エージェントが変えられない場所で守る。
  内部のテスト（ユニット・統合）は AI に任せ、質はミューテーションで測る
- **E2E は絞る**: E2E でしか確かめられないつなぎ目で、かつ重要な流れだけ。
  1 つの流れに、正常 1 本と代表の失敗 0〜1 本
- **形のずれは E2E の前に見つける**: 画面と API は、契約テストで照らす
- **会員登録は 1 本だけ通す**: メールは SES の受信で読み、SMS はコードだけを横取りする
- **ユーザーは使い捨て、片付けは AWS の中で**: CI に強い権限を渡さない
- **トレースとレポートは秘密として扱う**: パスワードとトークンが平文で入る
- **高いのは人の時間**: ランナー代より、不安定なテスト・保守・レビューにかかる

![二重のループ](images/two-loops.svg)

---

## 読む順番

```mermaid
flowchart TB
  A["1. 全体の考え方"] --> B["2. E2E の範囲と進め方"]
  B --> C["3. 契約テスト"]
  C --> D["4. CI と運用"]
  B -.->|"ログインがある"| E["5. ログインとデータ"]
  E -.->|"メールや SMS がある"| F["6. 会員登録"]
```

急ぐなら、2 の [E2E テストの進め方](design/e2e-playbook.md) か、3 の [契約テストの進め方](design/contract-testing.md) だけでも読めます。

文書は 2 種類あります。
`design/` は考察（推測を含む）、`facts/` は出典つきの事実です。
先に考察を読み、根拠が要るときに事実を見ます。

### 1. 全体の考え方

1. [テスト設計](design/test-strategy.md): 何が変わったか・層ごとの役割・始め方
2. [テンプレート集](design/templates.md): テスト方針 1 枚・受け入れ基準・PR の説明

- 根拠: [従来のテスト戦略](facts/classic-test-strategies.md)・[AI エージェント時代のテスト](facts/ai-agent-era-testing.md)
- 言葉が分からないとき: [用語集](facts/glossary.md)

### 2. E2E の範囲と進め方

1. [E2E の範囲](design/e2e-scope.md): 何を E2E にするか。
   **本数と上限は、この文書を正とする**
2. [E2E テストの進め方](design/e2e-playbook.md): 書き方・シナリオの持ち方・費用・段階
3. [シナリオの作り方](design/scenario-workflow.md): 要件・Figma・動いているアプリから作る

- 動く見本: [gherkin-e2e](../../lab/typescript/gherkin-e2e/README.md)（日本語の Gherkin と playwright-bdd）
- 機能ごとのまとめから作る仕組み: [spec-to-e2e](../spec-to-e2e/README.md)
- 根拠: [E2E の実装方法](facts/e2e-tools-and-architectures.md)・[シナリオの材料](facts/scenario-sources.md)

### 3. 契約テスト

1. [契約テストの進め方](design/contract-testing.md): OpenAPI を契約にして、設計・画面・API を照らす
2. [分かれたリポジトリの E2E](design/split-repos-e2e.md): 画面と API のリポジトリが別のとき

- 根拠: [契約テストの道具と考え方](facts/contract-testing-tools.md)・[分かれたリポジトリの仕組み](facts/split-repositories.md)

### 4. CI と運用

1. [CI とテスト環境の設計](design/ci-pipeline.md): 段階・環境の選び方・完全性の検査
2. [テストの運用](design/test-operations.md): 不安定なテストの直し方・回すテストの選び方

- 根拠: [テスト環境の選択肢](facts/test-environments.md)・[flaky とテストの選択](facts/flaky-and-test-selection.md)

### 5. ログインとデータ

1. [認証・認可のテスト設計](design/auth-test-design.md): どの層で本物の IdP を使うか
2. [トークンをメモリに置く SPA の E2E](design/memory-token-e2e.md): `storageState` が効かないとき
3. [E2E の状態づくりと後片付け](design/test-state-and-cleanup.md): ユーザーとデータ。
   **宛先と片付けは、この文書を正とする**

- 根拠: [認証・認可のある E2E](facts/e2e-authentication.md)・[状態づくりと後片付け](facts/test-state-and-cleanup.md)

### 6. 会員登録（メールと SMS）

1. [会員登録・初期設定・メールのテスト設計](design/signup-onboarding-email-tests.md): 何を E2E にし、受信箱をどう選ぶか
2. メールと SMS の受け取り方を選ぶ
   - [会員登録の E2E を実際の AWS で通す](design/signup-e2e-on-aws.md): 受信用のサブドメインを使えるとき
   - [Cognito のメールのリンクを E2E で読む](design/cognito-email-link-e2e.md): 宛先を `example.com` のままにしたいとき
   - [SMS の認証コードを E2E で受け取る](design/sms-code-e2e.md): SMS のコードがあるとき。
     4 つの案とチェックリスト

- 根拠: [AWS の部品](facts/aws-signup-e2e-services.md)（Cognito のトリガー・SES の受信・AWS Emulator・料金）
- 根拠: [SMS の仕組み](facts/sms-code-testing.md)（サンドボックス・番号・外部のサービス）
- 根拠: [メールの道具と制限](facts/signup-and-email-testing.md)（Mailpit・SES・Cognito・CAPTCHA）

---

## 場面に応じて読む

### AI に書かせる・AI の機能を試す

- [エージェントへの指示とガードレール](design/agent-instructions.md): 権限・フック・確かめる役
- [AI が書いたテストのレビュー](design/reviewing-ai-tests.md): 見る順番・赤信号・わざと壊す
- [AI 機能のテスト設計](design/llm-feature-testing.md): アプリの中で LLM やエージェントが動くとき
- 根拠: [テストの品質を測る技法](facts/test-quality-techniques.md)・[AI 機能の評価（evals）](facts/llm-evals.md)

### セキュリティ・性能・アクセシビリティ

- [セキュリティテストの設計](design/security-testing.md): 段階ごとの検査・直した穴の回帰テスト
- [性能とアクセシビリティのテスト設計](design/nonfunctional-tests.md): 数字の目標・しきい値
- 根拠: [セキュリティテスト](facts/security-testing.md)・[性能とアクセシビリティ](facts/performance-and-accessibility.md)

### チーム・費用

- [チーム開発・企業での開発の視点](design/team-and-enterprise-review.md): 完了の定義・社内の制約
- [コスト・学習・保守・認知負荷](design/cost-and-cognitive-load.md): 費用の試算・減らし方
- 根拠: [チーム・企業での開発](facts/team-and-enterprise.md)・[コストと人の側面](facts/costs-and-human-factors.md)

---

## 図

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

- 調べた日は、文書ごとに冒頭に書いた。
  AI のツール（MCP・CLI・Agents）は変化が速いので、使う前に公式のドキュメントで確かめる
- 二次情報しか見つからなかったものは、本文にそう書いた
- 「AI の時代には E2E を増やすべき」と明言する有力な一次情報は見つからなかった。
  E2E の扱いは考察（`design/`）で述べている
