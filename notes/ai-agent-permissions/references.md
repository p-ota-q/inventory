# 参考文献

> - **結論**: GitHub・Anthropic・Microsoft などの公式ドキュメントを中心にした、出典の一覧。
> - **読むとき**: このフォルダーの文書の根拠をたどるとき。
> - **判断ガイド**: [セキュリティ対策](../../guides/security.md)

ここには調べ方と、よく使った入口を置く。
細かい出典は、各文書の節の終わりにある。

## 調べ方

- どのリンクも、確認日は 2026-12-23（Figma は 2026-12-24）
- 公式ドキュメントの本文を読んで確かめた。
  例外は、次の「確かめられなかったもの」に書いた
- 手元の Linux で動かしたもの
  - `az` 2.94.1: 設定のフォルダーを分ける・ファイルログの中身
  - `az` を絞るフック: 24 個のコマンドと、壊れた入力
  - Docker のコンテナ: 許可の一覧のプロキシ・権限を外した実行・DB と Azurite への書き込み
  - Bicep の例: 0.50.24 でのビルド
  - 自動の削除のスクリプト: `az` の代わりの仮のコマンド
  - Figma の `fileKey` を絞るフック: 許可・拒否・壊れた入力
- 実際の Azure・AWS・GitHub・Figma の組織には、つないで試していない

## 確かめられなかったもの

- GitHub の Changelog の本文。
  正式版の日付は、検索結果の要約で確かめた
- Docker の公開サイト。
  代わりに、GitHub にある元のファイルを読んだ
- OpenAI Codex の公式ドキュメント
- Docker Sandboxes の公式ドキュメント

## GitHub Copilot

- [About local sandboxing](https://docs.github.com/en/copilot/concepts/security-governance-and-network-settings/about-cloud-and-local-sandboxes)
- [About cloud sandboxes](https://docs.github.com/en/copilot/concepts/security-governance-and-network-settings/about-cloud-sandboxes)
- [Risks and mitigations](https://docs.github.com/en/copilot/concepts/security-governance-and-network-settings/risks-and-mitigations)
- [Customizing the firewall](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-the-firewall)
- [Enterprise managed settings reference](https://docs.github.com/en/copilot/reference/enterprise-administrators/enterprise-managed-settings)
- [Hooks reference](https://docs.github.com/en/copilot/reference/hooks-reference)
- [VS Code の Security](https://code.visualstudio.com/docs/agents/run/security)・[Manage AI settings](https://code.visualstudio.com/docs/enterprise/manage-ai-settings)

## Claude Code

- [Permissions](https://code.claude.com/docs/en/permissions)・[Permission modes](https://code.claude.com/docs/en/permission-modes)
- [Sandboxing](https://code.claude.com/docs/en/sandboxing)・[Sandbox environments](https://code.claude.com/docs/en/sandbox-environments)
- [Hooks](https://code.claude.com/docs/en/hooks)・[Managed settings](https://code.claude.com/docs/en/managed-settings)
- [Security](https://code.claude.com/docs/en/security)・[Secure deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment)

## GitHub と CI/CD

- [ruleset の規則](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)・[ruleset とは](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)
- [ruleset の REST API](https://docs.github.com/en/rest/repos/rules)
- [コードオーナー](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners)
- [必須の検査の困りごと](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks)
- [Deployments and environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)・[OIDC](https://docs.github.com/en/actions/reference/security/oidc)
- [Actions の安全な使い方](https://docs.github.com/en/actions/reference/security/secure-use)

## クラウドと CLI

- [Azure のサンドボックス環境](https://learn.microsoft.com/en-us/azure/cloud-adoption-framework/ready/considerations/sandbox-environments)
- [Azure Policy の組み込みのポリシー](https://learn.microsoft.com/en-us/azure/governance/policy/samples/built-in-policies)
- [Azure の予算](https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/tutorial-acm-create-budgets)
- [AWS の SCP](https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html)・[権限の境界](https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_boundaries.html)
- [Google Cloud の組織のポリシー](https://docs.cloud.google.com/organization-policy/overview)
- [Azure RBAC の組み込みロール](https://learn.microsoft.com/en-us/azure/role-based-access-control/built-in-roles/general)
- [Azure CLI の設定](https://learn.microsoft.com/en-us/cli/azure/azure-cli-configuration)
- [Azure の Activity log](https://learn.microsoft.com/en-us/azure/azure-monitor/fundamentals/activity-log)
- [AWS の AssumeRole の権限](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_temp_control-access_assumerole.html)
- [Google Cloud のサービスアカウントの借用](https://docs.cloud.google.com/docs/authentication/use-service-account-impersonation)

## Figma

- [Get started with the Figma MCP server](https://help.figma.com/hc/en-us/articles/32132100833559-Get-started-with-the-Figma-MCP-server)・[Tools and prompts](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/)
- [Manage OAuth apps and MCP clients](https://help.figma.com/hc/en-us/articles/44716871463319-Manage-OAuth-apps-and-MCP-clients-for-your-organization)
- [File and folder permissions](https://help.figma.com/hc/en-us/articles/35361119554711-File-and-folder-permissions)・[Guide to branching](https://help.figma.com/hc/en-us/articles/360063144053-Guide-to-branching)
- [REST API の Scopes](https://developers.figma.com/docs/rest-api/scopes/)・[Plan access tokens](https://developers.figma.com/docs/rest-api/plan-access-tokens/)
- [How plugins run](https://developers.figma.com/docs/plugins/how-plugins-run/)・[Plugin manifest](https://developers.figma.com/docs/plugins/manifest/)
- [agent と Make の通信の設定](https://help.figma.com/hc/en-us/articles/39717296726679-Manage-internet-access-for-the-Figma-agent-and-Figma-Make)
- [Release notes](https://www.figma.com/release-notes/)

## 共通の仕組み

- [Dev Container metadata reference](https://containers.dev/implementors/json_reference/)
- [Docker の Security（元のファイル）](https://github.com/docker/docs/blob/main/content/manuals/engine/security/_index.md)
- [githooks](https://git-scm.com/docs/githooks)
- [Open Policy Agent](https://github.com/open-policy-agent/opa)
