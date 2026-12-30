# 置き場の候補の比較

> - **結論**: 3 つの AI が公式の機能で近づけるのは Google ドライブ。
>   Obsidian・Notion・GitHub は、それぞれ届かない AI がある。
> - **読むとき**: 共通メモの置き場を、AI との相性・スマホ・料金で比べるとき。
> - **判断ガイド**: [情報の整理と共有](../../../guides/knowledge.md)

> **事実（出典つき）**。
> 調べた日: 2026-12-30。
> Obsidian・Notion と Google Workspace のブログは、検索結果の抜粋で確かめた

## まとめ

AI の列は、その AI から公式の機能で使えるか。

| 置き場 | Claude | Gemini | Muse |
|---|---|---|---|
| ドライブ（Docs） | ○ | ○ | △ |
| ドライブ（`.md`） | △ | △ | △ |
| Google Keep | 未確認 | ○ | 未確認 |
| Notion | ○ | × | △ |
| GitHub | ○ | △ | 未確認 |
| Obsidian | × | × | × |

- **○**: 公式の記載がある
- **△**: 一部だけ、または公式に確かめられない
- **×**: 公式の入口が見つからない

AI ごとの根拠は、[各 AI が読み書きできる範囲](ai-access.md)にある。

## Google ドライブ

- **料金**: [15 GB まで無料](https://support.google.com/drive/answer/9312312)。
  Gmail とフォトも合わせた量
- **オフライン**: Android では、[ファイルごとに「オフラインで使用可」にすると、Docs を見て直せる](https://support.google.com/drive/answer/2375012?hl=en&co=GENIE.Platform%3DAndroid)
- **広告**: [ドライブの情報を広告に使わない](https://support.google.com/drive/answer/10375054)

### Markdown のファイル

2026-10 から Web で、[2026-12 からスマホのアプリ](https://workspaceupdates.googleblog.com/2026/12/view-edit-and-collaborate-on-markdown-files-natively-on-Google-Docs-and-Drive-mobile-apps.html)で、
`.md` を変換せずに開いて直せるようになった。
個人のアカウントでも使える。

[Android のヘルプ](https://support.google.com/docs/answer/18289341?hl=en&co=GENIE.Platform%3DAndroid)にある制限は次のとおり。

- 作業にはインターネットの接続が要る
- 見出し・リスト・コード・引用・リンク・表は使える。
  文字の色や下線は消える

## Obsidian

Obsidian のメモは、端末のフォルダーに置いた `.md` のファイル。
クラウドの AI が直接読む入口は、公式には見つからなかった。

- **料金**: 公式の同期は [Standard が月 4 ドル、Plus が月 8 ドル](https://obsidian.md/pricing)（どちらも年払い）。
  Standard は保管庫 1 つ・1 GB まで

### 同期の方法

| 方法 | スマホ | AI から読めるか |
|---|---|---|
| Obsidian Sync | 公式に対応 | 読めない |
| ドライブ | 他人が作った部品が要る | `.md` の対応しだい |
| Git | 公式の対応なし | GitHub に対応した AI だけ |

- **ドライブ**: 公式ヘルプは、[保管庫の同期には公式に対応していない](https://obsidian.md/help/sync-notes)としている。
  Android では、[GSync](https://community.obsidian.md/plugins/gsync) のようなプラグインか、同期用の別のアプリを使う。
  GSync が動くのは Obsidian を開いている間だけ
- **Git**: [obsidian-git の README](https://github.com/Vinzent03/obsidian-git) は、スマホでは「とても不安定」で、勧めないと書いている
- **サーバーでの同期**: 公式の [obsidian-headless](https://github.com/obsidianmd/obsidian-headless) で、画面なしに Obsidian Sync を動かせる。
  動かす PC かサーバーが要る

## Notion

- **料金**: [個人は無料で、ページ数の制限はない](https://www.notion.com/pricing)。
  添付は 1 つ 5 MB まで
- **オフライン**: [全プランで使える](https://www.notion.com/help/use-pages-offline)。
  無料プランでは、ページごとに手で保存する
- **AI**: [公式の MCP サーバー](https://developers.notion.com/guides/mcp/overview)で、ページの作成と更新ができる。
  Claude には[公式のコネクター](https://claude.com/marketplace/connectors/notion)がある
- **Gemini**: [連携アプリの一覧](https://support.google.com/gemini/table/17434654?hl=en)に Notion がない。
  MCP サーバーを自分でつなぐ機能は、日本では使えない
- **Muse**: Notion の側は、つながる AI の例に Muse を挙げている

## GitHub のリポジトリ

- **Claude**: Claude Code が、リポジトリの読み書き・issue・PR を扱える
- **Gemini**: [リポジトリを取り込んで質問できる](https://support.google.com/gemini/answer/16176929?hl=en)。
  スマホでは使えず、取り込んだあとの変更は反映されない
- **Muse**: 公式の記載が見つからなかった
- **スマホで書く**: 1 回の保存が 1 つのコミットになるので、短いメモには手数が多い

## Google Keep

- **Gemini**: メモとリストを作り、リストに項目を足せる
- **Claude**: [Google 向けの公式コネクター](https://support.claude.com/en/articles/10166901-use-google-workspace-connectors)の説明に、Keep は出てこない
