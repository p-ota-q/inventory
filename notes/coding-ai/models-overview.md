# GitHub Copilot 対応 AI モデル一覧

> - **結論**: Copilot はトークンの単価で課金されるので、軽い作業は軽量、難しい作業だけ高性能のモデルにする。
> - **読むとき**: GitHub Copilot で選べるモデルの単価を、会社をまたいで比べるとき。
> - **判断ガイド**: [AI ツール](../../guides/ai.md)

> 最終更新: 2026年12月24日（Anthropic の表と、12 月に終わったモデルだけ。ほかは 2026-12-11 の版）  
> 公式ドキュメント: [GitHub Copilot の対応モデル](https://docs.github.com/en/copilot/reference/ai-models/supported-models) ／ [モデルと料金](https://docs.github.com/en/copilot/reference/copilot-billing/models-and-pricing)

## 4 月の版から変わったこと

- **課金の単位**: 2026-06-01 から、全プランが「GitHub AI Credits」の消費量で課金される。
  プレミアムリクエストと倍率（0x・1x・3x など）は、年払いの Pro・Pro+ に残る「旧方式」になった
- **プラン**: Free・Pro・Pro+ に、上位の Max（月 $100）が加わった
- **モデル**: 4 月の表のモデルの多くは提供が終わった（[提供が終わったモデル](#提供が終わったモデル)）

出典は [Updates to GitHub Copilot billing and plans（2026-06-01）](https://github.blog/changelog/2026-06-01-updates-to-github-copilot-billing-and-plans/)。

## 課金のしくみ

- 1 回のやり取りで使った入力・出力・キャッシュのトークンに、モデルごとの単価をかける
- 合計を AI Credits に換算する（1 AI Credit = $0.01）
- 毎月の割り当てを超えた分は、追加の予算を設定していれば月末に請求される
- コード補完と次の編集の提案は AI Credits を使わず、有料プランでは無制限
- Copilot のコードレビューは、AI Credits に加えて GitHub Actions の分数も使う

## プランごとの月額と割り当て

| プラン | 月額 | 毎月の AI Credits |
|--------|------|------------------|
| Free | $0 | 少量（金額の記載なし） |
| Pro | $10 | $15 分 |
| Pro+ | $39 | $70 分 |
| Max | $100 | $200 分 |

- Free はチャットとエージェントの量が限られ、補完は月 2,000 回まで
- Free と Student では、モデルは自動選択だけで選べない
- Business と Enterprise は、ユーザーごとの割り当てを請求先でまとめて使う

出典は [Copilot のプラン](https://github.com/features/copilot/plans)（2026-12-11 に確認）。

## 料金表に載っているモデル

[モデルと料金](https://docs.github.com/en/copilot/reference/copilot-billing/models-and-pricing) に載っているもの（Anthropic は 2026-12-24、ほかは 2026-12-10 時点）。
単価は 100 万トークンあたりの米ドルで、入力の短い既定の段階のもの。
区分は GitHub が付けている軽量・汎用・高性能の 3 つ。

### Anthropic

| モデル | 区分 | 入力 | 出力 |
|--------|------|------|------|
| Claude Haiku 5.5 | 軽量 | $0.10 | $0.50 |
| Claude Sonnet 5 | 汎用 | $2.00 | $10.00 |
| Claude Sonnet 5.5 | 汎用 | $2.00 | $10.00 |
| Claude Sonnet 5.6 | 汎用 | $2.00 | $10.00 |
| Claude Opus 5.5 | 高性能 | $4.00 | $20.00 |
| Claude Opus 5.6 | 高性能 | $4.00 | $20.00 |
| Claude Fable 5.1 | 高性能 | $10.00 | $50.00 |
| Claude Fable 5.2 | 高性能 | $8.00 | $40.00 |

Haiku 5.5 は、入力が 10 万トークンを超えると $0.50・$2.50 に上がる。
Haiku 4.5・Sonnet 4.6・Opus 4.8 も表に残っているが、使えるのは年払いの契約だけ。

Opus 5.6 には、次の条件がある（[対応モデル](https://docs.github.com/en/copilot/reference/ai-models/supported-models)）。

- 選べるのは、Pro+・Max・Business・Enterprise
- Business と Enterprise では、データを保持しない承認を受けた組織を除き、初めはオフ
- Copilot Fusion の中で使われるのは、Business と Enterprise だけ

### OpenAI

| モデル | 区分 | 入力 | 出力 |
|--------|------|------|------|
| GPT-5.3-Codex | 高性能 | $1.75 | $14.00 |
| GPT-5.6 Luna | 軽量 | $0.20 | $1.20 |
| GPT-6 Luna | 軽量 | $0.10 | $0.50 |
| GPT-6.1 Terra | 汎用 | $1.00 | $5.00 |
| GPT-6.2 Sol | 高性能 | $2.00 | $10.00 |
| GPT-6.2 Astra | 高性能 | $8.00 | $40.00 |

GPT-5.6 Sol・GPT-6 Sol・GPT-6 Astra・GPT-6.1 Sol も載っている。
GPT-5.4 nano は、Pro+ の Codex 用の VS Code 拡張機能でだけ使え、Copilot Chat では使えない。
GPT の多くは、入力が 27.2 万トークンを超えると単価が上がる。

### Google

| モデル | 区分 | 入力 | 出力 |
|--------|------|------|------|
| Gemini 3.8 Flash | 汎用 | $0.75 | $3.75 |
| Gemini 4 Hydrogen | 汎用 | $1.50 | $7.50 |
| Gemini 4 Neon | 汎用 | $3.00 | $15.00 |
| Gemini 4 Argon | 高性能 | $4.00 | $20.00 |
| Gemini 4 Carbon | 高性能 | $4.00 | $20.00 |

Gemini 3.8 Flash の単価は、2026-12-31 までのキャンペーン価格。

### そのほか

| モデル | 開発元 | 入力・出力 |
|--------|--------|-----------|
| Grok 4.5〜4.7 | xAI | $2.00・$6.00 |
| Kimi K3 | Moonshot AI | $3.00・$15.00 |
| MAI-Code-1.1-Flash | Microsoft | $0.20・$1.20 |
| MAI Code 2 | Microsoft | $0.50・$2.50 |
| MAI Code 2 Flash | Microsoft | $0.05・$0.25 |

- MAI Code 2 と MAI Code 2 Flash は、2027-05-17 までのキャンペーン価格（そのあと倍になる）
- Kimi K3 は公開されたモデルの重みを使うもので、Enterprise では既定で無効
- GitHub が独自に調整したモデル（4 月にあった Raptor mini など）は、今は載っていない

## 提供が終わったモデル

4 月の表にあったモデルの提供が終わった日。
[対応モデル](https://docs.github.com/en/copilot/reference/ai-models/supported-models) の一覧（2026-11-09 の版）から。

- **2026-04-15**: GPT-5.1
- **2026-05-01**: Claude Sonnet 4
- **2026-05-15**: Grok Code Fast 1
- **2026-06-01**: GPT-4.1
- **2026-06-05**: GPT-5.2、GPT-5.2-Codex
- **2026-06-29**: Claude Opus 4.6（fast）
- **2026-07-31**: Gemini 2.5 Pro、Gemini 3 Flash
- **2026-09-01**: Claude Opus 4.5・4.6、Claude Sonnet 4.5・4.6、Gemini 3.1 Pro、Raptor mini
- **2026-10-19**: GPT-5 mini、GPT-5.4、GPT-5.4 mini

12 月に終わったモデル（2026-12-24 に確認）。
上の表に載っているものも、今は選べない。

- **2026-12-14**: Claude Fable 5、Claude Haiku 4.5、Gemini 3.8 Flash、Gemini 4 Argon、Grok 4.6
- **2026-12-18**: Kimi K3、MAI-Code-1.1-Flash

4 月の表の Goldeneye は、今の一覧には名前がない。

## 選び方の目安

倍率がなくなったので、トークンの単価でコストを比べる。
同じ作業でも、考える量（推論）の多いモデルは出力のトークンが増える。

- **コスト重視**: 軽量のモデル（Claude Haiku 5.5・GPT-6 Luna・MAI Code 2 Flash など）
- **日常の開発**: 汎用のモデル（Claude Sonnet 5.6・GPT-6.1 Terra・Gemini 4 Hydrogen など）
- **難しいタスク**: 高性能のモデル（Claude Opus 5.6・GPT-6.2 Sol・Gemini 4 Carbon など）

モデルの入れ替わりが速いので、使う前に公式の一覧で確かめる。

## 各社モデルの詳細ドキュメント

- [Anthropic Claude モデル比較](models-anthropic-claude.md)
- [OpenAI GPT モデル比較](models-openai-gpt.md)
- [Google Gemini モデル比較](models-google-gemini.md)

## 参考リンク

- [GitHub Copilot 対応モデル一覧](https://docs.github.com/en/copilot/reference/ai-models/supported-models)
- [GitHub Copilot のモデルと料金](https://docs.github.com/en/copilot/reference/copilot-billing/models-and-pricing)
- [GitHub Copilot 料金プラン](https://github.com/features/copilot/plans)
- [Updates to GitHub Copilot billing and plans](https://github.blog/changelog/2026-06-01-updates-to-github-copilot-billing-and-plans/)
