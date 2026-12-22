# 参考文献

> - **結論**: 分野と発行元を付けた、仕様から E2E を作る調べものの出典の一覧。
> - **読むとき**: このフォルダーの文書の根拠をたどるとき。
> - **判断ガイド**: [デザインと上流工程](../../guides/design.md)

このフォルダーの文書で使った資料の一覧。
分野ごとに、発行元と資料の種類を付けた。

- 調べた日: 2026-12-17
- 調べ方: 公式のページを開いて読んだ。
  長いページは、一部を要約で読んだものがある（本文にそう書いた）
- 種類の見方
  - **公式**: 製品を出している会社のドキュメント・ヘルプ・公式のリポジトリ
  - **事例**: 企業のテックブログ（自社の取り組みの紹介。数字は自己申告）
  - **ベンダー**: 製品を出している会社のブログ

---

## 1. Figma

使ったところ: [facts/figma-confluence-access.md](facts/figma-confluence-access.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [Tools and prompts](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts) | Figma | 公式 |
| [Rate limits & access](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/) | Figma | 公式 |
| [Figma MCP server FAQs](https://help.figma.com/hc/en-us/articles/39252411778583-Figma-MCP-server-FAQs) | Figma | 公式 |
| [Claude Code and Figma](https://help.figma.com/hc/en-us/articles/39888612464151-Claude-Code-and-Figma-Set-up-the-MCP-server) | Figma | 公式 |
| [Guide to Specs in Figma](https://help.figma.com/hc/en-us/articles/44049066011671-Guide-to-Specs-in-Figma) | Figma | 公式 |
| [mcp-server-guide](https://github.com/figma/mcp-server-guide) | Figma | 公式 |
| [FigJam is now your coding agent's whiteboard too](https://www.figma.com/blog/figjam-your-coding-agents-whiteboard/) | Figma | ベンダー |
| [REST API: File endpoints](https://developers.figma.com/docs/rest-api/file-endpoints/) | Figma | 公式 |
| [REST API: Version history](https://developers.figma.com/docs/rest-api/version-history-endpoints/) | Figma | 公式 |
| [REST API: File node types](https://developers.figma.com/docs/rest-api/file-node-types/) | Figma | 公式 |
| [REST API: Webhooks](https://developers.figma.com/docs/rest-api/webhooks/) | Figma | 公式 |
| [REST API: Webhooks events](https://developers.figma.com/docs/rest-api/webhooks-events/) | Figma | 公式 |
| [REST API: Authentication](https://developers.figma.com/docs/rest-api/authentication/) | Figma | 公式 |
| [REST API: Rate limits](https://developers.figma.com/docs/rest-api/rate-limits/) | Figma | 公式 |

---

## 2. Atlassian（Confluence）

使ったところ: [facts/figma-confluence-access.md](facts/figma-confluence-access.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [Supported tools](https://support.atlassian.com/atlassian-rovo-mcp-server/docs/supported-tools/) | Atlassian | 公式 |
| [Get started with the Atlassian MCP server](https://support.atlassian.com/atlassian-ai-gateway/docs/get-started-with-the-atlassian-remote-mcp-server/) | Atlassian | 公式 |
| [Authentication and authorization](https://support.atlassian.com/atlassian-ai-gateway/docs/authentication-and-authorization/) | Atlassian | 公式 |
| [Authenticate with a service account](https://support.atlassian.com/atlassian-ai-gateway/docs/authenticate-with-a-service-account/) | Atlassian | 公式 |
| [Configure MCP server permissions](https://support.atlassian.com/security-and-access-policies/docs/configure-atlassian-mcp-server-permissions/) | Atlassian | 公式 |
| [Rovo usage limits](https://support.atlassian.com/rovo/docs/rovo-usage-limits/) | Atlassian | 公式 |
| [Rovo MCP（開発者向け）](https://developer.atlassian.com/cloud/rovo-mcp/) | Atlassian | 公式 |
| [Confluence REST API v2: Page](https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/) | Atlassian | 公式 |
| [Confluence REST API v2 の OpenAPI](https://dac-static.atlassian.com/cloud/confluence/openapi-v2.v3.json) | Atlassian | 公式 |
| [Advanced searching using CQL](https://developer.atlassian.com/cloud/confluence/advanced-searching-using-cql/) | Atlassian | 公式 |
| [Confluence REST API v1: Search](https://developer.atlassian.com/cloud/confluence/rest/v1/api-group-search/) | Atlassian | 公式 |

---

## 3. Claude Code と Anthropic

使ったところ: [facts/claude-code-parts.md](facts/claude-code-parts.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [Subagents](https://code.claude.com/docs/en/sub-agents) | Anthropic | 公式 |
| [Skills](https://code.claude.com/docs/en/skills) | Anthropic | 公式 |
| [MCP](https://code.claude.com/docs/en/mcp) | Anthropic | 公式 |
| [Hooks](https://code.claude.com/docs/en/hooks) | Anthropic | 公式 |
| [Permissions](https://code.claude.com/docs/en/permissions) | Anthropic | 公式 |
| [Permission modes](https://code.claude.com/docs/en/permission-modes) | Anthropic | 公式 |
| [Headless](https://code.claude.com/docs/en/headless) | Anthropic | 公式 |
| [GitHub Actions](https://code.claude.com/docs/en/github-actions) | Anthropic | 公式 |
| [GitLab CI/CD](https://code.claude.com/docs/en/gitlab-ci-cd) | Anthropic | 公式 |
| [Plugins](https://code.claude.com/docs/en/plugins) | Anthropic | 公式 |
| [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents) | Anthropic | 公式 |
| [Effective context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) | Anthropic | 公式 |

---

## 4. シナリオの書き方

使ったところ: [facts/scenario-formats.md](facts/scenario-formats.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [Gherkin Reference](https://cucumber.io/docs/gherkin/reference/) | Cucumber | 公式 |
| [Writing better Gherkin](https://cucumber.io/docs/bdd/better-gherkin/) | Cucumber | 公式 |
| [gherkin-languages.json](https://github.com/cucumber/gherkin/blob/main/gherkin-languages.json) | Cucumber | 公式 |
| [Test agents](https://playwright.dev/docs/test-agents) | Playwright | 公式 |

---

## 5. 事例

使ったところ: [facts/zozo-ui-diff-case.md](facts/zozo-ui-diff-case.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [Figmaを正解にアプリのUIを点検する、Claude Codeで作るUI差分検知](https://techblog.zozo.com/entry/detect-figma-ui-diff-with-ai) | ZOZO | 事例 |
