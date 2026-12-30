# 各 AI が読み書きできる範囲

> - **結論**: Google Docs の作成と編集が公式に書かれているのは、Claude と Gemini。
>   Muse は、ドライブを読めたという報告はあるが、書き込みは確かめられていない。
> - **読むとき**: AI にドライブのメモを読み書きさせる前に、できることと条件を確かめるとき。
> - **判断ガイド**: [情報の整理と共有](../../../guides/knowledge.md)

> **事実（出典つき）**。
> 公式のヘルプを優先し、それ以外は「二次情報」と書く。
> 調べた日: 2026-12-30（実機では試していない）

## まとめ

| 操作 | Claude | Gemini | Muse |
|---|---|---|---|
| Docs を読む | できる | できる | 記載なし |
| Docs を作る | できる | できる | 記載なし |
| 既存の Docs を直す | 条件つき | できる（タスク） | 記載なし |
| `.md` を読む | 記載なし | はっきりしない | 記載なし |

「記載なし」は、公式のヘルプに書かれていないという意味で、できないという意味ではない。

## Claude と Claude Duet

### ドライブのコネクター

[Google Drive コネクターの公式ドキュメント](https://claude.com/docs/connectors/google/drive)による。

- **プラン**: 無料プランを含む全プランで使える
- **読む**: 検索と、Docs・スプレッドシート・スライド・PDF・Office・画像の読み取り。
  読める形式の表に `.md` はない
- **作る**: ファイルの作成ができる。
  [フォルダーの作成と、Google の形式への変換](https://support.claude.com/en/articles/10166901-use-google-workspace-connectors)もできる
- **変える**: 共有・移動・ゴミ箱は、[Claude が作ったファイルだけ](https://support.claude.com/en/articles/10166901-use-google-workspace-connectors)
- **承認**: 書き込みのツールは、最初は「Needs approval」。
  Auto モードでは聞かずに実行することがある

ドライブのコネクターだけでは、ファイルの中身を直せない。
[GitHub の issue](https://github.com/anthropics/claude-ai-mcp/issues/497) では、利用者が 2026-10 に「`update_file` は中身を更新できない」と書いている（二次情報）。

### Docs のコネクター

中身の編集には、[ドライブとは別の Google Docs コネクター](https://support.claude.com/en/articles/10166901-use-google-workspace-connectors)をつなぐ。

- **対象**: 自分の Google アカウントで開けるファイル。
  「Claude が作ったものだけ」という制限は書かれていない
- **使える所**: 横に並べて編集する画面は、Chrome の Web 版と、デスクトップ版だけ。
  スマホのアプリで編集できるかは書かれていない

### スマホと Duet

- **スマホ**: Web 版かデスクトップ版でつないだコネクターは、[iOS と Android のアプリでも使える](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities)
- **Duet**: [Claude でつないだアプリを使え、例に Google Drive がある](https://support.claude.com/en/articles/17631495-get-started-with-claude-duet)。
  一部のコネクターは機能が限られる。
  Docs のコネクターがどこまで使えるかは書かれていない

## Gemini

Gemini アプリには、ふつうのチャットと、作業を任せる「タスク」がある。
書き込める範囲が違う。

### チャット

- **読む**: [Gmail・Docs・ドライブの検索と要約](https://support.google.com/gemini/answer/15229592?hl=en&co=GENIE.Platform%3DAndroid)
- **読めないもの**: ドライブのうち、文書・スプレッドシート・スライド・PDF ではないもの
- **できないこと**: フォルダーの作成と、フォルダー間の移動
- **書き出し**: スマホでも、回答を[「Export to Docs」で新しい Docs にできる](https://support.google.com/gemini/answer/14184041?hl=en&co=GENIE.Platform%3DAndroid)
- **Keep**: [メモとリストの作成・表示と、リストへの追加](https://support.google.com/gemini/answer/15230597?hl=en&co=GENIE.Platform%3DAndroid)

### タスク

[タスクの公式ヘルプ](https://support.google.com/gemini/answer/17094507?hl=en&co=GENIE.Platform%3DAndroid)による。

- **Docs**: 新しく作ることも、既存の Docs にメモを足す・一部を直すこともできる
- **ドライブ**: 検索・中身の読み取り・名前の変更・削除
- **承認**: 共有された文書を直すときは、直す内容を確かめる画面が出る
- **条件**: 18 歳以上・個人の Google アカウント・履歴がオン。
  スマホ・Mac・Web のアプリで使える
- **地域**: 使えない地域の一覧に、日本は入っていない

`.md` は、チャットのヘルプでは読める形式に入っていない。
タスクのヘルプでは「中身を読む」とだけあり、形式の説明がない。

### 自作のコネクター

MCP サーバーをつなぐ機能は、[アメリカにいる人が対象で、英語だけ](https://support.google.com/gemini/answer/17209137?hl=en)。
日本からは使えない。

## Muse

### 公式に書かれていること

[コネクターの公式ヘルプ](https://www.meta.com/help/superintelligence/1687253048996149/)による。

- **つなぎ方**: 設定 → Connectors → Connect。
  チャットで頼んでもよい
- **読むだけにできる**: 多くのコネクターは、読み取りだけの設定にできる
- **Google**: つなぐときのデータの扱いは、Google のデータポリシーに従うとある。
  ドライブや Docs の名前と、できる操作は書かれていない
- **自作のコネクター**: 一覧にないサービスは、Muse に頼んで作れる。
  Meta は中身を審査しない

承認は、[「Ask for some actions」か「Always ask」](https://www.meta.com/help/superintelligence/1385290430137537/)から選ぶ。
前者では、書き込みの前に毎回聞く。

[日本での提供開始の発表](https://about.fb.com/ja/news/2026/10/muse-personal-ai-agent-launches-in-japan/)で名前が出るのは、Gmail と Google カレンダーまで。

### 二次情報

検索結果の抜粋で確かめた。

- **読めた**: 日本の個人ブログが、[ファイルの一覧・Word の要約・Excel の集計を試している](https://pg-note.com/archives/2806)
- **移動と名前の変更**: [できるとする解説](https://thedrive.ai/muse/google-drive)がある（関連サービスの会社の記事）
- **Docs の作成と編集**: [別の Docs コネクターでできるとする解説](https://builtwithmuse.com/blog/muse-google-docs-connector)がある。
  試した記録は見つからなかった

## G2 とウォッチ

| 端末 | 使える AI | ドライブを使えるか |
|---|---|---|
| Even G2 | Muse | 記載なし |
| Pixel Watch | Muse・Gemini | 記載なし |

- **Gemini**: 履歴をオフにすると[ウォッチで連携アプリが使えなくなる](https://support.google.com/gemini/answer/13695044?hl=en&co=GENIE.Platform%3DAndroid)とある。
  オンなら何かは使えると読めるが、ドライブを使えるかは書かれていない。
  タスクを使える端末に、ウォッチは入っていない
- **Claude Duet**: G2 にもウォッチにも公式の入口がない（[公式の対応と料金](../../wearable-ai/facts/official-support.md)）
