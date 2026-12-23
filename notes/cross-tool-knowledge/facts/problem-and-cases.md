# 問題の大きさと事例

> - **結論**: ベンダーの調査では、知識労働者は時間の約 25% を答え探しに使っている。
> - **読むとき**: 情報の散らばりを直す理由の数字や、ほかの組織の事例が要るとき。
> - **判断ガイド**: [情報の整理と共有](../../../guides/knowledge.md)

> **事実のまとめ**。
> 調査・発表・事例を出典つきで並べる。
> 筆者の推測・考察は入れない（考察は [design/](../design/) に分ける）。
> 調べた日: 2026-12-08（2026-12-23 にリンクを見直した）

## まとめ

- **探す時間は大きい**: Atlassian の State of Teams 2025（知識労働者 12,000 人・経営者 200 人）は、答えを探すのに時間の約 25% を使っていると報告した。
  ベンダー自身の調査で、数字は報道経由でも確かめた
- **開発者ポータルは「散らばり」から生まれた**: Spotify の Backstage は、「本番で何が動いていて、誰が持ち主か分からない」問題から始まった（2014 年の System Z）
- **「完成したら決まった場所へ」という方針の例がある**: Open edX は、完成した文書を Confluence か GitHub に置き、Google Docs・Miro・Figma は一時的な共同作業の場として扱う
- **国内では「RAG の社内検索」「Slack のボット」の事例が多い**: LINEヤフーの SeekAI、KINTO テクノロジーズのしぇるぱ、クラスメソッドの記事など
- **見つからなかったもの**: Confluence・Figma・GitHub・Jira をすべて横断した国内事例のブログ

関連: [横断検索と AI](search-and-ai.md)、[ツール同士をつなぐ](linking-and-sync.md)、[開発者ポータルとデータ分析](portals-and-analytics.md)

---

## 1. 問題の大きさ

### Atlassian State of Teams 2025

- **対象**: 知識労働者 12,000 人と経営者 200 人
- **探す時間**: 答えを探すのに、時間の約 25% を使っている
- **速く動けない理由**: 「情報を見つけにくいこと」がいちばんの障害
- **合計の試算**: Fortune 500 の企業で、年 24 億時間が探すことに使われていると Atlassian が試算
- **オーストラリアの別調査**: 週の 23.5%（約 10 時間）を探すことに使っている

- 出典: [How top teams work smarter（Atlassian）](https://www.atlassian.com/blog/state-of-teams-2025)、[UNLEASH の記事](https://www.unleash.ai/artificial-intelligence/atlassian-ai-could-help-workers-stop-wasting-2-4-billion-hours-searching-for-information-every-year/)、[IT Brief Australia](https://itbrief.com.au/story/australian-workers-waste-time-searching-for-information)
- 注意: AI 検索を売る会社の調査。
  調べ方の詳細は原文で確かめていない

### Backstage の始まり（Spotify）

- Spotify のエンジニア組織で、本番で何が動いていて、誰が持ち主かが分かりにくくなった
- 最初の答えは、チームがマイクロサービスとその情報（コードの場所・持ち主）を登録する場所だった（System Z、2014 年）
- その後、CLI しかなかった開発ツールの画面も載るようになり、2017 年に作り直して Backstage になった
- 育った順番: サービスの一覧（カタログ）→ TechDocs → Software Templates
- 2020 年にオープンソース化。
  現在は CNCF の Incubation のプロジェクト
- 報告されている効果: オンボーディングの時間が 55% 減った（10 本めの PR までの時間で測定）。
  Spotify に近い資料の数字で、独立した検証は見つけていない
- 出典: [Backstage 101（Spotify）](https://backstage.spotify.com/backstage-101)、[The Pragmatic Engineer: Backstage](https://newsletter.pragmaticengineer.com/p/backstage?open=false)

---

## 2. 置き場所の方針の例

### Open edX のドキュメント方針

- 文書は Confluence か GitHub のどちらかから必ず見つけられるようにする
- Google Docs・Miro・Figma などで書くことは認めるが、一時的な共同作業の道具として扱う。
  または Confluence・GitHub からリンクする
- 文書を移したら、古い文書は消すか、新しいページへのリンクに置き換える
- 出典: [Open edX のドキュメント方針（Confluence）](https://openedx.atlassian.net/wiki/x/RIAsuQ)

### Atlassian の説明（ベンダーの資料）

- Jira の課題の状態は Confluence に自動で反映される
- Jira のプロジェクトと Confluence のスペースをつなぐと、Jira を離れずに Confluence のページを見て・作れる
- 「ナレッジベースが古くなるのは、作業から切り離されているから」。
  ページにリアルタイムの Jira のロードマップを埋め込めば自動で更新される
- 出典: [Confluence と Jira の連携](https://atlassian.com/ja/software/confluence/jira-integration)、[ナレッジ管理のガイド](https://www.atlassian.com/ja/collections/teamwork/guides/knowledge-management)

---

## 3. 国内の事例

- **LINEヤフー**
  - 取り組み: SeekAI
  - 内容: RAG を使った社内向けツールを全従業員に導入。
    社内規程・問い合わせ先・技術スタック・顧客とのやり取りの履歴などを参照して答える。
    参照するデータは部門・プロジェクトごとに登録でき、生成 AI 統括本部が登録の方法を支援する。
    広告事業のカスタマーサポートで約 98% の正答率
  - 出典: [プレスリリース](https://www.lycorp.co.jp/ja/news/release/008806/)、[Impress Watch](https://www.watch.impress.co.jp/docs/news/1607695.html)
- **LINEヤフー**
  - 取り組み: 生成 AI の活用の義務化
  - 内容: 2025-07 の発表で、経費精算などの社内規則を調べるときは SeekAI を使う運用を示した
  - 出典: [プレスリリース](https://www.lycorp.co.jp/ja/news/release/018121/)
- **KINTO テクノロジーズ**
  - 取り組み: しぇるぱ
  - 内容: Slack 上で動く LLM のチャットボットに RAG を組み込んだ。
    社内の Confluence を参照して答える。
    絵文字のリアクションで翻訳・要約する機能もある
  - 出典: [テックブログ（英語版）](https://blog.kinto-technologies.com/posts/torii-ai_tool_slack-en/)。
    前に出典にした日本語の記事は消えていて、「しぇるぱ」の名前は英語版の抜粋では確かめられなかった
- **クラスメソッド**
  - 取り組み: 社内情報の RAG の検証
  - 内容: 社内情報の RAG をどう評価・検証するかの設計
  - 出典: [記事](https://dev.classmethod.jp/articles/enterprise-rag-evaluation-design/)
- **クラスメソッド**
  - 取り組み: 社内情報ボット
  - 内容: Notion の社内の公式情報に、Slack から質問できる仕組みを 3 週間試した記録
  - 出典: [記事](https://dev.classmethod.jp/articles/improve-work-efficiency-with-generateive-ai-chatbot-using-rag/)
- **クラスメソッド**
  - 取り組み: 自作の MCP サーバー
  - 内容: 自社サービスの知識を Claude Code に渡す MCP サーバーを作った。
    MCP サーバーのコードとドキュメントを同じ private リポジトリに置き、ドキュメントは GitHub から動的に取る。
    ドキュメントを push するだけで反映される
  - 出典: [記事](https://dev.classmethod.jp/articles/growthpack-mcp/)

- SeekAI の導入時期は、ニュースでは 2024-07-11 付の全社導入。
  [AIsmiley のページ](https://aismiley.co.jp/ai_news/line-yahoo-introduced-seekai-to-all-employees/)は更新日が 2025-04-04 で、資料によって日付の扱いが違う

---

## 確認できなかったこと

- Confluence・Figma・FigJam・GitHub・Jira をすべて横断した、国内企業の導入事例のブログ
- State of Teams 2025 の調べ方の詳細（原文で確かめていない）
