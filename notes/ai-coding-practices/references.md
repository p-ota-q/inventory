# 参考文献

> - **結論**: Anthropic・GitHub・VS Code の公式の文書と changelog を中心にした、出典の一覧。
> - **読むとき**: このフォルダーの文書の根拠をたどるとき。
> - **判断ガイド**: [AI ツール](../../guides/ai.md)

ここには調べ方と、よく使った入口を置く。
細かい出典は、年表の各項目と、各文書の節の終わりにある。

## 調べ方

- どのリンクも、確認日は 2026-12-23
- 公式の文書と changelog の本文を読んで確かめた。
  例外は、次の「確かめられなかったもの」に書いた
- 出典は公式だけにし、第三者の記事は使っていない
- Claude Code の 2025-04 までの changelog は、日付がまとめて付いている。
  2025-02 と 2025-03 の日付は、npm の公開日に合わせた

## 確かめられなかったもの

- GitHub の changelog とブログの本文。
  この環境から開けず、検索結果の要約で確かめて、年表に〔要約で確認〕と付けた
- advisor が非推奨になった日。
  文書には書かれているが、changelog に見つからなかった
- 節約の割合や精度の数字の再現。
  どれも提供元の発表で、手元では測っていない

## Claude Code と Claude の API

- [Claude Code の changelog](https://code.claude.com/docs/en/changelog)
- [Claude Platform のリリースノート](https://platform.claude.com/docs/en/release-notes/overview)
- [Best practices](https://code.claude.com/docs/en/best-practices)・[Manage costs](https://code.claude.com/docs/en/costs)
- [Model configuration](https://code.claude.com/docs/en/model-config)・[Prompt caching](https://code.claude.com/docs/en/prompt-caching)
- [Subagents](https://code.claude.com/docs/en/sub-agents)・[Advisor](https://code.claude.com/docs/en/advisor)
- [Memory](https://code.claude.com/docs/en/memory)・[Code Review](https://code.claude.com/docs/en/code-review)
- [Anthropic の技術記事の一覧](https://www.anthropic.com/engineering)
- [モデルと effort の選び方](https://claude.com/resources/articles/claude-model-and-effort-level-in-claude-code)

## GitHub Copilot

- [VS Code のリリースノート](https://code.visualstudio.com/updates)
- [Copilot CLI の changelog](https://github.com/github/copilot-cli/blob/main/changelog.md)
- [Optimizing your AI usage](https://docs.github.com/en/copilot/tutorials/optimize-ai-usage)
- [Copilot CLI のベストプラクティス](https://docs.github.com/en/copilot/how-tos/copilot-cli/cli-best-practices)
- [About GitHub Copilot Fusion](https://docs.github.com/en/copilot/concepts/models/copilot-fusion)
- [Managing context](https://docs.github.com/en/copilot/concepts/prompting-and-context/context-management)
- [What changed with Copilot billing](https://docs.github.com/en/copilot/reference/copilot-billing/request-based-billing-legacy/what-changed-with-billing)
- [GitHub の changelog（Copilot）](https://github.blog/changelog/label/copilot/)
