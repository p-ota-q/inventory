# GitHub Copilot を制限する仕組み

> - **結論**: ローカルとクラウドのサンドボックスは別物。
>   CLI の権限・ファイアウォール・管理設定を、使う場所ごとに決める。
> - **読むとき**: Copilot CLI・VS Code・cloud agent が触れる範囲を絞るとき。
> - **判断ガイド**: [セキュリティ対策](../../../guides/security.md)

> **事実**。
> GitHub と VS Code の公式ドキュメントで確かめた。
> 調べた日: 2026-12-23

Copilot は、動く場所によって使える制限が違う。
先に「どこで動くか」を分けてから、設定を見る。

## まとめ

- **ローカルのサンドボックス**: 既定は切れている。
  入れても、外への通信は既定で許可される
- **クラウドのサンドボックス**: GitHub が用意する使い捨ての Linux。
  Issue の割り当てと PR の `@copilot` は、今も GitHub Actions で動く
- **ファイアウォール**: クラウドで既定で有効。
  ただし、すべてのプロセスは見ない
- **cloud agent の組み込みの守り**: 1 つのブランチにだけ push でき、自分では承認もマージもできない
- **組織の管理設定**: サンドボックスの強制と、確認を省くモードの禁止ができる

## 1. 動く場所と使える制限

| 場所 | 隔離 | 主な制限 |
|---|---|---|
| CLI・アプリ・VS Code | ローカルのサンドボックス | 権限の規則・管理設定 |
| クラウドのセッション（既定） | 使い捨ての Linux | ファイアウォール・一部の管理設定 |
| Issue・PR から起動 | GitHub Actions の runner | ファイアウォール・ruleset |

- クラウドのセッションは、setup steps・自前の runner・Windows が要るときに Actions も選べる
- クラウドの利用は、Copilot in the cloud のポリシーで、使える人とリポジトリを決める

出典: [About cloud sandboxes](https://docs.github.com/en/copilot/concepts/security-governance-and-network-settings/about-cloud-sandboxes)・[What's changing with Copilot in the cloud](https://docs.github.com/en/copilot/get-started/whats-changing-with-copilot-in-the-cloud)

## 2. ローカルのサンドボックス

Copilot が実行するコマンドを、OS の機能で囲む。
VM やコンテナではなく、軽い隔離になる。

| OS | 仕組み | 条件 |
|---|---|---|
| macOS | Seatbelt | 15 以降 |
| Linux・WSL2 | bubblewrap | 0.5.0 以降と、通信用の道具 |
| Windows | Microsoft eXecution Container | Windows 11 の新しい更新 |

- CLI では `/sandbox enable` で入れ、`/sandbox policy` で今の範囲を見る。
  `--sandbox`・`--no-sandbox` で起動ごとに変えられる
- CLI とアプリの設定は別々。
  リポジトリの設定ファイルには、サンドボックスの設定を書けない
- 正式版になったのは 2026-10-07。
  Changelog の本文は開けず、検索結果の要約で確かめた
- VS Code の文書では、Windows は Experimental のまま

### 既定で許しているもの

| 対象 | 既定 | 絞り方 |
|---|---|---|
| 作業フォルダーと `.git` | 読み書き | `addCurrentWorkingDirectory` |
| 開発ツールの設定とキャッシュ | 読み取り | `allowDevToolAccess` |
| 外への通信 | **許可** | `allowOutbound` かホストの規則 |
| 自分の PC の中の通信 | 許可 | `allowLocalNetwork` |
| サンドボックスの外での実行 | 確認して許可 | `allowBypass` |

- 開発ツールの設定には、パッケージのレジストリのトークンも含まれる
- ホストの規則は、許可を 1 つ書くと残りが拒否になる。
  拒否が許可より優先される
- Windows では、プロキシの設定を無視するプログラムの直接の通信を止められない

### 資格情報の扱い

- Git と `gh` は既定で使える。
  コマンドには代わりの値を渡し、PC の中のプロキシが、決まった宛先にだけ本物を付ける
- ほかの環境変数も、`credentials.envVars` の `injectHosts` で同じように隠せる
- サンドボックスの外で実行すると、この隠し方も効かない

### 対象にならないもの

- 組み込みの読み書きのツールは、サンドボックスの外で動く。
  同じ方針を守るが、できる範囲での対応（best effort）と書かれている
- リモートの MCP サーバーは対象外。
  PC で起動する MCP サーバーと言語サーバーは、既定で中に入る

VS Code の文書は、サンドボックスは守りを 1 層足すもので、単独の境界にはならないと書いている。

出典:

- [About local sandboxing](https://docs.github.com/en/copilot/concepts/security-governance-and-network-settings/about-cloud-and-local-sandboxes)・[Using local sandboxing](https://docs.github.com/en/copilot/how-tos/cloud-and-local-sandboxes/using-local-sandboxing)
- [Configuring local sandbox settings](https://docs.github.com/en/copilot/how-tos/cloud-and-local-sandboxes/configuring-local-sandbox-settings)・[VS Code の Agent sandboxing](https://code.visualstudio.com/docs/agents/run/agent-sandboxing)
- [正式版の Changelog](https://github.blog/changelog/2026-10-07-local-sandboxing-for-github-copilot-now-generally-available/)（本文は未確認）

## 3. クラウドのファイアウォール

- 既定で有効。
  OS のパッケージ・コンテナのレジストリ・各言語のレジストリなどの推奨の一覧が、許可に入っている
- 許可はドメイン（サブドメインも含む）か、パスまでの URL で足す
- 組織は、有効にするか・推奨の一覧を使うか・リポジトリが規則を足せるかを決められる
- 止めたときは、PR の本文かコメントに警告が出る

**止められないもの**:

- 見るのは、Bash のツールから始まったプロセス。
  クラウドのサンドボックスでは、組み込みの Playwright の MCP も見る
- ほかの MCP サーバーと、setup steps の処理は対象外
- 高度な攻撃は回避できるおそれがあると、公式に書かれている

出典: [Customizing the firewall](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-the-firewall)

## 4. cloud agent の組み込みの守り

| 守り | 内容 |
|---|---|
| 起動できる人 | 書き込み権限のある人だけ |
| push できる先 | `copilot/` か、その PR のブランチ 1 つ |
| PR | 自分で承認もマージもできない |
| 依頼した人 | その PR を承認できない |
| Actions の workflow | 既定では、人の承認まで動かない |
| 書いたコード | CodeQL・依存・鍵の検査が付く |

- シークレットは「Agents」という専用の種類に置く。
  Actions の secrets は見えない
- 隠し文字を取り除くなど、プロンプトインジェクションへの対策もある。
  なくなるとは書かれていない
- 公式の手引きは、ruleset と CODEOWNERS で、Copilot と MCP の設定ファイルも守るよう勧めている

出典: [Risks and mitigations](https://docs.github.com/en/copilot/concepts/security-governance-and-network-settings/risks-and-mitigations)・[Building guardrails](https://docs.github.com/en/copilot/tutorials/cloud-agent/build-guardrails)

## 5. Copilot CLI の権限とフック

許可と拒否を、起動のときに渡せる。

```bash
copilot --allow-tool='shell(git:*)' --deny-tool='shell(git push)'
```

- 拒否は、全部を許す `--allow-all`・`--yolo` よりも優先される
- `--available-tools` で、使えるツールそのものを絞れる
- 覚えさせた承認は `~/.copilot/permissions-config.json` に残る

フックは `.github/hooks/*.json` に書き、`preToolUse` で実行の前に拒否できる。
リポジトリの `.claude/settings.json` に書いたフックも、CLI は読む。

| 失敗のしかた | コマンドのフック | HTTP のフック |
|---|---|---|
| 0 以外で終わる・エラー | 止まる | 通る |
| 時間切れ | **通る** | 通る |

- 管理者は `/etc/github-copilot/policy.d/` などに、利用者が切れないフックを置ける。
  CLI だけの機能で、クラウドでは動かない
- クラウドでは `ask`（人に聞く）は拒否として扱われる

出典: [Allowing tools](https://docs.github.com/en/copilot/how-tos/copilot-cli/use-copilot-cli/allowing-tools)・[Hooks reference](https://docs.github.com/en/copilot/reference/hooks-reference)

## 6. 組織の管理設定

### 配り方

| 方法 | 置く場所 | 向く場面 |
|---|---|---|
| サーバー管理 | `.github-private` のリポジトリ | 全員に同じ設定 |
| MDM | レジストリ・構成プロファイル | 会社の Windows・Mac |
| ファイル | `/etc/github-copilot/` など | Linux・コンテナ |

- 優先の順は、MDM → サーバー → ファイル → 利用者の設定
- `sandbox` と `permissions` は、重なったときに厳しいほうへまとまる
- サーバー管理の変更は、1 時間ほどで届く

### 主なキー

| キー | 効果 |
|---|---|
| `permissions.disableBypassPermissionsMode` | 確認を省くモードを使えなくする |
| `permissions.deny`・`ask`・`allow` | コマンド・ファイル・ドメインの規則 |
| `sandbox.enabled` | サンドボックスを必須にする |
| `sandbox.failIfUnavailable` | 使えない PC では実行を止める |
| `sandbox.allowBypass` | `false` で外での実行を禁じる |
| `allowedMcpServers`・`deniedMcpServers` | MCP サーバーを絞る |
| `strictKnownMarketplaces` | プラグインの入手先を絞る |

### 効く範囲の穴

- `sandbox` は、CLI・VS Code・アプリの新しい版だけに効く。
  JetBrains には効かない
- `permissions` の規則は、**GitHub Actions で動く cloud agent には効かない**
- ホストの許可と拒否の一覧は、サーバー管理では配れない。
  MDM かファイルを使う
- MCP サーバーは、名前ではなく URL か起動コマンドで指定する。
  名前は利用者が自由に付けられる

出典: [Enterprise managed settings reference](https://docs.github.com/en/copilot/reference/enterprise-administrators/enterprise-managed-settings)・[Deploying managed settings](https://docs.github.com/en/copilot/how-tos/administer-copilot/manage-for-enterprise/use-managed-settings/deploy-managed-settings)

## 7. 記録

- cloud agent は、セッションのログ・署名付きのコミット・監査ログを残す
- エージェントの操作の監査ログがある。
  外への送り出しはプレビューで、使える組織に条件がある
- 管理設定の `telemetry` で、OpenTelemetry の送り先を決められる

出典: [Agentic audit log events](https://docs.github.com/en/copilot/reference/enterprise-administrators/agentic-audit-log-events)
