# Anthropic Claude モデル比較

> - **結論**: 難しい作業は Fable、長い自律作業は Opus、日常は Sonnet、大量の処理は Haiku（2026-12-24 の時点）。
> - **読むとき**: Claude のどのモデルを使うかを、単価と用途で選ぶとき。
> - **判断ガイド**: [AI ツール](../../guides/ai.md)

> 最終更新: 2026年12月24日（Opus 5.6・Sonnet 5.6 を足し、公式ドキュメントで確かめ直した）  
> 公式ドキュメント: [Claude のモデル概要](https://platform.claude.com/docs/en/models/overview)

## モデルファミリー概要

Claude は Anthropic が開発した大規模言語モデルのファミリー。
2026-12 時点の現行は Claude 5 世代で、Fable・Opus・Sonnet・Haiku の 4 つのラインがある。
2026-12-21 に Opus 5.6 と Sonnet 5.6 が出て、Opus 5.5 と Sonnet 5.5 は以前のモデルになった。
4 月の版で現行だった Opus 4.6・Sonnet 4.6・Haiku 4.5 は、以前のモデルになった。

## 現行モデル比較

公式の [モデル概要](https://platform.claude.com/docs/en/models/overview) から（2026-12-24 に確認）。
4 つとも、コンテキストは 100 万トークン、最大出力は 12.8 万トークン。

| 項目 | Fable 5.2 | Opus 5.6 |
|------|-----------|----------|
| **API の ID** | `claude-fable-5-2` | `claude-opus-5-6` |
| **入力（100 万トークン）** | $8 | $4 |
| **出力（100 万トークン）** | $40 | $20 |
| **思考** | Adaptive（常に有効） | Adaptive（常に有効） |
| **既定の effort** | `high` | `medium` |
| **知識のカットオフ** | 2026 年 6 月 | 2026 年 10 月 |

| 項目 | Sonnet 5.6 | Haiku 5.5 |
|------|------------|-----------|
| **API の ID** | `claude-sonnet-5-6` | `claude-haiku-5-5` |
| **入力（100 万トークン）** | $2 | $0.10〜 |
| **出力（100 万トークン）** | $10 | $0.50〜 |
| **思考** | Adaptive（常に有効） | Adaptive |
| **既定の effort** | `medium` | `medium` |
| **知識のカットオフ** | 2026 年 10 月 | 2026 年 6 月 |

既定の effort は API の値。
Claude Code では、4 つとも medium が既定になる（[Model configuration](https://code.claude.com/docs/en/model-config)）。
学習データのカットオフも、4 つとも知識のカットオフと同じ月。
くわしくは [Transparency Hub](https://www.anthropic.com/transparency) にある。

## 各モデルの特徴と使い分け

### Claude Fable 5.2

- 公式の説明: 「高度な推論と、長い時間をかけるエージェントの作業向け」
- 4 つの中でいちばん高く、いちばん難しい作業向け

### Claude Opus 5.6

- 公式の説明: 「長時間のエージェント型のコーディングと知識労働向け」
- Anthropic が、ほとんどの作業で最初に試すモデルとして勧めている
- 30 日のデータの保持が要る（保持なしの対象になる組織を除く）
- Opus 5.5 向けのコードが、そのままでは動かないことがある。
  移る前に [移行の手引き](https://platform.claude.com/docs/en/models/opus-5-6/migration-guide) を見る

### Claude Sonnet 5.6

- 公式の説明: 「速度と知能のいちばんよい組み合わせ」
- 範囲のはっきりしたコーディングやエージェントの作業向け
- 思考を切れない。
  切る設定のままだと、エラーになる（[移行の手引き](https://platform.claude.com/docs/en/models/sonnet-5-6/migration-guide)）
- 日常的なコーディング支援・コードレビュー・ドキュメント作成に向く

### Claude Haiku 5.5

- 公式の説明: 「分類・抽出・振り分けのような、量が多く速さが要る作業向け」
- 単価がいちばん安い。
  入力が 10 万トークンを超えると、$0.50・$2.50 に上がる（API でも GitHub Copilot でも同じ）

## 思考（Thinking）

4 月の版では、Extended Thinking（決めた量だけ考える）と Adaptive Thinking（作業に合わせて考える量を変える）を分けて書いていた。
今の公式の表は Adaptive だけを載せ、考える量の目安は effort（`low`〜`high` など）で指定する。
Fable 5.2・Opus 5.6・Sonnet 5.6 では、Adaptive Thinking は常に有効。

## 以前のモデル

モデル概要の「以前のモデル」の表から、主なもの。
いつ使えなくなるかは [Model deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations) で確かめる。

| モデル | コンテキスト | 入力・出力 |
|--------|-------------|-----------|
| Fable 5.1・5 | 100 万 | $10・$50 |
| Opus 5.5 | 100 万 | $4・$20 |
| Opus 5・4.8・4.7・4.6 | 100 万 | $5・$25 |
| Opus 4.5 | 20 万 | $5・$25 |
| Sonnet 5.5・5 | 100 万 | $2・$10 |
| Sonnet 4.6 | 100 万 | $3・$15 |
| Haiku 4.5 | 20 万 | $1・$5 |

Claude API での提供の終わり（一部のクラウドでは、まだ使える）。

- **Opus 4.5**: 2027-01-22 に終わる予定
- **Sonnet 4.5**: 2026-11-30 に終了
- **Opus 4.1**: 2026-08-05 に終了
- **Opus 4・Sonnet 4**: 2026-06-15 に終了

## 使い分けの目安

| ユースケース | 推奨モデル |
|-------------|-----------|
| いちばん難しい推論・長時間の作業 | Fable 5.2 |
| エージェント型の自律タスク | Opus 5.6 |
| 大規模リファクタリング | Opus 5.6 |
| 日常のコーディング支援 | Sonnet 5.6 |
| コードレビュー・PR 対応 | Sonnet 5.6 |
| 分類・抽出・大量処理 | Haiku 5.5 |

## GitHub Copilot での利用

2026-06-01 から、Copilot はモデルごとのトークン単価で AI Credits を消費する方式になった。
プランの表では、どのプランにも同じモデルが並んでいる（Free と Student はモデルの自動選択だけ）。
Copilot で選べる Claude の一覧と単価は、[GitHub Copilot 対応 AI モデル一覧](models-overview.md#anthropic) にまとめた。

## 参考リンク

- [モデル概要](https://platform.claude.com/docs/en/models/overview)
- [モデルの提供終了](https://platform.claude.com/docs/en/about-claude/model-deprecations)
- [料金](https://platform.claude.com/docs/en/about-claude/pricing)
- [Claude Code](https://code.claude.com/docs/en/overview)
- [Claude Code 製品ページ](https://www.claude.com/product/claude-code)
