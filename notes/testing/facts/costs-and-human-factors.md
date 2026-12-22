# テストのコストと人の側面（料金・保守・学習・認知負荷）

> - **結論**: GitHub Actions は公開リポジトリなら無料で、macOS は Linux の約 10 倍（2026-12-04 の時点）。
> - **読むとき**: CI の料金と、保守・学習・認知負荷の調査の数字が要るとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

> **事実のまとめ**。
> CI のランナーやクラウドの端末の料金、テストの保守のコスト、開発者の認知負荷と学習についての調査を、出典つきで並べる。
> どう設計に生かすかの考察は [design/cost-and-cognitive-load.md](../design/cost-and-cognitive-load.md) に分ける。
> 調べた日: 2026-12-04。
> 料金は変わるので、使う前に公式の料金表で確かめる

## まとめ

- **ランナーの料金**: GitHub Actions の標準ランナーは 1 分あたり Linux **$0.006**・Windows **$0.010**・macOS **$0.062**（2026-01 に値下げ）。
  **公開リポジトリの標準ランナーとセルフホストは無料**。
  macOS は Linux の約 10 倍
- **クラウドの端末・ブラウザ**: Firebase Test Lab は仮想端末 **$1/時**・実機 **$5/時**（無料枠あり）。
  Azure の Playwright Workspaces は、クラウドのブラウザを使った時間（秒単位）で課金
- **保守のコスト**
  - 企業の技術リーダーの 70% が、テストを最新に保つことを「コードを書くより重い」と答えた（CloudBees 2026、ベンダーの調査）
  - flaky なテストへの対応は、ある産業事例で**開発者の時間の 2.5% 以上**。
    一方で、**自動の再実行のコストは無視できるほど小さかった**
- **AI のトークン**: TDD の進め方だとトークンが 3〜8.5 倍（Böckeler の小さな実験）。
  並列の Claude による C コンパイラは約 2,000 セッションで約 $20,000（Anthropic）
- **認知負荷**: 開発者体験（DevEx）の研究は、生産性に効く要素を**フィードバックループ・認知負荷・フロー**の 3 つにまとめた。
  Team Topologies は認知負荷を内在的・外在的・本質的に分け、**外在的な負荷**（道具・環境・手順）を減らすことを勧める
- **学習と AI**
  - AI を使って新しいライブラリを学んだ群は、理解度テストが 17% 低かった。
    差はデバッグの問題で最大（Anthropic 2026）
  - 経験のある開発者が AI を使うと 19% 遅くなったが、本人は 20% 速くなったと感じていた（METR 2025）

関連: [テスト環境](test-environments.md)、[AI エージェント時代のテスト](ai-agent-era-testing.md)

---

## 1. CI のランナーの料金

### GitHub Actions

GitHub ホストのランナー

| ランナー | 1 分あたり（USD） |
|---|---|
| Linux 1 コア（x64） | 0.002 |
| **Linux 2 コア（x64）** | **0.006** |
| Linux 2 コア（arm64） | 0.005 |
| **Windows 2 コア** | **0.010** |
| **macOS（3〜4 コア、M1 か Intel）** | **0.062** |
| Linux 4 コア（大きいランナー） | 0.012 |
| Linux 8 コア（大きいランナー） | 0.022 |
| Linux 4 コア ＋ GPU | 0.052 |

- **値下げ**: 2026-01-01 から、ホストのランナーが最大 39% 値下げ
- **切り上げ**: ジョブごとに、1 分未満は 1 分に切り上げる
- **無料で使える分（非公開のリポジトリ）**: **金額で決まる**。
  Free・Free for organizations は月 $12、Pro・Team は月 $18、Enterprise Cloud は月 $300（$300 は Linux の標準ランナーで 50,000 分）
- **無料のもの**: **公開リポジトリの標準ランナー**、**セルフホストのランナー**。
  大きいランナーは公開リポジトリでも有料
- **大きいランナー**: Team か Enterprise Cloud の組織だけ
- **セルフホストへの課金**: 1 分 $0.002 の課金を 2026-03 から始める予定だったが、**延期**（見直し中）
- **保存**: 成果物は Free 500 MB・Team 2 GB まで含む。
  超えた分は月 $0.25/GB。
  キャッシュはリポジトリごとに 10 GB まで含む

- 出典: [Actions runner pricing](https://docs.github.com/en/billing/reference/actions-runner-pricing)、[GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)、[値下げの告知（2026-01-01）](https://github.blog/changelog/2026-01-01-reduced-pricing-for-github-hosted-runners-usage/)、[料金の変更と延期（2025-12-16）](https://github.blog/changelog/2025-12-16-coming-soon-simpler-pricing-and-a-better-experience-for-github-actions/)

### Azure Pipelines

| 項目 | 内容 |
|---|---|
| Microsoft ホスト | 1 本の並列ジョブを月 1,800 分まで無料。追加は **1 本 月 $40**（分は無制限） |
| セルフホスト | 1 本は無料（分は無制限）。追加は 1 本 月 $15 |
| 注意 | 新しい組織の一部では、無料の並列ジョブの付与が一時的に止まっている、とドキュメントにある |

- **分単位ではなく「同時に動かせる本数」で払う**。
  E2E をシャーディングで並列にするほど、本数が要る
- 出典: [Azure DevOps の料金](https://azure.microsoft.com/pricing/details/devops/azure-devops-services/)、[Parallel jobs](https://learn.microsoft.com/azure/devops/pipelines/licensing/concurrent-jobs)

### AWS CodeBuild

| 項目 | 内容 |
|---|---|
| general1.small（Linux、2 vCPU・3 GB） | 1 分 $0.005 |
| 無料枠 | general1.small か arm1.small で月 100 分（12 か月で終わらない） |
| 切り上げ | 1 分単位で切り上げ |

- 出典: [AWS CodeBuild pricing](https://aws.amazon.com/codebuild/pricing/)

---

## 2. クラウドの端末・ブラウザ

### Firebase Test Lab（Android の端末）

- **Spark（無料）**: 1 日に合計 15 回まで（仮想端末 10 回・実機 5 回）
- **Blaze（従量）**: 1 日に仮想端末 60 分・実機 30 分まで無料。
  超えた分は**仮想端末 1 台 1 時間 $1、実機 1 台 1 時間 $5**
- **課金の単位**: テストを実行した時間だけ。
  1 分単位で切り上げ
- **注意**: 予算のアラートは使用を止めない

- 出典: [Test Lab: Usage levels, quotas, and pricing](https://firebase.google.com/docs/test-lab/usage-quotas-pricing)

### Playwright Workspaces

Azure App Testing の Playwright Workspaces。

- クラウドのブラウザを使った時間（**テスト分**）で課金。
  秒単位で計る（例: 平均 12 秒のテスト 50 本で 10 テスト分）
- Linux と Windows のブラウザで単価が違う。
  30 日・100 テスト分の無料試用がある
- 単価は料金ページで確かめる（地域・契約で変わる）
- 出典: [Azure App Testing の料金](https://azure.microsoft.com/pricing/details/app-testing/)、[無料で試す](https://learn.microsoft.com/azure/app-testing/playwright-workspaces/how-to-try-playwright-workspaces-free)

---

## 3. AI のトークンのコスト

- **TDD の進め方**
  - 内容: TDD ありのほうがターンとツールの呼び出しが多く、トークンが小 8.5 倍・中 3.0 倍・大 4.9 倍（小さなサンプル。著者は「実際の金額の差は大きく見積もりすぎかもしれない」と書いている）
  - 出典: [Böckeler 2026](https://martinfowler.com/articles/exploring-gen-ai/tdd-in-the-agent-loop.html)
- **長い自律作業**
  - 内容: 並列の Claude で C コンパイラを作り、約 2,000 セッション・API の費用は約 $20,000
  - 出典: [Anthropic](https://www.anthropic.com/engineering/building-c-compiler)
- **ブラウザの操作の道具**
  - 内容: Playwright の公式は、CLI は MCP より**トークンが少ない**と説明している。
    ただし同じ課題で測って「ほぼ同じだった」という測定もある
  - 出典: [Playwright CLI](https://playwright.dev/agent-cli/introduction)、[Checkly](https://www.checklyhq.com/blog/mcp-vs-cli-token-efficiency/)

---

## 4. 保守のコスト

### テストを保つ負担

- **CloudBees「State of Code Abundance」（2026-05、企業の技術リーダー 213 人）**
  - 結果: **70%** が、テストを最新に保つことを「コードを書くより重い」と答えた。
    81% が AI の生成コードに関係する本番の問題が増えたと答えた
  - 注意: ソフトウェアの提供のための製品を売るベンダーの調査。
    自己申告
- **Faros AI（2025）**
  - 結果: AI を多く使うチームで PR のレビュー時間が 91% 増
  - 注意: ベンダーの調査

- 出典: [CloudBees のプレスリリース](https://www.cloudbees.com/newsroom/enterprise-technology-leaders-report-production-failures-from-ai-generated-code)、[The Register](https://www.theregister.com/ai-ml/2026/05/20/ai-code-boom-drives-production-failures-higher-spending/5243787)、[Faros AI](https://www.faros.ai/blog/ai-productivity-paradox-report-2025)

### flaky なテストのコスト

- **産業事例（ICST 2024、開発者 30 人・100 万行・5 年分の CI の記録と作業時間）**:
  flaky なテストに使った時間は**開発者の生産的な時間の 2.5% 以上**（失敗の調査 1.1%・修理 1.3%・監視の道具づくり 0.1%）。
  **自動の再実行は 1 回 0.02 セント**で、無視できるほど安い。
  この結果から、**調査と修理より自動の再実行に力を移す**と決めた
- **Google（2016）**: テスト実行の約 1.5% が flaky な結果
- **開発者への調査（ICST 2022）**: flaky なテストの影響で深刻なのは、**信頼を失うこと**と**開発者の時間の無駄**。
  再実行の計算資源の無駄より重く見られていた

- 出典:
  - [Cost of Flaky Tests in Continuous Integration: An Industrial Case Study](https://portal.fis.tum.de/en/publications/cost-of-flaky-tests-in-continuous-integration-an-industrial-case-/)
  - [Google Testing Blog](https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html)
  - [A Survey on How Test Flakiness Affects Developers（arXiv 2203.00483）](https://arxiv.org/abs/2203.00483)

---

## 5. 認知負荷

### DevEx の 3 つの要素

Noda・Storey・Forsgren・Greiler、2023

| 要素 | 内容 | 改善の例として挙げられていること |
|---|---|---|
| フィードバックループ | 開発者の行動への応答の速さと質。遅いと集中が切れ、待つか別の作業に移る | ビルドとテストを速くする。レビューの返事を速くする |
| 認知負荷 | 作業に要る頭の負担。課題の難しさや、知らないコードを学ぶ手間で増える | 開発の手順の不要な障害を取り除く |
| フロー | 集中して没頭できる状態。割り込みと遅れで妨げられる | 自律・明確な目標 |

- 続く研究「DevEx in Action」は、開発者体験が良いと生産性・学習・革新が高いと報告している
- 出典: [DevEx: What Actually Drives Productivity（ACM Queue）](https://queue.acm.org/detail.cfm?id=3595878)、[DevEx in Action（CACM）](https://cacm.acm.org/practice/devex-in-action)

### Team Topologies の認知負荷

| 種類 | 意味 | 例 |
|---|---|---|
| 内在的（intrinsic） | 仕事が本来求める技能・技術 | Java のクラスの書き方 |
| 外在的（extraneous） | 届けるための仕組み（道具・環境・手順） | アプリのデプロイのしかたを調べる |
| 本質的（germane） | 価値を生む領域の思考 | 銀行の送金の仕組みを理解する |

- 目標は**外在的な負荷を減らし**、本質的な負荷に余地を残すこと。
  チームが扱えるサービスの大きさを、認知負荷で制限する
- 認知負荷の正確な測り方は無く、相対的に比べるしかない（著者の発言）
- 元は John Sweller の認知負荷理論
- 出典: [Team Cognitive Load（IT Revolution）](https://itrevolution.com/articles/cognitive-load/)、[InfoQ のインタビュー（2019）](https://www.infoq.com/news/2019/07/team-topologies-cognitive-loa)、[Fowler: TeamTopologies](https://martinfowler.com/bliki/TeamTopologies.html)

---

## 6. 学習と AI

- **Anthropic（2026-01-29、ソフトウェアエンジニア 52 人の無作為化比較試験）**
  - 結果: 新しい Python のライブラリ（Trio）を学ぶとき、AI を使った群は理解度テストが **17% 低かった**。
    差は**デバッグの問題で最大**。
    速さの向上は統計的に有意でなかった。
    AI に生成させたあと**追加の質問で理解を深めた人**は点が高かった
  - 注意: 小さく短期の試験。
    1 つの言語とライブラリ
- **METR（2025-07、経験のある OSS 開発者 16 人・246 課題）**
  - 結果: AI を使うと完了までの時間が **19% 増えた**。
    本人たちは事前に 24% 速くなると予想し、事後も **20% 速くなったと感じていた**
  - 注意: 2025 年初めの AI での結果。
    著者は「多くの開発者で AI が速さを生まない」とは考えていないと書いている
- **State of JavaScript 2025（約 1.3 万人）**
  - 結果: Vitest と Playwright は、使ったことがある人の割合がそれぞれ 14 ポイント増え、全ツールで最大の伸び
  - 注意: 日本語の報道による

- 出典:
  - [Anthropic: How AI assistance impacts the formation of coding skills](https://www.anthropic.com/research/AI-assistance-coding-skills)
  - [arXiv 2601.20245](https://arxiv.org/abs/2601.20245)
  - [METR](https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/)
  - [arXiv 2507.09089](https://arxiv.org/abs/2507.09089)
  - [State of JS 2025: Testing](https://2025.stateofjs.com/en-US/libraries/testing/)
  - [@IT の記事](https://atmarkit.itmedia.co.jp/ait/articles/2603/11/news053.html)
