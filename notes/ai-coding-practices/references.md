# 参考文献

> - **結論**: Anthropic・GitHub・VS Code の公式の文書と changelog を中心にした、出典の一覧。
> - **読むとき**: このフォルダーの文書の根拠をたどるとき。
> - **判断ガイド**: [AI ツール](../../guides/ai.md)

ここには調べ方と、よく使った入口を置く。
細かい出典は、年表の各項目と、各文書の節の終わりにある。

## 調べ方

- 2026-12-23 に調べ、2026-12-24 に全項目をもう一度照らし合わせた
- 公式の文書と changelog の本文を読んで確かめた
- GitHub の changelog とブログ（`github.blog`）は、12-23 に本文を開いて確かめた。
  12-24 は開けず、公式サイトに絞った検索の要約で日付と中身を見た。
  そのため、年表の確認日は 12-23 のままにしている
- 出典は公式だけにし、第三者の記事は使っていない
- Claude Code の 2025-04 までの changelog は、日付がまとめて付いている。
  2025-02 と 2025-03 の日付は、npm の公開日（registry.npmjs.org）に合わせた

## 確かめられなかったもの

- advisor が非推奨になった日。
  文書には書かれているが、changelog に見つからなかった
- VS Code 1.86〜1.99 の公開日。
  リリースノートに日が書かれていない。
  npm の型定義の公開日とは合うが、間接の裏付けにとどまる
- GPT-5 mini（1.103.1）と、handoffs・Plan agent（1.105 のページ）が出た日
- Opus 5.6・Sonnet 5.6 の、GitHub の発表の本文。
  対応モデルと料金は、GitHub Docs の本文で確かめた
- 節約の割合や精度の数字の再現。
  どれも提供元の発表で、手元では測っていない

## Claude Code と Claude の API

- [Claude Code の changelog](https://code.claude.com/docs/en/changelog)
- [Claude Platform のリリースノート](https://platform.claude.com/docs/en/release-notes/overview)
- [Best practices](https://code.claude.com/docs/en/best-practices)・[Manage costs](https://code.claude.com/docs/en/costs)
- [Model configuration](https://code.claude.com/docs/en/model-config)・[Prompt caching](https://code.claude.com/docs/en/prompt-caching)
- [モデル概要](https://platform.claude.com/docs/en/models/overview)・[advisor tool（API）](https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool)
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
- [対応モデル](https://docs.github.com/en/copilot/reference/ai-models/supported-models)・[モデルと料金](https://docs.github.com/en/copilot/reference/copilot-billing/models-and-pricing)
- [Rubber duck](https://docs.github.com/en/copilot/concepts/agent-capabilities/choosing-and-delegating-agent-work/getting-a-second-opinion)
- [Managing context](https://docs.github.com/en/copilot/concepts/prompting-and-context/context-management)
- [What changed with Copilot billing](https://docs.github.com/en/copilot/reference/copilot-billing/request-based-billing-legacy/what-changed-with-billing)
- [GitHub の changelog（Copilot）](https://github.blog/changelog/label/copilot/)
