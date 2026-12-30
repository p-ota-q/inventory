# 情報の整理と共有

散らばった情報の見つけ方・ダッシュボード・このリポジトリの文書の書き方を、状況から選ぶための判断ガイドです。

## まとめ

- **ツールは 1 つにまとめない**: 役割は分けたまま、つなぐ層と入口を足す
- **先に約束を決める**: 正の置き場所と、チケットのキーを通す約束から始める
- **一人なら軽い形にする**: サーバーの要らない静的なページで足りる
- **AI どうしのメモは Google Docs に置く**: 1 用件に 1 ファイルで、本体を直す担当は 1 つにする

## 情報を見つけやすくする

| 状況・条件 | 案 | 文書 |
|---|---|---|
| 何が困りごとか整理したい | 探す・たどる・俯瞰する・気づく | [解決策の一覧](../notes/cross-tool-knowledge/design/solutions.md) |
| 今日から始めたい | 置き場所の表とキーの約束 | [始め方](../notes/cross-tool-knowledge/design/getting-started.md) |
| 横断検索を入れたい | 使っている基盤の製品から試す | [横断検索と AI](../notes/cross-tool-knowledge/facts/search-and-ai.md) |
| Jira と GitLab・Figma をつなぐ | まずキーを書くだけの連携 | [ツールの連携](../notes/cross-tool-knowledge/facts/linking-and-sync.md) |
| ポータルや計測を考える | 普段の流れに入る形にする | [ポータルと分析](../notes/cross-tool-knowledge/facts/portals-and-analytics.md) |
| 必要性を数字で示したい | 調査と事例を使う | [問題の大きさ](../notes/cross-tool-knowledge/facts/problem-and-cases.md) |

## 一目で見る

| 状況・条件 | 案 | 文書 |
|---|---|---|
| 一人で軽く持ちたい | Evidence か Observable Framework | [ダッシュボードの OSS](../notes/dashboard-oss/comparison.md) |
| 多くの人で分析する | Metabase か Superset | [ダッシュボードの OSS](../notes/dashboard-oss/comparison.md) |
| このリポジトリの様子を見る | 自作の静的なページ | [リポジトリの様子](../lab/python/repo-dashboard/README.md) |

## AI どうしで引き継ぐ

| 状況・条件 | 案 | 文書 |
|---|---|---|
| 複数の AI でメモを共有したい | ドライブに Google Docs | [おすすめと試す手順](../notes/ai-handoff/design/recommendation.md) |
| 引き継ぎメモの書き方に迷う | 上に今の状態、下に記録 | [引き継ぎメモの型](../notes/ai-handoff/design/handoff-format.md) |
| Obsidian や Notion と比べたい | 使う AI から届くかで選ぶ | [候補の比較](../notes/ai-handoff/facts/storage-options.md) |
| AI がドライブに書けるか知りたい | Muse の書き込みは要確認 | [各 AI の範囲](../notes/ai-handoff/facts/ai-access.md) |

## 文書を書く

| 状況・条件 | 案 | 文書 |
|---|---|---|
| このリポジトリに書く | 1 行 1 文・表は 3 列まで | [notes の書き方](../notes/writing-guide.md) |
| frontmatter を足すか迷う | 1 フォルダーだけで試す | [OKF を取り入れるか](../notes/open-knowledge-format/design/adoption.md) |
| OKF の形式を知りたい | 必須は `type` だけ | [OKF の仕様](../notes/open-knowledge-format/facts/spec.md) |

## 詳細ページ

この分野の文書の一覧です。
どんなときに読むかは、各文書の冒頭にあります。

### repo-dashboard

- [リポジトリの様子](../lab/python/repo-dashboard/README.md)

### ai-handoff

- [AI どうしの共通メモの置き場](../notes/ai-handoff/README.md)
- [引き継ぎメモの型](../notes/ai-handoff/design/handoff-format.md)
- [おすすめと試す手順](../notes/ai-handoff/design/recommendation.md)
- [各 AI が読み書きできる範囲](../notes/ai-handoff/facts/ai-access.md)
- [置き場の候補の比較](../notes/ai-handoff/facts/storage-options.md)

### cross-tool-knowledge

- [ツールをまたいだ情報の見つけやすさ](../notes/cross-tool-knowledge/README.md)
- [始め方（進める順番・テンプレート）](../notes/cross-tool-knowledge/design/getting-started.md)
- [解決策の一覧（ツールを分けたまま、情報を見つけやすくする）](../notes/cross-tool-knowledge/design/solutions.md)
- [ツール同士をつなぐ（リンク・同期・議事録・個人の入口）](../notes/cross-tool-knowledge/facts/linking-and-sync.md)
- [開発者ポータルとデータ分析](../notes/cross-tool-knowledge/facts/portals-and-analytics.md)
- [問題の大きさと事例](../notes/cross-tool-knowledge/facts/problem-and-cases.md)
- [横断検索と AI](../notes/cross-tool-knowledge/facts/search-and-ai.md)
- [参考文献](../notes/cross-tool-knowledge/references.md)

### dashboard-oss

- [情報を俯瞰するダッシュボードの OSS](../notes/dashboard-oss/comparison.md)

### open-knowledge-format

- [Open Knowledge Format（OKF）](../notes/open-knowledge-format/README.md)
- [ナレッジ集に取り入れるか](../notes/open-knowledge-format/design/adoption.md)
- [OKF の経緯・道具・評価](../notes/open-knowledge-format/facts/ecosystem.md)
- [OKF の仕様（v0.3）](../notes/open-knowledge-format/facts/spec.md)
- [参考文献](../notes/open-knowledge-format/references.md)

### notes

- [notes の書き方（スマホで読みやすく）](../notes/writing-guide.md)
