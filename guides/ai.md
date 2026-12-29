# AI ツール

AI コーディングツール・モデル・Gemini アプリの設定を、状況から選ぶための判断ガイドです。

## まとめ

- **ツールは働く場所で選ぶ**: IDE なら Copilot、AI 特化のエディターなら Grok Build、ターミナルなら Claude Code
- **モデルは作業の重さで選ぶ**: 日常は汎用、難しい作業だけ高性能、量が多いなら軽量
- **情報は古くなる**: 料金とモデルは 2026-12 の時点なので、使う前に公式で確かめる

## ツールとモデルを選ぶ

| 状況・条件 | 案 | 文書 |
|---|---|---|
| ツールを決めたい | 働く場所と料金で比べる | [ツールの比較](../notes/coding-ai/ai-coding-tools-comparison.md) |
| Copilot のモデルに迷う | トークンの単価で比べる | [Copilot のモデル一覧](../notes/coding-ai/models-overview.md) |
| Claude を使い分ける | 長い自律作業は Opus、日常は Sonnet | [Claude のモデル](../notes/coding-ai/models-anthropic-claude.md) |
| GPT を使い分ける | 難しい案件は Astra、日常は Sol | [GPT のモデル](../notes/coding-ai/models-openai-gpt.md) |
| Gemini のモデルを知りたい | Gemini 4 世代を見る | [Gemini のモデル](../notes/coding-ai/models-google-gemini.md) |

## 使い方を決める

| 状況・条件 | 案 | 文書 |
|---|---|---|
| Claude Code の費用と精度を両立したい | 既定の Opus と、確かめる手段 | [Claude Code の今のおすすめ](../notes/ai-coding-practices/design/best-practices-claude-code.md) |
| Copilot の費用と精度を両立したい | Copilot Fusion と、段階ごとの会話 | [Copilot の今のおすすめ](../notes/ai-coding-practices/design/best-practices-copilot.md) |
| 前に覚えた使い方が古いか知りたい | 月ごとの変化を見る | [月ごとの早見表](../notes/ai-coding-practices/facts/timeline-overview.md) |
| Copilot の動きが変わった | 新しいハーネスの違いを見る | [Copilot のハーネス](../notes/coding-ai/github-copilot-harness.md) |
| PR を AI のレビューで自動マージしたい | 自作の Actions と Gemini API | [AI レビューで自動マージ](../notes/coding-ai/ai-review-auto-merge.md) |
| 更新の PR がたまる | 調査と修正を AI に、承認は人に | [Dependabot の自動化](../notes/ai-use-cases/生成AIユースケース.md) |
| AI にテストを書かせる | 期待値は人が決めて守る | [テストのガイド](testing.md) |
| AI に承認なしで任せたい | 本番に触れない環境を用意する | [AI エージェントの権限と隔離](../notes/ai-agent-permissions/README.md) |
| ほかの AI の守りも知りたい | 道具と権限を先に絞る | [セキュリティのガイド](security.md) |

## Gemini アプリを合わせる

| 状況・条件 | 案 | 文書 |
|---|---|---|
| 口調や長さを変えたい | Gemini への指示に書く | [どの層で直すか](../notes/gemini-customization/design/layering.md) |
| 用途ごとの型が欲しい | スキルにする | [どの層で直すか](../notes/gemini-customization/design/layering.md) |
| 考えが浅い | モデルと思考レベルを選ぶ | [モデルと指示](../notes/gemini-customization/facts/models-and-prompting.md) |
| 機能の条件を知りたい | 指示・メモリー・スキルを見る | [カスタマイズ機能](../notes/gemini-customization/facts/app-personalization.md) |

## 詳細ページ

この分野の文書の一覧です。
どんなときに読むかは、各文書の冒頭にあります。

### ai-coding-practices

- [トークンを節約しつつ精度を保つ使い方](../notes/ai-coding-practices/README.md)
- [Claude Code の今のおすすめ](../notes/ai-coding-practices/design/best-practices-claude-code.md)
- [Copilot の今のおすすめ](../notes/ai-coding-practices/design/best-practices-copilot.md)
- [月ごとの早見表（Claude Code と Copilot）](../notes/ai-coding-practices/facts/timeline-overview.md)
- [Claude Code の月ごとの年表](../notes/ai-coding-practices/facts/timeline-claude-code.md)
- [GitHub Copilot の月ごとの年表](../notes/ai-coding-practices/facts/timeline-copilot.md)
- [参考文献](../notes/ai-coding-practices/references.md)

### ai-use-cases

- [Copilot による Dependabot 対応の自動化](../notes/ai-use-cases/生成AIユースケース.md)

### coding-ai

- [AIコーディングツール比較](../notes/coding-ai/ai-coding-tools-comparison.md)
- [AI レビューで自動マージする手段](../notes/coding-ai/ai-review-auto-merge.md)
- [VS Code の Copilot ハーネス調査](../notes/coding-ai/github-copilot-harness.md)
- [Anthropic Claude モデル比較](../notes/coding-ai/models-anthropic-claude.md)
- [Google Gemini モデル比較](../notes/coding-ai/models-google-gemini.md)
- [OpenAI GPT モデル比較](../notes/coding-ai/models-openai-gpt.md)
- [GitHub Copilot 対応 AI モデル一覧](../notes/coding-ai/models-overview.md)

### gemini-customization

- [Gemini アプリのカスタマイズ](../notes/gemini-customization/README.md)
- [どの層で何を直すか（Gemini アプリのカスタマイズ）](../notes/gemini-customization/design/layering.md)
- [Gemini アプリのカスタマイズ機能](../notes/gemini-customization/facts/app-personalization.md)
- [Gemini のモデルと、指示の効き方](../notes/gemini-customization/facts/models-and-prompting.md)
