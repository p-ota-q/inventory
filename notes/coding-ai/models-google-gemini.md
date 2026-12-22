# Google Gemini モデル比較

> - **結論**: Gemini 4 世代が現行で、Copilot でも 3.8 Flash と 4 世代を選べる（2026-12-11 の時点）。
> - **読むとき**: Gemini のモデルの名前と、Copilot や API で使えるものを確かめるとき。
> - **判断ガイド**: [AI ツール](../../guides/ai.md)

> 最終更新: 2026年12月11日（2026年4月14日の版を、公式ドキュメントで確かめ直した）  
> 公式ドキュメント: [Gemini API のモデル一覧](https://ai.google.dev/gemini-api/docs/models)

## モデルファミリー概要

Google が開発する Gemini ファミリー。
テキスト・画像・動画・音声などマルチモーダル対応が強み。
2026-12 時点の現行は Gemini 4 世代で、Argon・Carbon・Neon・Hydrogen の名前が付いている。

4 月の版で取り上げた Gemini 2.5 Pro・3 Flash・3.1 Pro は、GitHub Copilot では提供が終わった。

## Gemini 4 世代

[Google DeepMind の Gemini のページ](https://deepmind.google/en/models/gemini/) から（2026-12-11 に確認）。

- **Gemini 4 Argon**（2026-09）: Google AI Pro・Ultra の契約者が使えるモデル。
  Gemini API では 100 万トークンのフラッグシップの推論モデルとして載っている
- **Gemini 4 Carbon**（2026-10 発表、11 月に提供）: 次の世代のフロンティアモデルとして発表された
- **Gemini 4 Neon**（2026-11）: このページの比較の表で、多くの項目がいちばん高い
- **Gemini 4 Hydrogen**（2026-11）: 中くらいの価格帯のモデルと比べられている

## GitHub Copilot で利用可能なモデル

[モデルと料金](https://docs.github.com/en/copilot/reference/copilot-billing/models-and-pricing)（2026-12-10 時点）に載っている Google のモデル。

| モデル | 区分 |
|--------|------|
| Gemini 3.8 Flash | 汎用 |
| Gemini 4 Hydrogen | 汎用 |
| Gemini 4 Neon | 汎用 |
| Gemini 4 Argon | 高性能 |
| Gemini 4 Carbon | 高性能 |

単価は [GitHub Copilot 対応 AI モデル一覧](models-overview.md#google) にまとめた。

## Gemini API のモデル

[Gemini API のモデル一覧](https://ai.google.dev/gemini-api/docs/models)（2026-11-02 の版）から、主なもの。

| カテゴリ | モデル |
|----------|--------|
| テキスト/推論 | Gemini 4 Argon |
| テキスト/推論 | Gemini 3.8 Flash |
| テキスト/推論 | Gemini 3.5 Flash-Lite |
| 音声の対話 | Gemini 3.8 Live |
| 読み上げ | Gemini 3.8 Flash TTS |
| 文字起こし | Gemini 3.5 Transcribe |
| 画像生成 | Nano Banana 2・2.1・Pro |
| 動画生成 | Gemini Omni Flash |

- Gemini 2.5 の各モデルは、前から使っていた人だけが使える。
  新しく作るなら 3.5 Flash-Lite か 3.8 Flash を使うよう勧めている
- Gemini 3 Pro Preview・Gemini 2.0 Flash・Computer Use のプレビューは、提供が終わった
- 4 月の版で動画生成として載せた Veo は、DeepMind のページには今もある。
  Gemini API の一覧では、動画は Gemini Omni Flash が載っている

## その他 GitHub Copilot で利用可能なモデル

4 月の版では xAI の Grok Code Fast 1 を載せていたが、2026-05-15 に提供が終わった。
今の Copilot には、ほかの開発元の次のモデルがある。

- **xAI**: Grok 4.5・4.6・4.7
- **Moonshot AI**: Kimi K3
- **Microsoft**: MAI-Code-1.1-Flash・MAI Code 2・MAI Code 2 Flash

## 参考リンク

- [Gemini API モデル一覧](https://ai.google.dev/gemini-api/docs/models)
- [Google DeepMind の Gemini](https://deepmind.google/en/models/gemini/)
- [Gemini API 料金](https://ai.google.dev/gemini-api/docs/pricing)
- [GitHub Copilot 対応モデル](https://docs.github.com/en/copilot/reference/ai-models/supported-models)
