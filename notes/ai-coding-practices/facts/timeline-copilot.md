# GitHub Copilot の月ごとの年表

> - **結論**: 回数の課金からトークンの課金へ変わり、モデル選びは手動から Auto、Copilot Fusion へ移った。
> - **読むとき**: いつ何が変わったかを確かめるとき。
>   前に覚えた使い方が、まだ有効かを見るとき。
> - **判断ガイド**: [AI ツール](../../../guides/ai.md)

GitHub Copilot（VS Code・CLI・GitHub 上）で、トークンの節約と精度に関わる変化を月ごとに並べた。

> **事実**。
> 公式の changelog・リリースノート・記事をもとにした。
> 調べた日: 2026-12-23（2026-12-24 に再確認）

## まとめ

- **課金**: premium request（2025-06）→ AI Credits の従量課金（2026-06）
- **モデル選び**: 手動（2024-10）→ Auto（2025-09）→ Copilot Fusion（2026-10）
- **計画**: チャットモード（2025-06）→ Plan agent（2025-11）→ 計画用のモデル（2026-07）
- **見直し**: コードレビュー（2024-10）→ 別の系統のモデルが見る Rubber Duck（2026-05）
- **指示**: 指示のファイル（2025-03）→ AGENTS.md（2025-09）→ Skills（2026-02）

## 印と分類

- 並びは新しい順。
  日付は、出典にある公開日や更新日
- 分類は、トークン・精度・モデル・文脈・計画・課金・道具の 7 つ
- **〔廃止・非推奨〕**: もう使えない、または終わりが決まっているもの
- **〔日は未確認〕**: VS Code 1.99 までのリリースノートには、公開日が書かれていない。
  npm にある型定義（`@types/vscode`）の公開日とは合う（1.99 だけ 1 日違う）
- 出典の後ろの日付は、確かめた日

## 2026 年

### 2026-12

- **model router の編集画面**（12-02・モデル）
  回し方を画面で直す。
  出典: [VS Code 1.149](https://code.visualstudio.com/updates/v1_149)（2026-12-24 確認）
- **programmatic tool calling（プレビュー）**（12-15・トークン）
  複数の道具をコードでまとめて呼び、途中の結果を文脈に入れない。
  既定はオフ。
  出典: [VS Code 1.151](https://code.visualstudio.com/updates/v1_151)（2026-12-24 確認）
- **GPT で推論の量を変えてもキャッシュが残る**（12-15・トークン）
  CLI で、対応する新しいモデルだけ。
  出典: [CLI の changelog](https://github.com/github/copilot-cli/blob/main/changelog.md)（2026-12-24 確認）
- **Opus 5.6・Sonnet 5.6**（12-21・モデル）
  単価は、5.5 と同じ $4／$20 と $2／$10。
  Opus 5.6 は Pro+・Max・Business・Enterprise で選べる。
  Business と Enterprise では、データを保持しない承認を受けた組織を除き、初めはオフ。
  出典: [対応モデル](https://docs.github.com/en/copilot/reference/ai-models/supported-models)・[モデルと料金](https://docs.github.com/en/copilot/reference/copilot-billing/models-and-pricing)（2026-12-24 確認）
  発表の日の出典: [GitHub の changelog](https://github.blog/changelog/2026-12-21-claude-opus-5-6-and-claude-sonnet-5-6-in-github-copilot/)（2026-12-24 に検索の要約で確認。本文は未確認）
- **Fusion の 30% 引きが終わる予定**（12-31・課金）
  11-30 までの予定が延びている。
  出典: [GitHub Docs](https://docs.github.com/en/copilot/concepts/models/copilot-fusion)（2026-12-24 確認）

### 2026-11

- **Local ハーネスが非推奨**（11-11・道具）〔廃止・非推奨〕
  2027-02 に削除される。
  出典: [VS Code 1.146](https://code.visualstudio.com/updates/v1_146)（2026-12-24 確認）
- **model router（試験）**（11-18・モデル）
  どのモデルに回すかを、自分で決める。
  出典: [VS Code 1.147](https://code.visualstudio.com/updates/v1_147)（2026-12-24 確認）

### 2026-10

- **Copilot ハーネスが既定に**（10-21・道具）
  VS Code の中身が、CLI と同じ仕組みに寄る。
  出典: [VS Code 1.143](https://code.visualstudio.com/updates/v1_143)（2026-12-24 確認）
- **Copilot Fusion が正式版**（10-28・モデル）
  Auto と HydraFusion を 1 つにし、モデルと進め方を自動で選ぶ。
  出典: [VS Code 1.144](https://code.visualstudio.com/updates/v1_144)・[GitHub の changelog](https://github.blog/changelog/2026-10-28-route-and-orchestrate-models-with-github-copilot-fusion/)（2026-12-23 確認）

### 2026-09

- **CLI の Rubber Duck が全モデルに**（09-21・精度）
  どの系統のモデルでも見直しを頼める。
  出典: [CLI の changelog](https://github.com/github/copilot-cli/blob/main/changelog.md)（2026-12-24 確認）
- **HydraFusion（研究プレビュー）**（09-30・モデル）
  下書き・評価・修正を、複数のモデルで分ける。
  Auto も費用と質の段階を選べる。
  出典: [VS Code 1.140](https://code.visualstudio.com/updates/v1_140)（2026-12-24 確認）

### 2026-08

- **Rubber Duck（試験）**（08-26・精度）
  別のモデルの目で、計画や変更を見直す。
  出典: [VS Code 1.135](https://code.visualstudio.com/updates/v1_135)（2026-12-24 確認）
- **ターンごとの内訳**（08-26・トークン）
  どのやり取りが重いかを見る。
  出典: [VS Code 1.135](https://code.visualstudio.com/updates/v1_135)（2026-12-24 確認）

### 2026-07

- **CLI の Auto が作業を見て選ぶ**（07-01・モデル）
  難しさに合わせて、モデルを変える。
  出典: [GitHub の changelog](https://github.blog/changelog/2026-07-01-copilot-cli-auto-model-selection-routes-based-on-task/)（2026-12-23 確認）
- **prompt files から skills へ（試験）**（07-15・文脈）〔廃止・非推奨〕
  移行の案内が出る。
  prompt files が動くのは、Local ハーネスだけ。
  出典: [VS Code 1.129](https://code.visualstudio.com/updates/v1_129)（2026-12-24 確認）
- **`/model plan`**（07-23・計画）
  計画だけ、別のモデルにする。
  出典: [CLI の changelog](https://github.com/github/copilot-cli/blob/main/changelog.md)（2026-12-24 確認）
- **コードレビューで skills と MCP**（07-29・精度）
  レビューの決まりを、skills で渡せる。
  出典: [GitHub の changelog](https://github.blog/changelog/2026-07-31-copilot-code-review-agent-skills-and-mcp-now-generally-available/)（2026-12-23 確認）

### 2026-06

- **AI Credits**（06-01・課金）
  使ったトークンとモデルの単価で決まる。
  文脈の長さが、そのまま費用になる。
  出典: [GitHub Docs](https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing)（2026-12-24 確認）
- **premium request の課金が終了**（06-01・課金）〔廃止・非推奨〕
  続くのは、年払いの古い契約の一部だけ。
  出典: [GitHub Docs](https://docs.github.com/en/copilot/reference/copilot-billing/request-based-billing-legacy/what-changed-with-billing)（2026-12-24 確認）
- **セッションの費用の表示**（06-24・トークン）
  どの会話が高いかを見る。
  出典: [VS Code 1.126](https://code.visualstudio.com/updates/v1_126)（2026-12-24 確認）
- **CLI のセッションの上限**（06-30・トークン）
  使う credits を先に決める（30 以上）。
  出典: [CLI の changelog](https://github.com/github/copilot-cli/blob/main/changelog.md)（2026-12-24 確認）

### 2026-05

- **Rubber Duck が GPT でも動く**（05-06・精度）
  GPT で作業中は、Claude が見直す。
  出典: [CLI の changelog](https://github.com/github/copilot-cli/blob/main/changelog.md)（2026-12-24 確認）
- **端末の出力を圧縮（プレビュー）**（05-13・トークン）
  長いログを、そのまま文脈に入れない。
  出典: [VS Code 1.120](https://code.visualstudio.com/updates/v1_120)（2026-12-24 確認）
- **CLI の `/rubber-duck`（試験）**（05-18・精度）
  作業の途中で、別のモデルの批評を頼める。
  06-02 に既定でオンになる。
  出典: [CLI の changelog](https://github.com/github/copilot-cli/blob/main/changelog.md)（2026-12-24 確認）
- **`/chronicle cost-tips`**（05-20・トークン）
  過去の作業から、費用を減らす助言を出す。
  出典: [CLI の changelog](https://github.com/github/copilot-cli/blob/main/changelog.md)（2026-12-24 確認）
- **1M の文脈**（05-28・文脈）
  対応するモデルで選べる。
  出典: [VS Code 1.122](https://code.visualstudio.com/updates/v1_122)（2026-12-24 確認）

### 2026-04

- **CLI の Critic（試験）**（04-04・精度）
  別のモデルが、計画や変更を見直す。
  出典: [CLI の changelog](https://github.com/github/copilot-cli/blob/main/changelog.md)（2026-12-24 確認）
- **従量課金への移行を発表**（04-27・課金）
  6 月から、トークンの量で払う形になる。
  出典: [GitHub の発表](https://github.blog/news-insights/github-copilot-is-moving-to-usage-based-billing/)（2026-12-23 確認）
- **VS Code のトークン効率**（04-29・トークン）
  キャッシュの再利用が 93% を超え、道具の定義は後から読むと報告。
  出典: [VS Code 1.118](https://code.visualstudio.com/updates/v1_118)（2026-12-24 確認）

### 2026-03

- **`/compact`・Explore**（03-04・トークン）
  検索を、速い小さなモデルの別の文脈に任せる。
  出典: [VS Code 1.110](https://code.visualstudio.com/updates/v1_110)（2026-12-24 確認）
- **コードレビューがエージェント型に**（03-05・精度）
  関係するコードを自分で調べて指摘する。
  Pro・Pro+・Business・Enterprise で正式版。
  出典: [GitHub の changelog](https://github.blog/changelog/2026-03-05-copilot-code-review-now-runs-on-an-agentic-architecture/)（2026-12-23 確認）
- **思考の量をモデル選択で指定**（03-25・モデル）
  `thinking.effort` の設定は使われなくなる。
  出典: [VS Code 1.113](https://code.visualstudio.com/updates/v1_113)（2026-12-24 確認）

### 2026-02

- **Skills が正式版・サブエージェントの並列**（02-04・文脈）
  Anthropic のモデルでは、道具の定義も後から読む（tool search）。
  出典: [VS Code 1.109](https://code.visualstudio.com/updates/v1_109)（2026-12-24 確認）
- **Plan が 4 段階に**（02-04・計画）
  調査・確認・設計・詰めの順に進む。
  出典: [VS Code 1.109](https://code.visualstudio.com/updates/v1_109)（2026-12-24 確認）
- **Copilot CLI が正式版**（02-25・道具）
  同じころ、`/research` と `/chronicle` も入る。
  出典: [CLI の changelog](https://github.com/github/copilot-cli/blob/main/changelog.md)・[changelog の一覧](https://github.blog/changelog/label/copilot/)（2026-12-23 確認）

### 2026-01

- **CLI の自動圧縮・`/compact`**（01-02・文脈）
  文脈の 95% で圧縮する。
  出典: [CLI の changelog](https://github.com/github/copilot-cli/blob/main/changelog.md)（2026-12-24 確認）
- **Agent Skills（試験）**（01-08・文脈）
  手順を、必要なときだけ読み込む。
  出典: [VS Code 1.108](https://code.visualstudio.com/updates/v1_108)（2026-12-24 確認）
- **CLI の plan mode・`/review`**（01-20・計画）
  計画とレビューが、CLI にもそろう。
  出典: [CLI の changelog](https://github.com/github/copilot-cli/blob/main/changelog.md)（2026-12-24 確認）

## 2025 年

### 2025-12

- **Auto が正式版（VS Code）**（12-10・モデル）
  有料プランでは、倍率が 10% 引きになる。
  出典: [GitHub の changelog](https://github.blog/changelog/2025-12-10-auto-model-selection-is-generally-available-in-github-copilot-in-visual-studio-code/)（2026-12-23 確認）
- **カスタムエージェントをサブエージェントに（試験）**（12-10・文脈）
  役ごとの別の文脈で動かす。
  Anthropic のモデルでは思考の予算も選べる。
  出典: [VS Code 1.107](https://code.visualstudio.com/updates/v1_107)（2026-12-24 確認）
- **CLI の `/context`**（12-19・文脈）
  文脈の内訳を見る。
  出典: [CLI の changelog](https://github.com/github/copilot-cli/blob/main/changelog.md)（2026-12-24 確認）

### 2025-11

- **Claude Sonnet 3.5 が非推奨**（11-10・モデル）〔廃止・非推奨〕
  モデルの入れ替わりが早くなる。
  出典: [GitHub の changelog](https://github.blog/changelog/2025-11-10-claude-sonnet-3-5-deprecated-claude-haiku-4-5-available-in-copilot-free/)（2026-12-23 確認）
- **Plan agent**（11-12・計画）
  質問で条件を固め、計画を作ってから実装する。
  出典: [VS Code 1.106](https://code.visualstudio.com/updates/v1_106)（2026-12-24 確認）

### 2025-10

- **コードレビューの強化（プレビュー）**（10-28・精度）
  道具を呼び、リポジトリ全体を見て指摘する。
  CodeQL やリンターとの連携は、この時点では予定。
  出典: [GitHub の changelog](https://github.blog/changelog/2025-10-28-new-public-preview-features-in-copilot-code-review-ai-reviews-that-see-the-full-picture/)（2026-12-23 確認）
- **handoffs・Plan agent（Insiders だけ）**（10 月末・日は未確認・計画）
  計画から実装へ、役を渡して進める。
  1.105（10-09）のページに、GitHub Universe での発表として載っている。
  出典: [VS Code 1.105](https://code.visualstudio.com/updates/v1_105)（2026-12-24 確認）

### 2025-09

- **Auto（プレビュー）**（09-11・モデル）
  モデルを自動で選ぶ。
  出典: [VS Code 1.104](https://code.visualstudio.com/updates/v1_104)（2026-12-24 確認）
- **AGENTS.md（試験）**（09-11・文脈）
  道具をまたいで、同じ指示を読む。
  出典: [VS Code 1.104](https://code.visualstudio.com/updates/v1_104)（2026-12-24 確認）
- **Copilot CLI（プレビュー）**（09-25・道具）
  ターミナルで動く。
  coding agent も同じ日に正式版。
  出典: [GitHub の changelog](https://github.blog/changelog/2025-09-25-github-copilot-cli-is-now-in-public-preview/)・[coding agent の正式版](https://github.blog/changelog/2025-09-25-copilot-coding-agent-is-now-generally-available/)（2026-12-23 確認）

### 2025-08

- **GPT-5・GPT-5 mini**（08-07・モデル）
  GPT-5 mini は、少し後の 1.103.1 で加わる（日は未確認）。
  考える量が多いモデルと、軽いモデルを使い分ける。
  出典: [VS Code 1.103](https://code.visualstudio.com/updates/v1_103)（2026-12-24 確認）

### 2025-07

- **指示のファイルを作らせる**（07-09・文脈）
  リポジトリを読ませて書かせる。
  必要なときだけ読む形にもなる。
  MCP は正式版。
  出典: [VS Code 1.102](https://code.visualstudio.com/updates/v1_102)（2026-12-24 確認）

### 2025-06

- **カスタムのチャットモード（プレビュー）**（06-12・計画）
  計画用など、役ごとに指示と道具を分ける。
  出典: [VS Code 1.101](https://code.visualstudio.com/updates/v1_101)（2026-12-24 確認）
- **premium request の適用**（06-18・課金）
  有料プランで、月ごとの premium request の上限が適用される。
  強いモデルほど、1 回の依頼の数え方（倍率）が重い。
  出典: [GitHub の changelog](https://github.blog/changelog/2025-06-18-update-to-github-copilot-consumptive-billing-experience/)（2026-12-23 確認）

### 2025-05

- **会話の要約・キャッシュの最適化**（05-08・トークン）
  長い会話を速く続ける。
  再利用する指示の prompt files も入る。
  出典: [VS Code 1.100](https://code.visualstudio.com/updates/v1_100)（2026-12-24 確認）
- **coding agent（プレビュー）**（05-19・道具）
  issue を渡すと、クラウドで PR まで作る。
  出典: [GitHub の changelog](https://github.blog/changelog/2025-05-19-github-copilot-coding-agent-in-public-preview/)（2026-12-23 確認）

### 2025-04

- **agent mode・MCP**（04-03・道具）〔日は未確認〕
  安定版で使えるようになり、数週間かけて全員に広がる。
  外の道具もつながる。
  出典: [VS Code 1.99](https://code.visualstudio.com/updates/v1_99)（2026-12-24 確認）

### 2025-03

- **`copilot-instructions.md`**（03-05・文脈）〔日は未確認〕
  リポジトリの決まりを、毎回自動で渡す。
  出典: [VS Code 1.98](https://code.visualstudio.com/updates/v1_98)（2026-12-24 確認）

### 2025-02

- **agent mode（試験）**（02-06・道具）〔日は未確認〕
  自分でファイルを探し、コマンドを動かして直す。
  出典: [VS Code 1.97](https://code.visualstudio.com/updates/v1_97)（2026-12-24 確認）

## 2024 年

### 2024-12

- **Copilot Free**（12-18・道具）
  無料で使える枠ができる。
  VS Code では、1.96.1 から使える。
  出典: [VS Code の発表](https://code.visualstudio.com/blogs/2024/12/18/free-github-copilot)・[VS Code 1.96](https://code.visualstudio.com/updates/v1_96)（2026-12-24 確認）

### 2024-10

- **モデルを選ぶ欄**（10-03・モデル）〔日は未確認〕
  o1 の先行利用者が、チャットで切り替える。
  共通の指示のファイルも試験的に入る。
  出典: [VS Code 1.94](https://code.visualstudio.com/updates/v1_94)（2026-12-24 確認）
- **Claude・Gemini・o1 を発表**（10-29・モデル）
  使い分けが前提になる。
  出典: [GitHub の発表](https://github.blog/news-insights/product-news/universe-2024-previews-releases/)（2026-12-23 確認）
- **Copilot Edits・コードレビュー（プレビュー）**（10-29・精度）〔日は未確認〕
  複数のファイルの編集と、push 前のレビュー。
  出典: [VS Code 1.95](https://code.visualstudio.com/updates/v1_95)（2026-12-24 確認）

### 2024-09

- **テストの生成の改善**（09-05・精度）〔日は未確認〕
  今あるテストのファイルを探し、そこに足す。
  出典: [VS Code 1.93](https://code.visualstudio.com/updates/v1_93)（2026-12-24 確認）

### 2024-08

- **Copilot Chat が GPT-4o に**（08-01・モデル）〔日は未確認〕
  チャットのモデルが替わる。
  出典: [VS Code 1.92](https://code.visualstudio.com/updates/v1_92)（2026-12-24 確認）

### 2024-06

- **チャットに文脈を添付**（06-05・文脈）〔日は未確認〕
  シンボルなども選んで渡せる。
  出典: [VS Code 1.90](https://code.visualstudio.com/updates/v1_90)（2026-12-24 確認）

### 2024-02

- **`#file`**（02-01・文脈）〔日は未確認〕
  渡すファイルを、チャットで名指しする。
  出典: [VS Code 1.86](https://code.visualstudio.com/updates/v1_86)（2026-12-24 確認）

## 載せていない月

2024-03〜05・2024-07・2024-11・2025-01 は、このテーマに関わる大きな変化を、VS Code のリリースノートで見つけられなかった。
