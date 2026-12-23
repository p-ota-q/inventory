# 横断検索と AI

> - **結論**: 方式は先に取り込む型と毎回問い合わせる型の 2 つで、権限は元のツールに従う。
> - **読むとき**: 横断検索の製品や、公式の MCP サーバーを比べるとき。
> - **判断ガイド**: [情報の整理と共有](../../../guides/knowledge.md)

エンタープライズサーチ・MCP・ナレッジグラフ

> **事実のまとめ**。
> 製品・ドキュメント・研究を出典つきで並べる。
> 筆者の推測・考察は入れない（考察は [design/](../design/) に分ける）。
> 調べた日: 2026-12-08（2026-12-11 と 2026-12-23 に公式の情報で見直した）。
> 多くはベンダー自身の資料で、効果の主張は独立した検証を見つけていない

## まとめ

- **大手はどれも「コネクタで他社ツールを横断する」製品を出している**:
  Atlassian（Rovo・Teamwork Graph）、Glean、Slack、Microsoft 365 Copilot、Gemini Enterprise、AWS Quick（Amazon Q Business の後継）。
  OSS の Onyx もある
- **方式は 2 つ**
  - **インデックス型**: 先に中身と権限を取り込んでおく（Rovo・Glean・Microsoft・Amazon Q・Onyx）
  - **フェデレーテッド型**: 検索のたびに各ツールへ問い合わせる（Slack のエンタープライズ検索）
- **権限は「元のツールの権限に従う」が共通の約束**。
  インデックス型は権限の同期が必要で、Onyx では権限を同期できるコネクタが限られている
- **AI エージェントに各ツールを直接つなぐ MCP サーバーがそろった**: Atlassian（Rovo MCP Server）、Figma、GitHub、GitLab がそれぞれ公式のものを出している。
  どれも使う人の権限で動く
- **開発者向けに特化した製品もある**: Unblocked は、チケット・PR・議論のスレッドを結んで答えると説明している（ベンダーの説明）
- **ナレッジグラフ・GraphRAG は研究が進んでいる段階**: Jira・Git・Confluence に散らばった知識をグラフで扱う研究がある。
  一方で、グラフを作るコストと、ツールごとに違う権限の仕組みが課題とされている

関連: [問題の大きさと事例](problem-and-cases.md)、[ツール同士をつなぐ](linking-and-sync.md)

---

## 1. 横断検索・業務 AI の製品

- **Atlassian Rovo（Teamwork Graph）**
  - 方式: インデックス＋グラフ
  - 開発系ツールのコネクタ: 50 以上。
    GitHub、Figma（デザイン・FigJam）、Google Drive（ドキュメント・スライド・スプレッドシート）など
  - 対応の範囲: GitHub のコネクタは GitHub Cloud だけ、GitLab のコネクタは GitLab.com だけ
  - 権限: 元のアプリから同期した権限で、見てよいものだけを返す。
    Google Drive などは各人がつないだアカウントの単位で取り込む。
    管理者が除外リストを設定できる
  - 出典: [コネクタ一覧](https://www.atlassian.com/software/rovo/connectors?tab=development)、[GitHub コネクタ](https://www.atlassian.com/ja/software/rovo/connectors/github)、[コネクタの管理](https://support.atlassian.com/organization-administration/docs/manage-your-teamwork-graph-connectors/)、[管理者向けの設定](https://www.atlassian.com/blog/ai-at-work/admin-connectors-setup-and-governance)
- **Glean**
  - 方式: インデックス＋ナレッジグラフ
  - 開発系ツールのコネクタ: ページによって 80 以上・105・275 以上と数が違う（275 以上は MCP のコネクタも含む）
  - 権限: コネクタが中身と権限を取り込み、元のアプリの権限どおりに結果を返す
  - 出典: [コネクタの説明](https://docs.glean.com/connectors/about)、[Knowledge Graph](https://docs.glean.com/security/knowledge-graph)、[FAQ](https://docs.glean.com/administration/search/faq)
- **Slack のエンタープライズ検索**
  - 方式: フェデレーテッド（リアルタイムに問い合わせる）
  - 開発系ツールのコネクタ: Confluence Cloud、Jira Cloud、GitHub、Google Drive、Asana、Box、Salesforce、OneDrive/SharePoint など
  - 権限: 検索したときのその人の権限で結果が決まる
  - 出典: [設定と管理（ヘルプ）](https://slack.com/help/articles/39044407124755-Set-up-and-manage-Slack-enterprise-search)、[発表](https://slack.com/intl/en-ie/blog/news/slack-enterprise-search-uncover-knowledge-work-smarter)
- **Microsoft 365 Copilot コネクタ**
  - 方式: インデックス
  - 開発系ツールのコネクタ: Jira Cloud、Jira Data Center、Confluence（Cloud・オンプレミス）、GitHub（issue・PR・リポジトリの文書、Cloud・Server）
  - 権限: 管理センターで管理
  - 出典: [コネクタの一覧](https://learn.microsoft.com/en-us/microsoft-365/copilot/connectors/connectors-gallery-microsoft)、[Jira Cloud コネクタ](https://learn.microsoft.com/en-us/microsoft-365/copilot/connectors/jira-cloud-overview)
- **Gemini Enterprise**
  - 方式: コネクタ（取り込む方式と、毎回問い合わせる方式がある）
  - 開発系ツールのコネクタ: Confluence、Jira、GitHub（コメント・issue・ファイル・PR のマージなどの操作もできる）
  - 権限: エディションでコネクタの一覧が違う
  - 出典: [コネクタ（Google Cloud）](https://cloud.google.com/gemini-enterprise/connectors)、[コネクタとデータストア](https://docs.cloud.google.com/gemini/enterprise/docs/connectors/introduction-to-connectors-and-data-stores)、[Business エディションのヘルプ](https://support.google.com/g/answer/16550932?hl=en)
- **AWS Quick（Amazon Q Business の後継）**
  - 方式: 取り込んだ資料（ナレッジベース）と、外のツールの操作（アクション）
  - 開発系ツールの対応: ナレッジベースに取り込めるのは Confluence Cloud。
    Jira Cloud・GitHub・Slack・Figma は操作だけ
  - 出典: [Supported integrations](https://docs.aws.amazon.com/quick/latest/userguide/supported-integrations.html)
- **Amazon Q Business（新規の受け付けは終了）**
  - 状態: 2026-07-31 から新しい顧客は使えない
  - 方式: インデックス＋アクセス権（ACL）
  - 開発系ツールのコネクタ: Confluence（Cloud・Server）、Jira、GitHub（Cloud・Server）、Slack
  - 権限: Confluence の文書に付いたアクセス権も取り込む
  - 出典: [コネクタの一覧](https://docs.aws.amazon.com/amazonq/latest/qbusiness-ug/connectors-list.html)、[Confluence Cloud コネクタ](https://docs.aws.amazon.com/amazonq/latest/qbusiness-ug/confluence-cloud-overview.md)
- **Onyx（旧 Danswer、OSS）**
  - 方式: 自分でホストするインデックス
  - 開発系ツールのコネクタ: Slack、GitHub、Google Drive、Confluence、Jira など 40 以上
  - 権限: 権限を同期できるのは Confluence・Jira・GitHub・Google Drive・Slack など一部。
    自分でホストするなら Enterprise Edition が要る
  - 出典: [コネクタ](https://onyx.app/connectors)、[コネクタの説明](https://docs.onyx.app/admins/connectors/overview)、[TechCrunch](https://www.techcrunch.com/2025/03/12/why-onyx-thinks-its-open-source-solution-will-win-enterprise-search/)
- **Unblocked**
  - 方式: 開発者向けの「コンテキストエンジン」
  - 開発系ツールのコネクタ: GitHub、GitLab、Slack、Microsoft Teams、Jira、Linear、Confluence、Notion、Google Drive、Sentry、Datadog など
  - 権限: 各ツールのアクセス制御に従い、監査の記録を残すと説明
  - 出典: [エンタープライズの AI エージェントと文脈](https://getunblocked.com/answers/enterprise-ai-agents-company-context-github-jira-slack-confluence/)、[連携先](https://getunblocked.com/integrations/)

### 製品ごとの補足

- **Atlassian Rovo**: GitHub のコネクタの使い方の例として、Jira のスプリントの作業と最近の PR の動きを比べる、が挙がっている（[GitHub in Rovo for software teams](https://www.atlassian.com/blog/context/rovo-github-software-teams)）。
  Atlassian は、AI が Jira の課題を要約しても、計画を変えた Confluence の決定やリスクを入れた PR を見落とす、という「文脈の不足」を問題として挙げている。
  [closing the AI context gap](https://www.atlassian.com/blog/company-news/closing-the-ai-context-gap)、[context graph](https://www.atlassian.com/blog/context/ai-strategy-context-graph)
- **Glean**: ナレッジグラフは、取り込んだ中身・人・活動のあいだの実体と関係を表す。
  顧客ごとの専用の環境で機械学習で作る、と説明している（ベンダーの説明）
- **Slack**: ヘルプでは、使えるのは Enterprise+ と、旧来の Slack AI のアドオンを付けた Enterprise Grid（2026-12-23 に確認）。
  設定できるのは組織のオーナーと管理者。
  Jira・Confluence はサブドメインを 5 つまで、GitHub は Organization を 5 つまで追加できる。
  組み込み以外の情報源は、Search Custom Connectors API で自作できる（2026-01-28 から Enterprise+ で利用可能）（[カスタムコネクタ](https://slack.dev/custom-ent-search/)）
- **Microsoft**: Figma のコネクタは一覧に見つからなかった。
  各人が自分の資格情報で Jira・Confluence をつなぐ「セルフサービスのコネクタ」が案内されている（[Microsoft の韓国語ガイド](https://microsoft.github.io/mwkorea/copilot/SelfServeSyncConnectors/)。時期は変わっている可能性がある）
- **Gemini Enterprise**: Gemini Enterprise の中で Jira・Confluence の文脈を使える Atlassian Rovo Agent がある。
  Atlassian によると、2026-04-22 から一般提供（[Atlassian と Google の連携ガイド](https://www.atlassian.com/partnerships/google/guide)）。
  2025-10-09 に、それまでの Google Agentspace が Gemini Enterprise の名前になった（[リリースノート](https://cloud.google.com/agentspace/docs/release-notes?hl=en)）
- **Amazon Q Business**: 2026-07-31 に新規の受け付けを終えた。
  今の顧客には、不具合の修正とセキュリティの更新だけを続け、新しい機能は足さない。
  AWS は Quick への移行を勧めていて、Q のインデックスを Quick に持ち込める。
  サービスを終える日付は書かれていない（2026-12-23 に確認。[Amazon Q Business availability change](https://docs.aws.amazon.com/amazonq/latest/qbusiness-ug/qbusiness-availability-change.html)）
- **AWS Quick の名前**: Amazon Quick Suite → Amazon Quick → AWS Quick と変わった。
  AWS の利用ガイドも AWS Quick の名前になっている（[What is AWS Quick?](https://docs.aws.amazon.com/quick/latest/userguide/what-is.html)）。
  変わった時期は 2026-11（二次情報の [クラスメソッドの記事](https://dev.classmethod.jp/articles/20261109-amazon-quick-aws-quick/)）
- **Onyx**: コアは MIT ライセンス、企業向けの機能は別のライセンス。
  ほとんどのコネクタは定期的に変更を同期する
- **Unblocked**: チケットを、それを閉じた PR や、議論したスレッドと結ぶと説明している。
  ツールごとに MCP サーバーを置く代わりに、1 つの接続で出典つきの答えを返す、という位置づけ。
  独立したベンチマークや料金の詳細は見つけていない

---

## 2. AI エージェントに各ツールを直接つなぐ（MCP）

- **Atlassian MCP Server（Rovo MCP Server とも呼ぶ）**
  - できること: Jira・Confluence などを検索・要約し、自然な言葉で課題やページを作成・更新する
  - 権限・注意: Jira・Confluence・Jira Service Management・Bitbucket・Compass・Loom などのユーザーの権限に従う。
    2025 年に Claude と組んでベータ、2026-02-04 に GA を告知。
    1 つの製品の中の読み取りと、書き込みは無料。
    製品をまたぐ検索や文脈の取得は Rovo のクレジットを使い、多くは 1 回 1〜10（[How Rovo credits work](https://support.atlassian.com/rovo/docs/rovo-usage-limits/)）。
    1 時間あたりの回数の上限（Free 500・Standard 1,000 と書く日本語のページがある）は、公式の英語のページでは確かめられなかった
  - 出典: [Atlassian Rovo MCP Server](https://www.atlassian.com/platform/remote-mcp-server)、[GA の告知](https://www.atlassian.com/blog/announcements/atlassian-rovo-mcp-ga)、[ベータの告知（日本語）](https://www.atlassian.com/ja/blog/remote-mcp-server)、[GitHub](https://github.com/atlassian/atlassian-mcp-server)
- **Figma MCP サーバー**
  - できること: コンポーネント・変数・レイアウト・FigJam の内容・Make の資源を読む
  - 権限・注意: デスクトップ版のサーバーは Dev Mode を有効にしたときだけ動く。
    Figma が勧めるのはリモートのサーバーで、キャンバスへの書き込みもリモートだけ。
    Code Connect でコードのコンポーネントと対応づけるとよりよく動く
  - 出典: [セットアップ（Figma ヘルプ）](https://help.figma.com/hc/en-us/articles/35281186390679-Figma-MCP-collection-How-to-setup-the-Figma-desktop-MCP-server-alternative)、[mcp-server-guide](https://github.com/figma/mcp-server-guide)、[Design context, everywhere you build](https://www.figma.com/blog/design-context-everywhere-you-build/)
- **GitHub MCP サーバー（公式）**
  - できること: リポジトリ・コードを読む、issue・PR を扱う、ワークフローを自動化する
  - 権限・注意: 道具は toolset ごとにまとまっていて、既定は context・issues・pull_requests・repos・users。
    `--read-only` で読み取りだけにできる。
    GitHub がホストするリモート版とローカル版がある
  - 出典: [github/github-mcp-server](https://github.com/github/github-mcp-server)、[GitHub Projects 対応の変更履歴](https://github.blog/changelog/2025-10-14-github-mcp-server-now-supports-github-projects-and-more/)
- **GitLab MCP サーバー（公式）**
  - できること: MR の作成・更新・読み取り・レビュー・承認、作業項目、リポジトリ、CI
  - 権限・注意: GitLab 19.5 で一般提供。
    19.2 から Free プランでも使える。
    既定の toolset は core・merge_requests・work_items・repository・ci と、使える人には duo_agent_platform。
    wikis・code_security・orbit・observability（β）は明示して有効にする
  - 出典: [GitLab MCP server](https://docs.gitlab.com/user/model_context_protocol/mcp_server/)、[ツール一覧](https://docs.gitlab.com/user/model_context_protocol/mcp_server_tools/)、[MR のツール](https://docs.gitlab.com/user/model_context_protocol/mcp_server_tools_merge_requests/)、[GA のブログ（日本語）](https://about.gitlab.com/ja-jp/blog/mcp-server-ga/)、[フィードバックの issue](https://gitlab.com/gitlab-org/gitlab/-/issues/630189)
- **mcp-atlassian（OSS）**
  - できること: Confluence・Jira の主な機能を MCP の道具として出す
  - 権限・注意: Python 製。
    Cloud と Server/Data Center の両方に対応。
    Docker イメージがある
  - 出典: [mcp-atlassian の解説（日本語）](https://www.x-cmd.com/ja/install/mcp-atlassian)

- Claude Code に Atlassian のサーバーを足すコマンドは、次のように案内されている。
  `claude mcp add --transport http atlassian https://mcp.atlassian.com/v2/mcp`
  公式の README は、新しく設定するなら `v2/mcp` を勧めている。
  `v1` の接続も、自動で v2 の道具を使うようになる（2026-12-23 に確認）
- Figma のリモートのサーバーは、Claude Code ではプラグイン（`claude plugin install figma@claude-plugins-official`）で入れるよう案内されている
- 国内の自作の例は [問題の大きさと事例](problem-and-cases.md#3-国内の事例)（クラスメソッド）を参照

---

## 3. ナレッジグラフ・GraphRAG

- [arXiv 2510.10942](https://arxiv.org/abs/2510.10942): Jira・Git のリポジトリ・Confluence・Wiki など、ばらばらのシステムに散らばった企業の知識を、グラフ中心のハイブリッド検索で扱う研究
- [arXiv 2507.03226（SAP）](https://arxiv.org/abs/2507.03226v3): 企業で GraphRAG を使うときの課題の 1 つめは、グラフを作る計算のコスト
- [arXiv 2506.23139](https://arxiv.org/html/2506.23139v1): 文書・会議の書き起こし・Slack のメッセージ・GitHub・URL など、種類の違う社内データに対する深い検索（Deep Search）のベンチマーク。
  複数の段階を踏む質問を含む
- [Atlassian コミュニティの投稿](https://community.atlassian.com/forums/discussion/3276721/why-enterprise-ai-search-fails-and-what-knowledge-graphs-actually-fix): グラフと検索を組み合わせた GraphRAG は、平らな RAG より実務でよい結果を出していると主張。
  Confluence のスペースの権限・Jira のプロジェクトの役割・他社アプリのアクセス権は仕組みが違い、統合する層で突き合わせる必要がある、と指摘（ベンダーに近いコミュニティの投稿）

- Jira・Confluence・GitHub の PR を結んだ GraphRAG の実運用の事例は見つからなかった

---

## 確認できなかったこと

- 各製品の効果（時間の削減など）の独立した検証
- Microsoft 365 Copilot の Figma コネクタ
- Atlassian の MCP サーバーの、1 時間あたりの回数の上限
