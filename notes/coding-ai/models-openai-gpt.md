# OpenAI GPT モデル比較

> - **結論**: 難しい案件は Astra、日常のコーディングは Sol、量の多い作業は Luna（2026-12-11 の時点）。
> - **読むとき**: GPT のどのモデルを使うかを、単価と用途で選ぶとき。
> - **判断ガイド**: [AI ツール](../../guides/ai.md)

> 最終更新: 2026年12月11日（2026年4月14日の版を、公式ドキュメントで確かめ直した）  
> 公式ドキュメント: [OpenAI API のモデル一覧](https://developers.openai.com/api/docs/models)

## モデルファミリー概要

OpenAI が開発する GPT ファミリー。
2026-12 時点の現行は GPT-6 世代で、名前の後ろの Astra・Sol・Terra・Luna が大きさと用途を表す。
4 月の版で現行だった GPT-5.4 は、GitHub Copilot では 2026-10-19 に提供が終わった。

## 現行のフラッグシップ

[OpenAI API のモデル一覧](https://developers.openai.com/api/docs/models) から（2026-12-11 に確認）。
4 つとも、コンテキストは 105 万トークン、最大出力は 12.8 万トークン。

| モデル | 入力 | 出力 |
|--------|------|------|
| GPT-6.2 Astra | $8 | $40 |
| GPT-6.2 Sol | $2 | $10 |
| GPT-6.1 Terra | $1 | $5 |
| GPT-6 Luna | $0.10 | $0.50 |

単価は 100 万トークンあたりの米ドル。

- **GPT-6.2 Astra**: いちばん性能が高く、いちばん難しい案件向け
- **GPT-6.2 Sol**: コーディングや、エージェントを大量に動かす日常の作業向け
- **GPT-6.1 Terra**: 画像の理解・コンピューターの操作・自然な文章に向く、速いモデル
- **GPT-6 Luna**: いちばん効率がよく、量の多い決まった作業向け

## GitHub Copilot で利用可能なモデル

[モデルと料金](https://docs.github.com/en/copilot/reference/copilot-billing/models-and-pricing)（2026-12-10 時点）に載っている OpenAI のモデル。

- GPT-5.3-Codex
- GPT-5.4 nano（Pro+ の Codex 用の VS Code 拡張機能だけ）
- GPT-5.6 Luna・Sol
- GPT-6 Astra・Luna・Sol
- GPT-6.1 Sol・Terra
- GPT-6.2 Astra・Sol

単価は [GitHub Copilot 対応 AI モデル一覧](models-overview.md#openai) にまとめた。
4 月の表にあった GPT-4.1・GPT-5 mini・GPT-5.2・GPT-5.2-Codex・GPT-5.4・GPT-5.4 mini は、提供が終わった。

## GPT-5 の特徴（2025-08 の発表）

GPT-6 世代の前の GPT-5 を発表したときの内容。
今のモデル選びには使わず、経緯として残す。

### 統合システム

GPT-5 は単一モデルではなく、以下の 2 つのモデルとルーターで構成される。

1. **高速応答用モデル**: 幅広い質問に速く答える
2. **複雑問題用モデル（GPT-5 Thinking）**: 複雑な問題に対して深く推論する
3. **リアルタイムルーター**: 質問の種類に応じて最適なモデルを自動で選ぶ

### コーディング性能

- SWE-bench: 74.9%
- Aider-Polyglot: 88%
- 複雑なフロントエンド生成、大規模リポジトリのデバッグに強み

### 信頼性の向上

- ハルシネーション（事実誤認）が GPT-4o 比で約 45% 低下（Web 検索有効時）
- Thinking モード使用時は o3 比で約 80% 低下
- 迎合的な回答が 14.5% → 6% 未満に改善

## Codex モデルについて

GPT-5.3-Codex は、コーディングタスクに特化したファインチューニング版。
GitHub Copilot のエージェントモードやクラウドエージェントでの利用に向けて調整されている。

## Raptor mini / Goldeneye

4 月の版では、GitHub が GPT を独自にファインチューンした 2 つのモデルを載せていた。

- **Raptor mini**: GitHub Copilot での提供は 2026-09-01 に終わった
- **Goldeneye**: インライン補完専用のプレビューだった。
  今の対応モデルの一覧には名前がない

## 参考リンク

- [OpenAI API モデル一覧](https://developers.openai.com/api/docs/models)
- [GPT-5 発表](https://openai.com/index/introducing-gpt-5/)
- [GitHub Copilot 対応モデル](https://docs.github.com/en/copilot/reference/ai-models/supported-models)
