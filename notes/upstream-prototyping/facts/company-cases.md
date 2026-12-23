# 事実: 上流工程の工夫の事例（国内・海外）

> - **結論**: プロトタイプを先に作る会社が増えたが、理由や制約を残す文書はなくなっていない。
> - **読むとき**: 上流工程で AI を使う国内外の事例と、その出典が要るとき。
> - **判断ガイド**: [デザインと上流工程](../../../guides/design.md)

> **事実のまとめ**。
> 要件定義・デザイン・プロトタイプといった上流工程を、AI でどう速くしているかの事例を集めた。
> どう使うかの考察は [design/ideas.md](../design/ideas.md) と [design/choosing-by-company.md](../design/choosing-by-company.md) に分ける。
> 調べた日: 2026-12-11。
> 多くは企業自身のブログ・発表で、効果の数字は自己申告。
> 二次情報には印を付けた

## まとめ

- **プロトタイプを「最初に作るもの」にする会社が増えた**
  - Shopify は、すべてのプロジェクトの試作の段階を「AI での探索が中心であるべき」とした（2025-03 の CEO のメモ）
  - Atlassian は、社内で AI のプロトタイプが 12,000 件を超え、前月比 35% で増えたと報告
  - Figma は、自社の PM が Figma Make で各段階のプロトタイプを作り、「プロトタイプが PRD（要求仕様書）に代わり始めた」と書いた
- **ただし文書はなくならない**
  - Uber は「プロトタイプは PRD を置き換えなかった。プロトタイプは何を、PRD はなぜ（決めた理由・捨てた案・制約）を残す」とした
  - メルカリは、AI エージェント向けの仕様（Agent Spec）を起点に、UI・実装・テストまでつなげる方法（ASDD）を進めている
- **精度の鍵は「デザインシステムを AI に読ませる」こと**
  - メルカリ（仕様とデザインシステムから UI を自動生成する PJ Aurora）、
    Atlassian（デザインシステムを AI の道具で使えるように直した。スクリーンショットから 1 回で約 70% 合う）、
    Anthropic（Claude Design がコードとデザインのファイルを読んでデザインシステムを作る）
- **文脈は MCP で集める**: DeNA は Notion の要件と Slack の議論を MCP で AI に渡し、GitHub の PRD を磨いている。
  Anthropic のデザインチームは Figma のファイルから Claude Code に実装とテストを回させている
- **顧客・事業部門と一緒に、その場で詰める**
  - AWS の AI-DLC は、事業側と開発側が同じ場で AI の質問と提案を確かめる「Mob Elaboration」を定めた。
    国内でも東京海上日動システムズ・三菱電機・富士通・日立・ブラザーなどが体験会を実施
  - NTT データは、AI エージェントで画面のモックを複数案作り、顧客との認識合わせに使った
  - Goodpatch は、要件定義書を更新するより、動くプロトタイプを経営層への報告に持ち込むほうが判断が速く良くなるとした
- **役割の境界が広がった**: Uber はエンジニア・運用の人にもプロトタイプを開いた。
  Meta は PM の採用面接に、AI でその場でプロトタイプを作る回を入れたと報じられている（二次情報）

---

## 1. 国内の事例

### メルカリ: AI-Native 化と ASDD

- **背景**: 2025-05 に全社で「AI-Native」な会社への転換を宣言。
  人の時間や集中力を前提にした設計を捨て、実現したいことから逆算して組織と仕事を設計し直す
- **pj-double**: 2025-07 に始まった、開発の生産性を 2 倍にする取り組み。
  最初はバックエンドの詳細設計と実装、のちに要件定義・設計・クライアント開発・QA に広げた。
  PM や開発者が簡単な要件と技術の方針を伝えると、AI が仕様書と技術設計書の下書きを作る方向
- **ASDD（Agent-Spec Driven Development）**: AI エージェント向けに最適化した仕様（API の定義・データモデル・処理の流れ・テストのシナリオ・実装の手順）で、誰でも品質の高い開発を再現できるようにする。
  材料は PRD・Figma の UI・既存のコード
- **PJ Aurora**: ASDD の仕様を入力に、**メルカリのデザインシステムを使って UI を自動生成する** AI エージェント（開発中と紹介）
- **UI の検討**: アイデアや議論そのものをプロンプトにして、AI が UI 案を出す。
  デザインの専門の技能がなくても、考えを言葉にすれば叩き台を作れる

- 出典: [AI-Native という選択（メルカリ エンジニアリング）](https://engineering.mercari.com/blog/entry/20251225-mercari-ai-native-company/)、[pj-double: メルカリの開発生産性向上に向けた挑戦](https://engineering.mercari.com/blog/entry/20251201-pj-double-towards-ai-native-development/)、
  [メルカリが本気で始めた「AI-Native」化（mercan）](https://careers.mercari.com/mercan/articles/53708/)、[mercari GEARS 2025 の発表資料](https://speakerdeck.com/mercari/mercari-gears-2025-the-journey-to-ai-native-driving-company-wide-adoption-through-data-and-practice)
- ASDD・PJ Aurora の詳しい中身は発表資料の要約まで。
  社内の手順は公開されていない

### DeNA: 職種をまたいで Claude Code を使う

- PdM: Notion の PRD を AI で更新する（Slack のスレッドを渡して結論を反映させる など）
- エンジニア: PdM が更新した Notion の要件と Slack の議論を **MCP で AI に取り込み**、GitHub の上の詳しい PRD を AI に磨かせる
- デザイナー: モックで方向が決まったら、AI に「Figma のオートレイアウトを適用したデータにして」と頼み、そこから本格的なデザインに移る
- エンジニアが、職種の壁を越えて使える文化と仕組みを作った（2026-07 の記事）
- 出典: [エンジニアが仕掛ける「職種の壁を越えた AI 活用」（DeNA Engineering）](https://engineering.dena.com/blog/2026/07/claude-code-team-collaboration/)

### LINE ヤフー: 担当者がまず自分でプロトタイプ

- EC の有志の「生成 AI タックル室」（2024-04 発足）。
  担当者が社内のチャット型の生成 AI で、自分のアイデアからプロトタイプを作り、見込みがあればエンジニアに相談して本格的な開発に進む
- 2024-12 末時点で 32 件の活用事例。
  インターンの案では、画面の流れと UI を生成 AI で検討した
- 出典: [生成 AI 活用に"本気"の LINE ヤフー（ネットショップ担当者フォーラム）](https://netshop.impress.co.jp/node/13611)、[インターン生のアイデアが形に！（LINE ヤフー採用）](https://note.com/lycorp_recruit/n/n6b1bf8e06dba)

### NTT データ: 複数案のモックで認識を合わせる

- 文章や口頭の説明だけでは完成のイメージがずれやすい。
  AI エージェントで**画面のモックを複数案、短い期間で作り**、認識合わせに使った（2026-08-31 のコラム。検索の抜粋で確かめた範囲）
- AI を開発に組み込むには、設計の意図・制約・過去の指摘と修正・判断の理由を蓄積し続けることが大事としている
- 要件定義の段階で生成 AI で試作と分析を繰り返し、要件定義と基本設計で生産性の向上を確かめた（JaSST'26 北海道の発表）
- 2026 年度中に、開発の大部分を生成 AI が担う「AI ネーティブ開発」を本格導入する方針と報じられた（報道）
- 出典: [AI 駆動開発が変える開発プロセス（NTT データ）](https://www.nttdata.com/jp/ja/trends/data-insight/2026/0831)、[生成 AI に開発プロセスの全成果物を作らせるには（JaSST'26 北海道）](https://jasst.jp/wp_download/jasst26hokkaido/26hokkaido_report_s7a.pdf)、[NTT データ G、生成 AI 主導の「AI ネーティブ開発」導入へ（東京報道新聞）](https://tokyonewsmedia.com/archives/16730)

### Goodpatch（デザイン会社）

- 3 人のサービスデザイナーが、整理した機能要件の資料を AI に読ませ、アプリのプロトタイプにできるかを確かめた（2026-08）
- 検図レビューの道具の MVP を、要件定義から約 3 か月で出した。
  Notion と Claude をつないだ AI 主導の進め方（2026-11）
- 奉行クラウドの案件では、資料と競合の調査から仕様とシナリオを整理したうえでプロトタイプを作り、要件定義書を更新するより、**動くプロトタイプを経営層への報告に持ち込む**ほうが判断のスピードと質が上がるとした
- Claude Code でプロトタイプを作る社内の体験会では、「うまく作る」より「まず触ってもらう」を優先することを学びとした
- 出典: [生成 AI が作るプロトタイプは、本当にサービスづくりの近道になるのか？](https://goodpatch.com/blog/2026-08-ai-prototype)、[要件定義から 3 カ月、AI 駆動開発で MVP をリリース](https://goodpatch.com/blog/2026-11-sekey)、[奉行クラウド](https://goodpatch.com/ja/work/obc)

### モンスターラボ（開発会社）

- 顧客の要望と事業の目標をすり合わせ、確かめる仮説と KPI を決めてから、約 2 週間でアプリのプロトタイプにした。
  顧客の協力で、10 人ほどにインタビューした
- 規制への対応や基幹システムとの連携がある場合は、要件定義を重く見た慎重な進め方が要る、とも書いている
- 出典: [不確実な AI 開発を「1 カ月」で確信に変える（モンスターラボ）](https://monstar-lab.com/dx/solutioncase/ai-rapid-prototyping-1month/)

### PdM・デザイナー個人の実践

- **リブセンス**
  - 内容: PdM が Claude Code を考えの整理・実装の検証・コミュニケーションに使う。
    UI の試作では Figma のデザインシステムをつなぎ、Swift の iOS アプリにして実機で確かめた
  - 出典: [PdM・デザイナーが語る、現場での生成 AI 活用術](https://made.livesense.co.jp/entry/2026/05/22/170000)
- **Azit**
  - 内容: コーディングの経験がほぼない PdM が、Claude Code で製品のデモを作り、**デモの当日に更新**できた
  - 出典: [コーディング未経験の PdM が、プロダクトデモの「当日アップデート」を実現した話](https://love-from.azit.co.jp/article/hb0vrf57g/)
- **坪田 朋さん**
  - 内容: PdM の仕事を 1 つの Git リポジトリにまとめ、競合の調査 → 仮説の検証 → UI のプロトタイプまで Claude Code で進める。
    デザイナーでない人がデザインシステムに沿った UI を作れる「ハーネス」を用意
  - 出典: [Claude Code × GitHub でプロダクトマネジメントを再設計した話](https://zenn.dev/tsubotax/articles/7fe5f02061ccb9)、[非デザイナーが Claude Code でデザインできるようにしたこと](https://blog.tsubotax.com/n/n53863aa059ff)
- **パーソルキャリア**
  - 内容: 業務知識がない状態から、インプットからプロトタイプまで AI と進めるデザイナーの記録
  - 出典: [とあるプロダクトデザイナーの最近の AI との付き合い方（techtekt）](https://techtekt.persol-career.co.jp/entry/tech/261202_02)
- **個人（Qiita）**
  - 内容: リポジトリの画面一覧表に Figma のセクションへのリンクを並べ、エージェントがデザインまでたどれるようにした。
    読み取りの MCP の道具だけ自動で許可し、書き込みは毎回確認
  - 出典: [デザインの在りかをリポジトリに書くと AI エージェントが Figma まで辿れる](https://qiita.com/zucky-quest/items/d65e03e298c9e636160f)
- **mento**
  - 内容: Figma × AI × MCP でのプロトタイプの実装の現在地と課題
  - 出典: [Figma × AI × MCP: プロトタイプ実装の現在地と課題](https://zenn.dev/mento_techblog/articles/2025-06-figma_ai_mcp_impl)

### AWS の AI-DLC と国内の体験会

- **AI-DLC（AI 駆動開発ライフサイクル）**: AWS が出した開発の方法論。
  最初の段階（Inception）で、AI が事業の意図を要件・ストーリー・作業の単位に分け、**チーム全員がその場で AI の質問と提案を確かめる**（Mob Elaboration）。
  作る段階は Mob Construction
- 方法論のワークフローはオープンソースで公開されている
- Prisma の事例: PM がクリックできるプロトタイプで顧客の反応を集め、それを AWS のサービスで詳しい要件に変える
- 国内の体験会（AI-DLC Unicorn Gym など）

- **2025-08**
  - 会社: 東京海上日動システムズ
  - 内容: 金融業界で最初。
    事業部門（東京海上日動火災保険）も参加。
    2 日間
- **2026-01**
  - 会社: 三菱電機（電力 ICT センター）
  - 内容: 3 日間・33 人
- **2026-02〜03**
  - 会社: ブラザー工業
  - 内容: 開発側と事業側が短い期間に集中して一緒に作業
- **2026-03**
  - 会社: 富士通
  - 内容: 7 チーム・40 人弱。
    COBOL の移行などがテーマ
- **2026-05**
  - 会社: 9 社合同（大阪）
  - 内容: H2O リテイリング・パナソニック コネクト・村田製作所・シャープ・ダイキン工業など。
    事業と開発のメンバーが混ざる
- **2026-06**
  - 会社: 9 社合同
  - 内容: 11 チーム・約 90 人。
    自社の実際の課題を持ち込む
- **2026-06**
  - 会社: Astemo
  - 内容: 7 チーム・3 日間
- **—**
  - 会社: 日立産業制御ソリューションズ
  - 内容: 従来 3 人月の規模の開発を 2 日間で動くものにし、AWS に載せるところまで

- 出典: [AI-Driven Development Life Cycle（AWS DevOps Blog）](https://aws.amazon.com/blogs/devops/ai-driven-development-life-cycle)、[AI-DLC（AWS）](https://aws.amazon.com/lp/ai-dlc/)、
  [Open-sourcing adaptive workflows for AI-DLC](https://aws.amazon.com/blogs/devops/open-sourcing-adaptive-workflows-for-ai-driven-development-life-cycle-ai-dlc)、[Prisma の事例](https://aws.amazon.com/solutions/case-studies/prisma-ai-dlc/)、[東京海上日動の事例](https://aws.amazon.com/jp/blogs/news/tokio-marine-ai-dlc)、[三菱電機の事例](https://aws.amazon.com/jp/blogs/news/mitsubishi-electric-power-ict-ai-dlc-unicorn-gym)、[ブラザー工業の事例](https://aws.amazon.com/jp/blogs/news/brother-ai-dlc-interview/)、[富士通の事例](https://aws.amazon.com/jp/blogs/news/fujitsu-aidlc/)、
  [大阪 9 社合同](https://aws.amazon.com/jp/blogs/news/joint-ai-dlc-unicorn-gym-osaka-202605/)、[9 社合同（2026-06）](https://aws.amazon.com/jp/blogs/news/joint-ai-dlc-unicorn-gym-202606/)、[Astemo の事例](https://aws.amazon.com/jp/blogs/news/astemo-ai-dlc/)、[日立グループの事例](https://aws.amazon.com/jp/blogs/news/ai-dlc-unicorn-gym-htachi-group-2026/)
- 各社の記事の本文までは読んでいない。
  誰がどの場面で判断したかなど、Mob Elaboration の細かい進め方は確かめられなかった

### その他

- Sun* とゆめみの合同イベントで、架空の依頼主の要求を満たすデザインを生成 AI で出す社内コンペを紹介（[イベントレポート（Sun*）](https://sun-asterisk.com/service/development/culture/event20250611/)）
- クラスメソッドは、LINE 公式アカウントの挙動を要件定義のときに MCP サーバーで試作して確かめる方法を紹介（[生成 AI を活用して要件定義時に LINE 公式アカウントの挙動の解像度を上げる 2 つの方法](https://dev.classmethod.jp/articles/line-bot-mcp-server-prototype-requirements-definition/)）

---

## 2. 海外の事例

### Shopify: 試作の段階は AI での探索が中心

- CEO の Tobi Lütke の社内メモ（2025-03、2025-04 に公開）。
  「AI を反射的に使うことは基本の期待」
- 社内の進め方（GSD）で、**すべてのプロジェクトの試作（Prototype）の段階は AI での探索が中心であるべき**とした。
  試作は学び、情報を作るためのものだから
- ほかに、AI の使い方を評価に入れる、人や予算を求める前に AI でできない理由を示す
- 出典: [Shopify Careers: AI usage](https://www.shopify.com/careers/candidate-guide/ai-usage)、[Fortune](https://fortune.com/2025/04/08/shopify-ceo-ai-automation-no-new-hires-tech-jobs/)、[First Round Review](https://review.firstround.com/shopify-ai/)

### Figma: プロトタイプが PRD に代わり始めた

- 自社の PM チームが、仕事の各段階で Figma Make のプロトタイプを作っている
- 「選択肢を想像してもらう代わりに、動くプロトタイプを並べて比べてもらえる」。
  PM はコードを出荷するのではなく、作る・測る・学ぶの周期を大きく縮めている（Figma の PM の発言）
- 出典: [Prototypes Are the New PRDs（Figma）](https://www.figma.com/blog/prototypes-are-the-new-prds/)（ベンダー）

### Uber: プロトタイプと PRD は組にする

- 2026-04-15 の Uber の PM 2 人の記事。
  AI のプロトタイプ = Lovable・Figma Make・Claude Code・Cursor で、操作できる流れを作って繰り返すこと
- 起きた変化: ①早い段階で案を広く探る ②チームをまたいだ合意が速い ③実装のときの詰まりが減る
- **プロトタイプは PRD も設計レビューも置き換えなかった**。
  プロトタイプはアイデアがどう見え、どう動くかを示すが、なぜその方向を選んだか・何を捨てたか・どんな制約があったかは示さない。
  片方だけでは危うい
- PM・デザイナーだけでなく、エンジニア・基盤・運用の人にもプロトタイプを開いた。
  チームの活動で、提出物の約 40% がプロトタイプの道具を使っていた
- 出典: [AI Prototyping Is Changing How We Build Products at Uber](https://www.uber.com/us/en/blog/ai-prototyping/)

### Atlassian: デザインシステムを AI に合わせる

デザインシステムを、AI のプロトタイプに合わせた。

- 社内で動いている AI のプロトタイプは 12,000 件超で、前月比 35% で増えた。
  PM とデザイナーの 92% が「プロトタイプで判断が大きく良くなる」と答えた（いずれも自社の発表）
- プロトタイプは専門の技能から「最初の一歩」になった。
  **本物のデータを入れた粗いプロトタイプを顧客に見せると、成果物ではなく会話になる**
- デザインシステム（ADS）を AI の道具で使えるようにした工夫
  - スクリーンショットから 1 回で、デザインシステムに約 70% 合う。
    繰り返すと上がる
  - 公開している npm のパッケージがどの AI の道具でも動かなかったので、全部のコンポーネントを直した
  - 独自のスタイルのコンパイラーは AI の道具が扱えないので、部品ごとの CSS ファイルを付けた
  - 指示を複数のファイルに分けると道具が読めなかったので、**1 つの `guidelines.md` にまとめた**
  - ロゴやナビゲーションの選び方を JSON の設定にしたら、ロゴの取り違え（ハルシネーション）がほぼなくなった
- 「デザインテクノロジスト」（デザインをコードにする役）を置き、受け渡し（handoff）を握手（handshake）に変える、と表現
- 出典: [Turning handoffs into handshakes: integrating design systems for AI prototyping at scale](https://www.atlassian.com/blog/design/turning-handoffs-into-handshakes-integrating-design-systems-for-ai-prototyping-at-scale)、
  [Behind the scenes of Atlassian's AI Builders Week](https://www.atlassian.com/blog/how-we-build/behind-the-scenes-atlassian-ai-builders-week)、[The future of product craft](https://www.atlassian.com/blog/how-we-build/the-future-of-product-craft)、
  [Design technologists: the role that turns creativity into code](https://www.atlassian.com/blog/how-we-build/design-technologists-the-role-that-turns-creativity-into-code)

### Anthropic

Figma から Claude Code、そして Claude Design へ。

- 製品デザインのチームは、Figma のファイルを Claude Code に渡し、機能のコードを書く・テストを回す・直すを自動の繰り返しでさせる
- デザインの段階で、エラーの状態・ロジックの流れ・システムの状態を AI に洗い出させると、開発の前に例外のケースが見つかる（予定していなかった使い方）
- **Claude Design**（Anthropic Labs、2026-04-17 にリサーチプレビュー）: 会話からデザイン・操作できるプロトタイプ・スライドなどを作る。
  最初に**チームのコードとデザインのファイルを読んでデザインシステムを作り**、以後の作品に自動で当てる。
  Claude Code に渡す束（バンドル）を作れる。
  今は無料プランを含む全プランで使える（2026-10-08 に一般提供。[告知](https://claude.com/changelog/docs-slides-design-out-of-beta)）
- 出典: [How Anthropic teams use Claude Code](https://claude.com/resources/articles/how-anthropic-teams-use-claude-code)、[Anthropic launches Claude Design（The New Stack）](https://thenewstack.io/anthropic-claude-design-launch/)、
  [VentureBeat](https://venturebeat.com/technology/anthropic-just-launched-claude-design-an-ai-tool-that-turns-prompts-into-prototypes-and-challenges-figma)、[Using Claude Design for prototypes and UX](https://claude.com/resources/tutorials/using-claude-design-for-prototypes-and-ux)

### Meta・Microsoft・Stripe・Zalando

二次情報

- **Meta**
  - 内容: PM の採用面接に、AI の道具でその場でプロトタイプを作る回（約 30 分）が入ったと、面接対策のサイトが報告
  - 出典: [Exponent](https://www.tryexponent.com/blog/meta-product-sense-interview)、[IGotAnOffer](https://igotanoffer.com/en/advice/ai-product-sense-interview)
- **Microsoft**
  - 内容: ある CPO のチームは、まず「良い出力とは何か」をプロンプトの組で決め、UI と会話の記録を並べて試作する。
    エンジニアリングでは仕様駆動開発を勧めている
  - 出典: [Product Compass](https://www.productcompass.pm/p/ai-prototyping-lovable-ai-studio-claude)、[The Prototype Is Becoming the New Product Spec](https://theproductjourney.substack.com/p/the-prototype-is-becoming-the-new)
- **Stripe**
  - 内容: 製品デザインのチームが、画面の仕上げ・操作できるプロトタイプ・テストに Claude Code を使う。
    デザイナーがプロトタイプの基盤そのものに PR を出す
  - 出典: [How design gets done in 2026, part 3（Medium）](https://medium.com/design-bootcamp/how-design-gets-done-in-2026-part-3-inside-the-ai-infrastructure-of-stripe-fin-formerly-33bf173dd795)
- **Zalando**
  - 内容: Figma Make ではブランドに沿った結果が出なかったので、社内のプロトタイプの環境（ZDS Capsule）を作った。
    Figma MCP で Figma のデザインを動くプロトタイプに作り直すスキルがある。
    詳しくは [in-house-tools.md](in-house-tools.md#zalando-zds-capsule)
  - 出典: [Into Design Systems](https://www.intodesignsystems.com/blog/zalando-design-system-ai-prototyping-tool)（社内のミートアップの発表の紹介。ほかの裏付けはない）

---

## 3. 調査（アンケート）

- **Lenny's Newsletter（2025-12、1,750 人）**
  - 内容: AI の使い道で「プロトタイプ」が 2 位。
    PM がデザインを待たずにアイデアからプロトタイプへ進む
  - 出典: [AI tools are overdelivering](https://lennysnewsletter.com/p/ai-tools-are-overdelivering-results)
- **Colin Matthews（Lenny's Newsletter）**
  - 内容: 製品チームが v0・Bolt・Replit・Lovable でプロトタイプを作り、反応をもらうのは「もう珍しくない」
  - 出典: [How to get your entire team prototyping](https://www.lennysnewsletter.com/p/how-to-get-your-entire-team-prototyping)、[A guide to AI prototyping for product managers](https://www.lennysnewsletter.com/p/a-guide-to-ai-prototyping-for-product-managers)
- **State of AI in Design 2026**
  - 内容: 製品とブランドのデザイナーの半数が、AI が作ったコードを本番に出したことがある。
    デザイナーが Linear のチケットを最後まで持つ
  - 出典: [Teams（AI in Design Report 2026）](https://stateofaidesign.com/chapters/teams)、[Craft](https://stateofaidesign.com/chapters/craft)

---

## 4. 事例に共通すること（事実の整理）

- **プロトタイプを先に作る**: Shopify・Figma・Atlassian・LINE ヤフー・Goodpatch
- **文書（仕様・PRD）は残し、役割を変える**: Uber（なぜを残す）・メルカリ（AI 向けの仕様）・Microsoft（仕様駆動）
- **デザインシステムを AI に読ませる**: メルカリ（PJ Aurora）・Atlassian（guidelines.md）・Anthropic（Claude Design）・リブセンス・Zalando
- **MCP で文脈を集める**: DeNA（Notion・Slack）・Anthropic（Figma）・個人の実践（画面一覧表と Figma MCP）
- **顧客・事業部門とその場で詰める**: AI-DLC の Mob Elaboration・NTT データ（複数案）・Goodpatch（経営層への報告）・Azit（当日の更新）・モンスターラボ（インタビュー）
- **作る人の範囲が広がる**: Uber（運用まで）・Meta（PM の面接）・Stripe（デザイナーが PR）・DeNA（全職種）
