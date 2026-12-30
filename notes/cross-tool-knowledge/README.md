# ツールをまたいだ情報の見つけやすさ

> - **結論**: ツールは 1 つにまとめず、正の置き場所と Jira キーの約束を決めてから、つなぐ層を足す。
> - **読むとき**: 議事録・デザイン・コード・チケットが別々のツールに散らばって、探しにくいとき。
> - **判断ガイド**: [情報の整理と共有](../../guides/knowledge.md)

Confluence（議事録）・FigJam（プロダクトバックログ）・Figma（デザイン）・GitHub／GitLab（コード・ドキュメント）・Jira（チケット）を、**役割ごとに使い分けたまま**、散らばった情報を見つけやすくする方法の調査。
**事実（facts/）と考察（design/）を分けている**。
出典は [参考文献](references.md) にまとめた。

## まとめ

- **業界の流れは「一つにまとめる」ではなく「つなぐ層を足す」**（事実）
  - コネクタで GitHub・Figma・Confluence・Jira などを横断する製品が出ている。
    出しているのは Atlassian（Rovo・Teamwork Graph）、Glean、Slack、Microsoft 365 Copilot、Gemini Enterprise、AWS Quick。
    OSS の Onyx もある
  - **Amazon Q Business は 2026-07-31 に新規の受け付けを終えた**。
    後継は AWS Quick
  - 方式は**インデックス型**（先に取り込む）と**フェデレーテッド型**（検索のたびに問い合わせる、Slack）。
    権限は「元のツールの権限に従う」が共通の約束
  - Atlassian・Figma・GitHub・GitLab が、AI エージェントに直接つなぐ公式の MCP サーバーを出している
- **ツール同士のリンクは、Jira キーを書くだけでかなりできる**（事実）
  - ブランチ名・コミット・MR に Jira キーを書くと、Jira の開発パネルに出る。
    Figma for Jira で、デザインと課題が両方向につながる
  - 標準の GitHub for Jira はリンクだけで、同期はしない。
    同期には Unito・Exalate などを使う
- **探す時間は大きい**（事実）: Atlassian の調査（知識労働者 12,000 人）では、答えを探すのに時間の約 25% を使っている。
  ベンダー自身の調査
- **「見つからない」は 4 種類**（考察）: 探す・たどる・俯瞰する・気づく。
  チャットボットや横断検索が効くのは主に「探す」。
  「俯瞰する」にはデータ分析やダッシュボード、「気づく」には AI の週次ダイジェストが要る
- **土台は約束**（考察）: 正の置き場所の表・Jira キーを全ツールに通す約束・玄関ページ。
  費用はほぼゼロで、上に載せる AI や分析の精度も上がる
- **難しいのは技術より、権限・鮮度・どれが正か**（考察）: 横断検索は古い情報も横断する。
  約束とセットにしないと、かえって迷う
- **散らばり具合は「リンク欠損率」で測れる**（考察・筆者の案）: Jira キーのない MR、Figma のリンクがない Ready のチケットなどの割合

```mermaid
flowchart TB
  subgraph entry["入口（人と AI が使う場所）"]
    A1[チャット・Slack のボット]
    A2[IDE の AI エージェント]
    A3[ダッシュボード]
    A4[週次ダイジェスト]
  end
  subgraph layer["つなぐ層"]
    B1[横断検索のインデックス]
    B2[関係のグラフ<br/>チケット⇄PR⇄デザイン⇄議事録]
    B3[データウェアハウス]
  end
  subgraph tools["元のツール（そのまま使う）"]
    C1[Confluence]
    C2[FigJam]
    C3[Figma]
    C4[GitHub／GitLab]
    C5[Jira]
  end
  C1 & C2 & C3 & C4 & C5 --> B1 & B2 & B3
  B1 --> A1 & A2
  B2 --> A1 & A2
  B3 --> A3 & A4
```

---

## 読む順番

1. 全体をつかむ: [解決策の一覧（考察）](design/solutions.md) — 4 種類の困りごと・30 の案・選ぶ軸・落とし穴
2. 始める: [始め方（考察）](design/getting-started.md) — 進める順番・置き場所の表・Jira キーの約束・玄関ページ・リンク欠損率・週次ダイジェスト
3. 根拠を見る:
   - [問題の大きさと事例](facts/problem-and-cases.md)
   - [横断検索と AI（エンタープライズサーチ・MCP・ナレッジグラフ）](facts/search-and-ai.md)
   - [ツール同士をつなぐ（リンク・同期・議事録・個人の入口）](facts/linking-and-sync.md)
   - [開発者ポータルとデータ分析](facts/portals-and-analytics.md)
4. 出典を確かめる: [参考文献](references.md)

---

## ドキュメント一覧

### facts/ — 事実（出典つき、推測を入れない）

- [problem-and-cases.md](facts/problem-and-cases.md): 問題の大きさ（State of Teams 2025）・Backstage の始まり・置き場所の方針の例（Open edX）・国内の事例（LINEヤフー・KINTO・クラスメソッド）
- [search-and-ai.md](facts/search-and-ai.md): 横断検索・業務 AI の製品（Rovo・Glean・Slack・Microsoft・Gemini・Amazon Q・Onyx・Unblocked）・インデックス型とフェデレーテッド型・
  公式の MCP サーバー（Atlassian・Figma・GitHub・GitLab）・ナレッジグラフと GraphRAG の研究
- [linking-and-sync.md](facts/linking-and-sync.md): Jira × GitLab の開発パネルと Smart Commits・Figma for Jira・
  両方向の同期（Unito・Exalate）・議事録から Jira へ・ADR・ブラウザのサイト検索と Raycast
- [portals-and-analytics.md](facts/portals-and-analytics.md): 開発者ポータル（Backstage・Port・Cortex・Compass）・
  データ分析（Faros Community Edition・Fivetran の dbt・Atlassian Analytics）・開発生産性の SaaS（Findy Team+・DX の買収）

### design/ — 考察（推測を含む）

- [solutions.md](design/solutions.md): 解決策の一覧（「見つからない」の 4 種類・土台／探す／たどる／俯瞰する／気づく／考え方の 30 の案・選ぶ軸・落とし穴）
- [getting-started.md](design/getting-started.md): 始め方（進める順番・正の置き場所の表・Jira キーの約束・玄関ページのテンプレート・完了の定義・リンク欠損率の計り方・週次ダイジェストの骨組み・基盤ごとの選び方）

### その他

- [references.md](references.md): 参考文献（分野ごと・発行元と資料の種類つき）

---

## 調べた範囲と限界

- 調べた日: 2026-12-08（2026-12-11 に、変わりやすい箇所を公式の情報で見直した。2026-12-23 に、開ける公式のページで確かめ直した）。
  AI 製品のコネクタ・MCP サーバー・料金・提供時期は月単位で変わるので、使う前に公式のドキュメントで確かめる
- Web 検索の結果の抜粋で内容を確かめた。
  全文を読んでいないページがある
- 出典の多くはベンダー自身の資料。
  効果（時間の削減など）の独立した検証は見つからなかった
- 見つからなかったもの
  - Confluence・Figma・FigJam・GitHub・Jira をすべて横断した国内の導入事例
  - Jira・Confluence・PR を結んだ GraphRAG の実運用の事例
  - 「リンク欠損率」のような散らばり具合の指標を使っている事例
