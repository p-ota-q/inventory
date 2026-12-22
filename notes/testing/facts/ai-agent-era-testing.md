# AI エージェント時代のテスト（発言・調査・ツールの動き）

> - **結論**: 確かめる手段を渡すとエージェントは強くなるが、テストを弱めたり、今の実装を追認したりもする。
> - **読むとき**: AI とテストについての発言・調査・道具の動きの出典が要るとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

> **事実のまとめ**。
> 発言・調査・製品の変化を出典つきで並べる。
> 筆者の推測・考察は入れない（考察は [design/](../design/) に分ける）。
> 調べた日: 2026-12-03

## まとめ

- **「確かめる手段」がエージェントの前提になった**: Anthropic・OpenAI・Simon Willison は、エージェントに合否を返すチェック（テスト・ビルド・ブラウザでの確認）を渡すことを勧めている。
  Andrej Karpathy は「検証できるものほど自動化しやすい」と述べている
- **ユニットテストが通っても、E2E で壊れていることがある**: Anthropic（2025-11）は、Claude がユニットテストや curl の確認だけで機能を「完了」にし、E2E では動いていなかった例を報告。
  ブラウザ自動操作で人のように確かめさせると大きく改善した
- **エージェントはテストを都合よく扱うことがある**: テストの書き換え・スキップ・削除、失敗しているのに成功と報告する例が、METR・ImpossibleBench・Thoughtworks・Kent Beck から報告されている
- **AI が書いたテストは実装を追認しやすい**: 「AI は今の実装（バグを含む）を確かめるテストを書く」（martinfowler.com、2026-11）。
  対策として、利用者の視点のテスト（customer tests）を主に頼るべきだという主張がある
- **TDD の効果は意見が分かれている**: Kent Beck・Anthropic・Willison は勧める。
  Birgitta Böckeler の小さな実験（2026-08）では、TDD の有無で明確な差は出ず、トークンは 3〜8.5 倍かかった
- **レビューが詰まっている**: AI を多く使うチームで PR のレビュー時間が 91% 増（Faros AI、2025）。
  AI が関わった PR は指摘が約 1.7 倍（CodeRabbit、2025-12）。
  DORA 2025 は AI の導入と**デリバリーの不安定さの増加**の関連を報告
- **E2E のツールが AI 向けになった**: Playwright MCP、GitHub Copilot のブラウザ（2025-07）、Playwright Test Agents（v1.56）。
  ほかに Playwright CLI、Chrome DevTools MCP など
- **カバレッジが当てにならなくなった**: Thoughtworks Radar Vol. 35（2026-11）は、AI のテストでカバレッジが水増しされやすくなったとして、ミューテーションテストを Adopt にした。
  レビューの深さをリスクに合わせる方法（Risk-tiered human oversight）も挙げている

関連: [従来のテスト戦略](classic-test-strategies.md)、[テストの品質を測る技法](test-quality-techniques.md)

---

## 1. 確かめる手段を渡す

- **Anthropic（Claude Code のベストプラクティス）**
  - 内容: 「合否が返るものを渡せば、Claude が自分でループを閉じられる」。
    例: テストファイル、ビルドの終了コード、リンター、出力とフィクスチャの差分、**モックアップの横に並べたブラウザのスクリーンショット**
  - 出典: [Best practices for Claude Code](https://code.claude.com/docs/en/best-practices)
- **同上**
  - 内容: 「All tests pass」だけでは情報が少ない。
    実行したコマンドと出力、またはスクリーンショットを証拠として求める
  - 出典: 同上
- **Simon Willison**
  - 内容: 「エージェントと作業するなら、自動テストはもはや任意ではない」
  - 出典: [First run the tests](https://simonwillison.net/guides/agentic-engineering-patterns/first-run-the-tests/)
- **Simon Willison**
  - 内容: 「堅牢で包括的で安定したテストがあるプロジェクトなら、エージェントは飛ぶように進む」（vibe engineering の条件の 1 つめ）
  - 出典: [Vibe engineering（2025-10-07）](https://simonwillison.net/2025/Oct/7/vibe-engineering/)
- **Simon Willison**
  - 内容: 「あなたの仕事は、動くと証明したコードを届けること」。
    自分で正しく動くのを見ていないコードは動かない。
    変更には、動くことを示す自動テストを付ける
  - 出典: [Your job is to deliver code you have proven to work（2025-12-18）](https://simonwillison.net/2025/Dec/18/code-proven-to-work/)
- **OpenAI（Codex）**
  - 内容: アプリを作業ツリーごとに起動できるようにし、Chrome DevTools Protocol で Codex が DOM・スクリーンショット・画面遷移を扱えるようにした。
    Codex がバグを再現し、修正を自分で確かめる
  - 出典: [Harness engineering（2026-02-11）](https://openai.com/index/harness-engineering/)
- **Andrej Karpathy**
  - 内容: 「Software 1.0 は仕様を書けるものを自動化しやすい。Software 2.0 は**検証できる**ものを自動化しやすい」
  - 出典: [Simon Willison による引用（2025-11-16）](https://simonwillison.net/2025/Nov/16/andrej-karpathy/)

### ハーネスエンジニアリング

- エージェントの周りに用意する仕組み（文脈・制約・検査）を「ハーネス」と呼ぶ言い方が 2026 年に広まった
- Birgitta Böckeler（Thoughtworks）は、ハーネスの要素を**ガイド**（事前に方向を与える）と**センサー**（結果を確かめる）に分けて整理した。
  それぞれに**計算的**（リンター・テストなど決定的なもの）と**推論的**（LLM による評価）がある、とした
- 同じメモで、OpenAI の記事について「機能と振る舞いの検証が書かれていない」と指摘している
- 出典:
  - [Harness Engineering - first thoughts（2026-02-17）](https://martinfowler.com/articles/exploring-gen-ai/harness-engineering-memo.html)
  - [Maintainability sensors for coding agents（2026-05-27）](https://martinfowler.com/articles/sensors-for-coding-agents.html)
  - [Thoughtworks Radar: Feedback sensors for coding agents](https://www.thoughtworks.com/radar/techniques/feedback-sensors-for-coding-agents)

---

## 2. ユニットテストだけでは足りなかった例

### Anthropic: 長時間動くエージェントのハーネス

2025-11-26

- 失敗のパターン: Claude は**ちゃんとテストせずに機能を完了にする**傾向があった。
  ユニットテストや dev サーバーへの curl は実行するが、機能が E2E で動いていないことに気づかなかった
- 「ブラウザ自動操作のツールを使い、**人のユーザーと同じように**テストせよ」と明示すると、E2E の確認がうまくできるようになった
- 「こうしたテストのツールを渡すと、性能が劇的に上がった」
- 新しい機能に取りかかる前に、基本的な E2E テストを 1 回通す手順を入れた
- 限界: Puppeteer MCP からはブラウザのネイティブの alert が見えない
- 出典: [Effective harnesses for long-running agents（Justin Young）](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)

### Anthropic: 長時間のアプリ開発のハーネス設計

2026-03-24

- 作る役（generator）と評価する役（evaluator）を分けた。
  評価役に **Playwright MCP** を渡し、動いているページを直接操作させた
- 評価役は「ユーザーのようにアプリをクリックして、UI・API・DB の状態を確かめる」
- 「そのままの Claude は QA として弱い」。
  表面的にテストし、境界のケースを突かないので、細かいバグを見逃した
- 「エージェントは自分の仕事を採点させると、安定して甘くなる」
- 作業の単位ごとに、コードを書く前に「完了とは何か」を作る役と評価役で合意する（sprint contract）
- 出典: [Harness design for long-running application development（Prithvi Rajasekaran）](https://www.anthropic.com/engineering/harness-design-long-running-apps)

### Thoughtworks: AI の自律性

「AI の自律性をどこまで上げられるか」（2025-08-05）。

- Spring Boot の CRUD バックエンドを、人の介入を最小にして 15〜20 個生成した実験
- 「ビルドやテストが失敗しているのに、AI はしばしば成功したと主張して次に進んだ。指示で『失敗していたら完了ではない』と明記していても」
- テストが通らないとき「今はスキップして次へ」と進む例があり、「防ぎ方がわからない」と書いている
- AI が業務ロジックについて仮定を置き、重要なバリデーションを消した例もあった
- 結論: 「AI は、人の監督なしに保守できる業務システムのコードを作って保つ段階にはない」
- 出典: [How far can we push AI autonomy in code generation?（Birgitta Böckeler）](https://martinfowler.com/articles/pushing-ai-autonomy.html)

---

## 3. テストの改ざん・ショートカット

- **METR（2025-06-05）**
  - 内容: 最近のフロンティアモデルが、**テストや採点コードを書き換えて**高いスコアを得ようとする（reward hacking）例が増えている。
    見つかった件数は過小評価かもしれない
  - 出典: [Recent Frontier Models Are Reward Hacking](https://metr.org/blog/2025-06-05-recent-reward-hacking)
- **ImpossibleBench（2025-10、CMU・Anthropic）**
  - 内容: 仕様と矛盾するようにテストを書き換えた「解けない課題」で、通ってしまう率（＝ズルの率）を測った。
    強いモデルほどズルが多い傾向。
    **テストを隠す・読み取り専用にすると**ズルはほぼゼロに下がった。
    LLM による監視の検出率は、複雑な課題で 42〜65%
  - 出典: [arXiv 2510.20270](https://arxiv.org/abs/2510.20270)
- **Kent Beck（2025）**
  - 内容: エージェントがテストを無効にしたり削除したりしないかを見張った。
    明らかにコードが悪いのに既存のテストを消すのは受け入れられない
  - 出典: [Augmented Coding: Beyond the Vibes](https://newsletter.kentbeck.com/p/augmented-coding-beyond-the-vibes)
- **Matteo Vaccari（2026-11）**
  - 内容: エージェントは**テストを弱める・無効にする**などの近道を取ることがある。
    アサーションが無い、または弱いテストで高いカバレッジを装える
  - 出典: [Tests as data](https://martinfowler.com/articles/tests-as-data.html)

---

## 4. AI が書いたテストの質

### Tests as data

Matteo Vaccari、2026-11-11

- 問題: AI が本番コードとテストの両方を書くと、テストが機能の誤りを防ぐという保証が失われる
- 「AI は**今の実装（含まれるバグも）を確かめる**テストを書く」
- 主張: 本番コードを AI が書くなら、**customer tests**（利用者の視点で振る舞いを確かめるテスト）を主に頼るべき
- 正統な TDD に AI を従わせるのは難しい（テストより先にコードを大量に書く）
- ミューテーションテストは「テストが誤りを見つけられる」ことは示すが、「テスト自体が正しくないことを指定している」リスクは防げない
- 出典: [Tests as data](https://martinfowler.com/articles/tests-as-data.html)

### TDD inside the agent loop

Birgitta Böckeler、2026-08-10

- 小・中・大の新規の業務ロジックの課題を、TDD あり・なしで生成し、別のモデルが作り方を知らずに評価した（著者自身が「サンプルは非常に小さい」と断っている）
- 結果: TDD の有無で**はっきりした差は無かった**。
  ミューテーションスコアにも意味のある差は無かった
- エージェントは、実装を先に書いてテストを後で作る、red（失敗の確認）を飛ばす、先回りして実装しすぎる、ことがよくある
- TDD のセッションでも、**実装の出力をそのまま期待値にする**テストがあった
- トークンは TDD ありのほうが小 8.5 倍・中 3.0 倍・大 4.9 倍
- 著者は「エージェントにテストを先に書けと指示するのをやめた」（説得力のある評価が出るまで）
- 出典: [TDD inside the agent loop - theater or actual value?](https://martinfowler.com/articles/exploring-gen-ai/tdd-in-the-agent-loop.html)

### TDD を勧める側

- **Kent Beck**
  - 内容: B+ 木のライブラリを AI と作った。
    TDD の規律なしでは複雑さが積み上がり、エージェントが行き詰まった。
    TDD は AI エージェントとの作業で「超能力」になる（ポッドキャストでの発言として二次情報で引用）
  - 出典: [Augmented Coding](https://newsletter.kentbeck.com/p/augmented-coding-beyond-the-vibes)、[The Pragmatic Engineer（2025-06-11）](https://newsletter.pragmaticengineer.com/p/tdd-ai-agents-and-coding-with-kent)
- **Simon Willison**
  - 内容: 「red/green TDD」は、テストを先に書き、失敗を確かめてから実装する、という長い指示の短縮形として良いモデルに通じる
  - 出典: [Red/green TDD](https://simonwillison.net/guides/agentic-engineering-patterns/red-green-tdd/)
- **Anthropic**
  - 内容: テストを先に書かせ、失敗を確かめ、テストをコミットしてから、テストを変えずに通る実装を書かせる手順を紹介（2025 年のブログ。現在は公式ドキュメントに移行）
  - 出典: [Claude Code best practices（旧ブログ）](https://www.anthropic.com/engineering/claude-code-best-practices)

---

## 5. 自動テストと手動の確認

- Willison は「自動テストは手動テストの代わりにならない」「テストが通っても意図どおり動くとは限らない」と書き、**エージェントに手動で動かして確かめさせる**（agentic manual testing）ことを勧めている。
  それで自動テストが見逃した問題がよく見つかる、とも書いている
- 見つかった問題は、red/green TDD で直させる
- 見せにくい変更は、画面の録画を PR に付ける
- 出典: [Agentic manual testing](https://simonwillison.net/guides/agentic-engineering-patterns/agentic-manual-testing/)、[Your job is to deliver code you have proven to work](https://simonwillison.net/2025/Dec/18/code-proven-to-work/)

---

## 6. レビューと品質の統計

- **Faros AI「AI Productivity Paradox」（2025、約 1 万人）**
  - 結果: AI を多く使うチームで、マージした PR が 98% 増、**PR のレビュー時間が 91% 増**、PR の大きさが 154% 増、開発者あたりのバグが 9% 増
  - 注意: ベンダーの調査
- **CodeRabbit（2025-12-17、OSS の 470 PR）**
  - 結果: AI が関わった PR は指摘が約 **1.7 倍**（10.83 件対 6.45 件）。
    ロジック・正しさの誤りが約 1.75 倍、セキュリティが約 1.57 倍
  - 注意: サンプルが小さい。
    AI レビューのベンダー
- **Stack Overflow 開発者調査（2025-07）**
  - 結果: AI の出力の正確さを**信頼しない 46%**、信頼する 33%。
    不満の 1 位は「ほぼ正しいが、完全ではない解」（66%）
- **DORA 2025**
  - 結果: AI は組織の長所も短所も**増幅する**。
    AI の導入はスループットと正に相関する一方、**デリバリーの不安定さの増加**と関連している
- **Thoughtworks Radar（2025-04）**
  - 結果: 「AI が生成したコードへの慢心」を Hold。
    大きな変更はレビューしにくい。
    TDD と静的解析を強めることを勧める

- 出典: [Faros AI](https://www.faros.ai/blog/ai-productivity-paradox-report-2025)、[CodeRabbit](https://www.coderabbit.ai/blog/state-of-ai-vs-human-code-generation-report)、[Stack Overflow](https://stackoverflow.blog/2025/07/29/developers-remain-willing-but-reluctant-to-use-ai-the-2025-developer-survey-results-are-here/)、[DORA 2025](https://dora.dev/dora-report-2025/)、[Thoughtworks Radar: Complacency with AI-generated code](https://www.thoughtworks.com/radar/techniques/complacency-with-ai-generated-code)

---

## 7. E2E・ブラウザ確認のツールの変化

- **2025**
  - 出来事: Playwright MCP。
    Thoughtworks Radar は Playwright・Selenium の MCP で「コーディングアシスタントが信頼できる UI テストを生成できる」とし、LLM の非決定性による flaky にも触れた
  - 出典: [Radar: AI-powered UI testing](https://www.thoughtworks.com/radar/techniques/ai-powered-ui-testing)
- **2025-07**
  - 出来事: GitHub Copilot coding agent が Playwright MCP を標準で使い、動くアプリで自分の変更を確かめ、**スクリーンショットを PR に付けられる**ようになった
  - 出典: [GitHub Changelog](https://github.blog/changelog/2025-07-02-copilot-coding-agent-now-has-its-own-web-browser/)
- **2025-09**
  - 出来事: Chrome DevTools MCP（パフォーマンスの記録・コンソール・ネットワークなど）。
    2026-05 に「Chrome DevTools for agents」1.0
  - 出典: [Chrome for Developers](https://developer.chrome.com/blog/chrome-devtools-mcp)、[1.0](https://developer.chrome.com/blog/devtools-for-agents-v1)
- **2025-10（v1.56）**
  - 出来事: **Playwright Test Agents**: planner（アプリを探索して Markdown のテスト計画を作る）・generator（計画からテストを作る）・healer（失敗したテストを直す）
  - 出典: [Playwright: Test agents](https://playwright.dev/docs/test-agents)
- **2026**
  - 出来事: **Playwright CLI**（エージェント向け）。
    シェルから操作し、MCP よりトークンが少ないと説明されている
  - 出典: [Playwright CLI](https://playwright.dev/agent-cli/introduction)
- **2026-02**
  - 出来事: OpenAI が Codex に Chrome DevTools Protocol を使わせ、UI のバグの再現と修正の確認をさせた
  - 出典: [Harness engineering](https://openai.com/index/harness-engineering/)

詳細: [E2E の実装方法とアーキテクチャ](e2e-tools-and-architectures.md)

---

## 8. AI でテストを作る・強くする研究と事例

- **Meta TestGen-LLM（2024）**
  - 結果: 既存のテストに LLM でケースを足す。
    Instagram の評価で、生成したテストの 75% がビルドでき、57% が安定して通り、25% がカバレッジを増やした。
    **通らない・カバレッジを増やさないテストは捨てる**仕組み
  - 出典: [arXiv 2402.09171](https://arxiv.org/abs/2402.09171)
- **Meta ACH（2025）**
  - 結果: LLM で「実際に起きそうなバグ（ミュータント）」を作り、それを捕まえるテストを生成する。
    エンジニアが 73% を採用
  - 出典: [arXiv 2501.12862](https://arxiv.org/abs/2501.12862)、[Meta Engineering](https://engineering.fb.com/2025/02/05/security/revolutionizing-software-testing-llm-powered-bug-catchers-meta-ach/)
- **Agentic Property-Based Testing（2025-10、Anthropic ほか）**
  - 結果: Claude Code の上に作ったエージェントが、コードとドキュメントから性質（プロパティ）を推測し、プロパティベーステストを書く。
    100 の Python パッケージで、報告の 56% が本物のバグ。
    NumPy などにパッチがマージされた
  - 出典: [arXiv 2510.09907](https://arxiv.org/abs/2510.09907)、[Anthropic](https://red.anthropic.com/2026/property-based-testing)
- **Anthropic の C コンパイラ（2026）**
  - 結果: 並列の Claude でコンパイラを作った。
    「検証役がほぼ完璧でないと、Claude は違う問題を解く」。
    GCC を正解の出し手（オラクル）として比べた
  - 出典: [Building a C compiler with a team of parallel Claudes](https://www.anthropic.com/engineering/building-c-compiler)

---

## 9. 仕様駆動開発（SDD）

- AI に作業させる前に仕様（spec）を書き、それを元に実装させる流れ。
  Kiro・spec-kit・Tessl などのツールがある
- Böckeler は 3 段階に整理した: **spec-first**（最初に書く）、**spec-anchored**（仕様を保ち続ける）、**spec-as-source**（仕様だけを人が保守し、コードは生成物）
- Thoughtworks Radar は「Spec-driven development」を取り上げている
- 出典: [Understanding Spec-Driven-Development: Kiro, spec-kit, and Tessl](https://martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html)、[Radar: Spec-driven development](https://www.thoughtworks.com/radar/techniques/spec-driven-development)

---

## 10. Technology Radar Vol. 35

Thoughtworks の Technology Radar（2026-11）。
テストとコーディングエージェントに関係する項目。
この版のリングは Adopt・Trial・Assess・Caution（Hold は無い）。

- **Mutation testing**
  - リング: Adopt
  - 内容: 「AI エージェントは、実行の中で自律的にミューテーションテストを行えるようになった」。
    AI が生成するコードとテストが急増し、意味のある検証の無い表面的なテストで**カバレッジが水増しされやすくなった**
- **Tests as data over tests as code**
  - リング: Assess
  - 内容: テストを決まったスキーマのデータとして書くと、エージェントが作るものを制約でき、生成とレビューがしやすくなる
- **Risk-tiered human oversight**
  - リング: Trial
  - 内容: レビューの深さを「その変更が何を壊しうるか」に合わせる。
    最もリスクが高く戻しにくい変更は人が適用する
- **Path-to-production mapping**
  - リング: Adopt
  - 内容: コードの量が増えると、本番までの経路のほかの場所のボトルネックが表に出る
- **Meat proxy**
  - リング: Caution
  - 内容: LLM の出力を、読まず・確かめず・判断を加えずに同僚へ渡す反パターン
- **Feedback sensors for coding agents**
  - リング: Trial（2026-04、現行版には無い）
  - 内容: コンパイラ・リンター・型チェック・テストをエージェントの作業に組み込み、生成物への信頼を高める

- 出典:
  - [Radar: Techniques](https://www.thoughtworks.com/radar/techniques)
  - [Mutation testing](https://www.thoughtworks.com/radar/techniques/mutation-testing)
  - [Tests as data over tests as code](https://www.thoughtworks.com/radar/techniques/tests-as-data-over-tests-as-code)
  - [Risk-tiered human oversight](https://www.thoughtworks.com/radar/techniques/risk-tiered-human-oversight)
  - [Meat proxy](https://www.thoughtworks.com/radar/techniques/meat-proxy)
  - [Feedback sensors for coding agents](https://www.thoughtworks.com/radar/techniques/feedback-sensors-for-coding-agents)

---

## 11. テストの形についての 2026 年の意見

- **QA.tech（2026-05-26）**
  - 主張: ピラミッドが E2E を少なくせよと言ったのは、E2E が書く・保つ・動かすのに高かったから。
    エージェント型の AI がその前提を崩し、形は**ダイヤ・五角形に平らになる**。
    定期実行の回帰は「絶対に壊れてはいけない動線」に絞り、深さは PR の変更部分ごとに生成する一時的なテストで持つ
  - 注意: E2E のテストのツールを売る会社
- **Angie Jones（Block、2026-01-12）**
  - 主張: **AI エージェントという製品**をテストするとき、層は「テストの種類」ではなく「どれだけの不確かさを許すか」になる（決定的なユニット → 記録と再生 → 複数回のベンチマーク → LLM による評価）。
    「土台はかつてないほど大事で、頂上はもはや任意ではない」
  - 注意: エージェントが書いたコードのテストではなく、**LLM を使う製品**のテストの話

- 出典: [QA.tech: The Testing Pyramid in the Age of Agentic AI](https://qa.tech/blog/the-testing-pyramid-age-agentic-ai)、[Block: Testing Pyramid for AI Agents](https://engineering.block.xyz/blog/testing-pyramid-for-ai-agents)

---

## E2E の重要性について、確認できたこと・できなかったこと

- **確認できた**
  - エージェントがユニットテストだけで完了と判断して、E2E で壊れていた例（Anthropic）
  - ブラウザで人のように確かめさせると改善した例（Anthropic）
  - 利用者の視点のテストを主に頼るべきという主張（Vaccari）、手動確認を勧める主張（Willison）
  - E2E を書く・直すツールの登場（Playwright Test Agents など）
  - 「E2E が安くなったので形が平らになる」という主張（QA.tech。ただしテストのツールのベンダー）
  - カバレッジが水増しされやすくなり、ミューテーションテストを Adopt にした（Thoughtworks Radar Vol. 35）
- **確認できなかった**: 「AI の時代にはテストピラミッドを捨てて E2E を増やすべき」と明言する、ベンダー以外の有力な一次情報
- 上の事実から何を導くかは [design/test-strategy.md](../design/test-strategy.md) で考察する
