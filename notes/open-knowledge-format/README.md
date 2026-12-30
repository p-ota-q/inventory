# Open Knowledge Format（OKF）

> - **結論**: AI と人の両方が読む知識の書き方の約束で、まだ v0.x。
>   全面的な移行はせず、軽く試すにとどめる。
> - **読むとき**: Open Knowledge Format が何かと、使うべきかを短く知りたいとき。
> - **判断ガイド**: [情報の整理と共有](../../guides/knowledge.md)

Google Cloud 発の、AI エージェントと人の両方が読むための「知識の書き方の約束」を調べたもの。
この inventory の `notes/` に取り入れるべきか、メリットとデメリットも考えた。
事実（`facts/`）と考察（`design/`）を分けている。

## まとめ

- **ひとことで**: Markdown のファイルをフォルダーに並べ、各ファイルの頭に YAML で「種類・要約・出典・確かめた人・見直しの期限」を書く約束。
  必須の項目は `type` だけ
- **だれが**: 2026-06 に Google Cloud の BigQuery とデータ分析のテックリードが v0.1 を公開した。
  いまは独立した GitHub の組織で v0.3（Apache-2.0）
- **元の考え**: Karpathy の「LLM Wiki」（LLM が書いて保守する Markdown の wiki）を、ツールをまたいで使える形式にしたもの
- **特徴**: AI が書き続ける知識を信用できるよう、出どころ・信頼の段階・鮮度を frontmatter で表す。
  人が確かめたあとに AI が書き換えると、「人が確かめた」は外れる
- **向いている所**: データカタログ（テーブル・指標・手順書）。
  例も道具も BigQuery 寄りで、個人のメモの例はまだ少ない
- **成熟度**: まだ v0.x で、v0.3 にも壊れる変更があった。
  本番での採用の事例や数は見つからなかった
- **ナレッジ集への判断（考察）**: 全面的な移行はしない。
  取り入れるなら `type`・`description`・`tags`・`generated` などの「軽い frontmatter」を、次の調査のフォルダー 1 つで試す

---

## 図で見る

OKF は「書く側」と「読む側」の間の約束で、保存や配信の仕組みは決めていない。

```mermaid
flowchart TB
  subgraph produce["書く側"]
    P1["人が手で書く"]
    P2["AI エージェント"]
    P3["カタログからの<br>書き出し"]
  end
  subgraph bundle["バンドル（フォルダー）"]
    B1["index.md<br>（一覧）"]
    B2["コンセプトの .md<br>（frontmatter＋本文）"]
    B3["log.md<br>（履歴）"]
  end
  subgraph consume["読む側"]
    C1["AI エージェント"]
    C2["人・ビューアー"]
    C3["検索・カタログ"]
  end
  P1 & P2 & P3 --> bundle
  bundle --> C1 & C2 & C3
```

1 つのファイルは、例えば次のようになる。

```markdown
---
type: Playbook
description: 注文データの遅れの警報を調べる手順。
tags: [oncall, incident]
generated: { by: "human:ahormati", at: "2026-04-12T09:00:00Z" }
---

# Trigger

注文の [orders テーブル](../tables/orders.md) が 30 分以上遅れたら警報が鳴る。
```

## 用語

| 用語 | 意味 |
|---|---|
| バンドル | 知識のフォルダー全体。配る単位 |
| コンセプト | `type` を持つ .md 1 つ |
| frontmatter | ファイルの頭の YAML |
| 信頼の段階 | 未確認・機械が確認・人が確認 |
| 計算の証明 | 決められた計算で出した数字かの検査 |

## 文書

- [facts/spec.md](facts/spec.md): 事実: 仕様（バンドルの形・frontmatter・出どころと信頼と鮮度・リンクと入口・計算の証明・版）
- [facts/ecosystem.md](facts/ecosystem.md): 事実: 経緯・Google の発表・LLM Wiki・公式と第三者の道具・外からの評価・ほかの仕組みとの関係
- [design/adoption.md](design/adoption.md): 考察: ナレッジ集に取り入れるか（いまの notes/ との比較・メリットとデメリット・軽い frontmatter の案・試し方）
- [references.md](references.md): 参考文献

## 読み方

- 仕様の中身だけを知りたいなら、[仕様](facts/spec.md) の「まとめ」を読む
- 取り入れるかを決めたいなら、[ナレッジ集に取り入れるか](design/adoption.md) から読む
- 「確認できなかったこと」を各文書の最後に書いた。
  公式の検証スクリプトは動かしていない

関連:

- [ツールをまたいだ情報の見つけやすさ](../cross-tool-knowledge/README.md)
- [notes の書き方](../writing-guide.md)
