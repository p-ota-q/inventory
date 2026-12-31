# デザイン・仕様から機能ごとのまとめと E2E シナリオを作る

> - **結論**: 利用者の目的ごとに 1 ファイルにまとめ、重要な流れの 1 機能で、シナリオとテストまで通してから広げる。
> - **読むとき**: Figma や Confluence の仕様から、E2E のシナリオまでを AI でつなげたいとき。
>   はじめに読む。
> - **判断ガイド**: [デザインと上流工程](../../guides/design.md)

Figma・FigJam・Confluence にあるデザイン・仕様・設計を、AI エージェントで「機能ごと」にまとめ、それを土台にコードに依存しない E2E のシナリオを作る仕組みの作り方。
ZOZO の「Figma を正解に UI を点検する」仕組みから流用できる点と、まとめ方の比較・進め方も書いた。
**事実（facts/）と考察（design/）を分けている**。
出典は [参考文献](references.md) にまとめた。

機能ごとのまとめを保つ人がいて、PO がシナリオを読むチームに向く。
開発チームだけで E2E を始めるなら、まとめを作らない [E2E テストの進め方](../testing/design/e2e-playbook.md) のほうが軽い。

## まとめ

- **機能ごとのまとめ**（考察）
  - 機能は「利用者の目的」の単位にし、E2E の重要な流れとそろえる
  - 機能と資料（Figma のノード・FigJam・Confluence のページ）の対応は、人が台帳に書く。
    エージェントには毎回探させない
  - 出力は 1 機能 1 ファイルの Markdown。
    見出しを固定し、すべての文に出典（ノードの ID・ページと版）を付ける。
    資料に無いことは「質問」へ
  - 作りは「スキル 1 つ ＋ 資料ごとの読む役 ＋ 確かめる役」。
    読む役は読むツールだけを持ち、要約だけを返す
- **コードに依存しないシナリオ**（考察）
  - 画面の部品・URL・API を書かず、利用者の言葉で書く（宣言的な日本語の Gherkin）
  - シナリオを作る役にはコードを読ませない。
    フックで読める場所をまとめと仕様に絞る
  - シナリオとテストの境目に「ステップの辞書」を置く。
    画面が変わっても、直すのは辞書の実装だけ
  - 検査はスクリプト（画面の言葉・出典・ID・辞書）、承認はリファインメントで PO と
- **ZOZO のやり方**（考察）
  - 流用できる: Figma を正解にする、スキルを入出力で分けて途中の結果を残す、揺れる項目を比べない、警告を「次の行動」で分ける、相手のいないものを一覧にする、わざと差を仕込んで確かめる
  - そのままでは使えない: 見た目の点検なので、流れと業務ルールは扱わない。
    判定が揺れるので、合否の門にはできない
  - 組み込むなら、E2E のスクリーンショットを使って週に 1 回の助言のレポートに
- **おすすめ**（考察）: リポジトリの Markdown を正にし、利用者の目的ごとに、スキル 1 つから始める。
  重要な流れの 1 機能で、まとめ → シナリオ → テストを 1 スプリントで通してから広げる
- **公式で確かめたこと**（事実）
  - Figma MCP に、プロトタイプの遷移を読む `get_interaction_context` が加わっていた（公式ページには未掲載）
  - Figma MCP の Full の席の上限は 1 日 5,000〜10,000 回に増えていた
  - Atlassian の MCP は v2 で、サービスアカウントで CI から使える

```mermaid
flowchart TB
  subgraph SRC["資料（そのまま使う）"]
    direction LR
    F["Figma"] ~~~ J["FigJam"] ~~~ C["Confluence"]
  end
  REG["機能の台帳<br/>人が書く"]
  BR["機能のまとめ<br/>出典つき Markdown"]
  SC["E2E のシナリオ<br/>宣言的な Gherkin"]
  ST["ステップの辞書<br/>と実装"]
  T["E2E のテスト<br/>Playwright"]
  SRC --> BR
  REG --> BR
  BR --> SC
  SC -->|"PO が承認"| ST
  ST --> T
  T -.->|"画面の画像"| Z["デザインとの<br/>突き合わせ（任意）"]
  F -.-> Z
```

---

## 既存の文書との関係

- [notes/testing/](../testing/README.md) は「何を E2E にするか・誰が期待値を決めるか・どう守るか」の考え方。
  ここは、それを Figma・Confluence から繰り返し作る**仕組みの作り方**
- 重ならないように、次は向こうに任せ、ここからリンクした
  - E2E にするかの判断: [E2E の範囲](../testing/design/e2e-scope.md)
  - 下書きと人の承認の流れ: [シナリオの作り方](../testing/design/scenario-workflow.md)
  - 受け入れ基準の形: [テンプレート集](../testing/design/templates.md)
  - 守るパスとフック: [エージェントへの指示](../testing/design/agent-instructions.md)
  - ログインのフィクスチャ: [トークンをメモリに置く SPA の E2E](../testing/design/memory-token-e2e.md)
- 資料をつなぐ約束（キーを全ツールに通す・正の置き場所）は [ツールをまたいだ情報の見つけやすさ](../cross-tool-knowledge/README.md)
- Figma の料金・席・AI クレジットは [figma/](../figma/README.md)

---

## 読む順番

1. 全体と進め方: [まとめ方の比較とおすすめの進め方](design/approaches-and-roadmap.md)
2. 作る（まとめ）: [機能ごとのまとめを作る仕組み](design/feature-brief-agent.md)
3. 作る（シナリオ）: [コードに依存しないシナリオを作る仕組み](design/scenario-agent.md)
4. ファイルを置く: [最初に置くファイル一式](design/starter-kit.md)
5. 事例から学ぶ: [ZOZO のやり方から流用できること](design/zozo-reuse.md)
6. 根拠を見る: [Figma・Confluence から読む手段](facts/figma-confluence-access.md)・[Claude Code の部品](facts/claude-code-parts.md)・[シナリオの書き方の形式](facts/scenario-formats.md)・[ZOZO の事例](facts/zozo-ui-diff-case.md)

---

## ドキュメント一覧

### facts/ — 事実（出典つき、推測を入れない）

- [figma-confluence-access.md](facts/figma-confluence-access.md): Figma MCP の読むツール・遷移・Specs・回数の上限、REST API の版・webhook・注釈。
  Rovo MCP の Confluence のツール・認証・管理者の設定、Confluence の REST API と CQL
- [claude-code-parts.md](facts/claude-code-parts.md): サブエージェント・スキル・MCP の設定・権限・ヘッドレス・CI・プラグイン、Anthropic のワークフローの型とコンテキストの扱い
- [scenario-formats.md](facts/scenario-formats.md): Gherkin（日本語のキーワード）・宣言的な書き方・Playwright Test Agents の計画の形
- [zozo-ui-diff-case.md](facts/zozo-ui-diff-case.md): ZOZO の UI 差分検知（3 つのスキル・比べ方・警告・評価・費用・限界）

### design/ — 考察（推測を含む）

- [approaches-and-roadmap.md](design/approaches-and-roadmap.md): 置き場所・単位・形・組み方・回し方の比較と、おすすめの進め方
- [feature-brief-agent.md](design/feature-brief-agent.md): 機能ごとのまとめの作り方（台帳・ファイルの形・読む役と確かめる役・守り・回数・作り直し・CI）
- [scenario-agent.md](design/scenario-agent.md): コードに依存しないシナリオの作り方（決まり・形・振り分け・コードを読ませない・ステップの辞書・検査と承認・テストへ）
- [starter-kit.md](design/starter-kit.md): 最初に置くファイル一式（MCP の設定・エージェント・スキル・フック・検査のスクリプト・CI）
- [zozo-reuse.md](design/zozo-reuse.md): ZOZO のやり方から流用できる点・できない点・組み込み方

---

## 調べた範囲と限界

- 調べた日: 2026-12-17。
  MCP のツールと上限は月単位で変わるので、使う前に公式で確かめる
- `get_interaction_context` と `create_session` は、Figma の公式ページに載っていない。
  サーバーが返すツールの一覧と、Figma の公式リポジトリのスキルで確かめた
- Confluence の webhook の公式ページは見つけられなかった
- [最初に置くファイル一式](design/starter-kit.md)のスクリプトは、架空のデータで動くことを確かめた。
  エージェントとスキルの文、CI のジョブは、動かして確かめていない
- 例はすべて架空の会員制の予約アプリ。
  ノードの ID・ページの ID・キーも架空
