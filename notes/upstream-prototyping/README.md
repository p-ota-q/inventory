# AI 時代の上流工程とプロトタイプ

> - **結論**: 本物の部品とダミーデータで動くものを作り、会議で直して、決まったことを仕様とテストに残す。
> - **読むとき**: 要件定義や得意先との会議で、AI で作った動くプロトタイプを使いたいとき。
>   はじめに読む。
> - **判断ガイド**: [デザインと上流工程](../../guides/design.md)

要件定義・デザイン・得意先との会議

AI エージェントで開発が速くなったぶん、要件定義やデザインといった上流工程を楽に・速くすることが大事になっている。
このフォルダーでは、**得意先との会議で使う動くプロトタイプを、デザイナーに負担をかけずに AI で作る**ことを考えるために、世の中の工夫の事例を集め、できることの案を並べた。
特定の会社ではなく、**使える道具（Figma だけ〜自作の道具）と共有のルール（URL を渡せる〜画面共有だけ）が違うさまざまな現場**で使えるように整理している。
**事実（facts/）と考察（design/）を分けている**。
出典は [参考文献](references.md) にまとめた。
Figma の料金や機能は [figma/](../figma/) にある。

## まとめ

- **プロトタイプを「最初に作るもの」にする会社が増えた**（事実）
  - Shopify は試作の段階を「AI での探索が中心」とした。
    Atlassian では AI のプロトタイプが 12,000 件を超え、前月比 35% で増えた。
    Figma は「プロトタイプが PRD に代わり始めた」と書いた
  - 国内でも、メルカリ（AI 向けの仕様からデザインシステムで UI を自動生成）や DeNA（Notion と Slack を MCP で読ませて PRD を磨く）が取り組んでいる。
    LINE ヤフー（担当者がまず自分で試作）や NTT データ（複数案のモックで顧客と認識合わせ）なども取り組んでいる
- **ただし文書はなくならない**（事実）: Uber は「プロトタイプは何を、PRD はなぜを残す。片方だけでは危うい」とした
- **精度の鍵はデザインシステムと文脈**（事実）: Atlassian はデザインシステムを AI の道具で使えるように直し、ルールを 1 つの `guidelines.md` にまとめた。
  Figma MCP・Code Connect・Storybook MCP・Code to Canvas で、既存のデザインとコードを AI に渡せる
- **得意先とその場で詰める進め方も出てきた**（事実）: AWS の AI-DLC の「Mob Elaboration」は、事業側と開発側が同じ場で AI の質問と提案を確かめる。
  国内の大手（東京海上日動システムズ・三菱電機・富士通・日立など）も体験会をしている
- **自作の道具を持つ会社も出てきた**（事実）: Reddit は社内の「Reddit Proto」を UX とプロダクトの組織の全員が使う。
  Zalando は Figma Make で満足できず、Claude Code の上に「ZDS Capsule」を作った。
  英国政府の GOV.UK Prototype Kit は公開にパスワードを必須にしている。
  Figma 側にも、自分たちのデザインシステムを Make に持ち込む Make kit がある
- **道具 5 段階 × 共有 3 段階で進め方を整理した**（考察）: 道具は L1 Figma だけ／L2 ソースコードとつなげる／L3 MCP／L4 コーディングエージェント／L5 自作の道具。
  共有は S1 URL を渡せる／S2 ファイルだけ／S3 画面共有か対面だけ。
  Claude Code や MCP が禁止でも、L1・L2 でできることと、段階を上げる相談の仕方を書いた
- **自作の道具と Figma の選び方**（考察）: Figma のプロトタイプ → Make kit → テンプレートのリポジトリ → 専用の環境、と 1 段ずつ。
  自作が向くかは 8 つの問いで見る
- **案を 50 個並べた**（考察）: 作り方（10）・文脈の渡し方（9）・会議での使い方（9）・見せ方と共有（11）・AI の制約への対応（5）・運用の仕組み（6）
- **基本の形**（考察）: Figma のデザイン → Claude Code が MCP でデザイン・部品・API の仕様・業務の知識を読む
  → 既存のリポジトリの中で本物の部品とダミーデータで組む
  → 会議 → 議事録から直す → 決まったことを仕様とテストへ
- **会議の前に code layers で動かす**（考察）: Make はゼロからの案出し、code layers はデザインの上で動かして得意先に見せる、Claude Code は本物の部品で組む。
  架空の画面で試した結果も書いた
- **会社の条件は 6 つの問いで見て、9 つの型ごとに組み合わせを示した**（考察）。
  URL を渡せない会社でも、画面共有・対面・録画・PDF・単一の HTML ファイル・得意先の環境に置く、などの見せ方がある

```mermaid
flowchart LR
  D["デザイナー<br/>Figma で描く<br/>（変える部分だけ）"] --> AI["AI エージェント<br/>MCP で文脈を読む"]
  CTX["既存のコード<br/>デザインシステム<br/>API の仕様・業務の知識"] --> AI
  AI --> P["動くプロトタイプ"]
  P --> M["得意先との会議<br/>（見せ方は会社のルールで）"]
  M -->|"議事録"| AI
  M --> S["仕様・受け入れ条件<br/>テストのシナリオ"]
  M -->|"Figma に戻す"| D
```

---

## 読む順番

1. 事例を知る: [事例（国内・海外）](facts/company-cases.md) — メルカリ・DeNA・LINE ヤフー・NTT データ・Goodpatch・AI-DLC の国内の体験会・Shopify・Figma・Uber・Atlassian・Anthropic など
2. 道具と仕組みを知る: [道具・文脈の渡し方・共有と管理](facts/tools-and-context.md) — 作る道具・Figma MCP と Code Connect・Code to Canvas・Storybook MCP・共有の守り方・Figma と Claude Code の管理
3. 自分の現場の道具と共有のルールから探す: [使える道具と共有のルールごとの進め方](design/by-environment.md)
4. 案を見る: [できることの案（50 個）](design/ideas.md)
5. 会社の型に当てはめる: [会社の条件ごとの選び方・始め方・落とし穴](design/choosing-by-company.md)
6. 機能ごとの会議の前に動かす: [会議の前に code layers で動かす](design/code-layers-refinement.md)
7. 自作の道具を考える: [自作の道具の事例](facts/in-house-tools.md) → [Figma で作るか、自作の道具を持つか](design/in-house-vs-figma.md)
8. 出典を確かめる: [参考文献](references.md)

---

## ドキュメント一覧

### facts/ — 事実（出典つき、推測を入れない）

- [company-cases.md](facts/company-cases.md): 国内の事例・海外の事例・調査・事例に共通すること。
  国内の事例は、メルカリの ASDD と PJ Aurora・DeNA・LINE ヤフー・NTT データ・Goodpatch・モンスターラボ・PdM 個人の実践・AWS の AI-DLC と国内の体験会。
  海外の事例は、Shopify・Figma・Uber・Atlassian・Anthropic・Meta・Microsoft・Stripe・Zalando
- [in-house-tools.md](facts/in-house-tools.md): 自作のプロトタイプの環境（Reddit Proto・Zalando の ZDS Capsule・GOV.UK Prototype Kit）。
  Figma にデザインシステムを持ち込む仕組み（Make kit・Code Connect）
- [tools-and-context.md](facts/tools-and-context.md): プロトタイプを作る道具（Figma・Claude Design・Stitch・v0・Lovable・Builder.io・コーディングエージェント）。
  文脈の渡し方（Figma MCP・Code Connect・Code to Canvas・Storybook MCP・ガイドライン）。
  見せる・守る仕組み（Figma・Vercel）。
  会社の管理（Figma の管理者の設定・Claude Code を自社のクラウドで・IPA の手引書）

### design/ — 考察（推測を含む）

- [by-environment.md](design/by-environment.md): 道具の段階 5 つ（Figma だけ〜自作の道具）ごとにできること・手順・向く現場・限界、共有の段階 3 つ（URL・ファイル・画面共有）、15 の組み合わせの表、禁止や制約があるときの考え方
- [in-house-vs-figma.md](design/in-house-vs-figma.md): Figma のプロトタイプ・Make kit・テンプレートのリポジトリ・専用の環境の比較、自作が向くかを見る 8 つの問い、進め方、落とし穴
- [ideas.md](design/ideas.md): できることの案 50 個（A 作り方・B 文脈の渡し方・C 会議での使い方・D 見せ方と共有・E AI の制約への対応・F 運用の仕組み）・デザイナーの負担を増やさないために
- [code-layers-refinement.md](design/code-layers-refinement.md): Make・code layers・Claude Code の使い分け、機能ごとの会議の前に動く案と別案を作る流れ、ほかの手段との比較、試した結果
- [choosing-by-company.md](design/choosing-by-company.md): 会社の条件を見る 6 つの問い・見せ方の決め方の図・会社の型 9 つごとの組み合わせ・始め方の段階・落とし穴・次に確かめたいこと

### その他

- [references.md](references.md): 参考文献（分野ごと・発行元と資料の種類つき）

### 関連（ほかのフォルダー）

- [figma/](../figma/) — Figma のプラン・料金・製品・AI・プロトタイプの機能
- [testing/design/scenario-workflow.md](../testing/design/scenario-workflow.md) — Figma の遷移と状態からテストのシナリオを作る（C8 につながる）
- [cross-tool-knowledge/](../cross-tool-knowledge/) — Figma・Jira・Confluence などをまたいで情報を見つけやすくする（B6 につながる）

---

## 調べた範囲と限界

- 調べた日: 2026-12-11。
  Figma・Storybook・Vercel・Claude の公式の情報は 2026-12-23 に確かめ直した。
  道具の機能・料金・β の状態は月単位で変わる
- **多くは Web 検索の結果の抜粋で内容を確かめた**。
  ネットワークの制限で多くのページを直接開けず、全文を読んでいない。
  レビューで一部のページを開き、出典と合わなかった数字と説明を直した（Atlassian・DeNA・Goodpatch）。
  自作の道具の事例はページの本文で確かめた
- 事例の多くは企業自身のブログ・発表で、効果の数字は自己申告。
  独立した検証は見つからなかった
- 確かめられなかったもの
  - Google・Meta・Microsoft・Airbnb の社内でのプロトタイプの進め方の一次情報（Meta と Microsoft は二次情報だけ）
  - Zalando の事例は、社内のミートアップの発表を紹介した記事 1 本だけ。
    Reddit Proto の中身（共有の守り方など）は紹介ページの目次までしか確かめられなかった
  - SmartHR・freee・マネーフォワード・サイバーエージェントの上流工程の事例（今回の検索では見つからなかった）
  - AI-DLC の Mob Elaboration で、得意先がどの場面で何を判断したかの細かい進め方
  - 「プロトタイプの URL を社外に共有することを禁止する」という規定の公開例
- 考察（design/）の会社の型・道具と共有の段階は、筆者の仮定。
  実際の自社と得意先のルールで確かめる
