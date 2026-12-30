# Claude Code を制限する仕組み

> - **結論**: 権限の規則・Bash のサンドボックス・フック・管理設定がそろっている。
>   ただし、どれも単独では境界にならない。
> - **読むとき**: Claude Code に許す操作と、組織で固定する設定を決めるとき。
> - **判断ガイド**: [セキュリティ対策](../../../guides/security.md)

> **事実**。
> Claude Code の公式ドキュメントで確かめた。
> 調べた日: 2026-12-23（手元の版は 2.1.357）

Copilot と同じような仕組みは、一通りある。
違いは、見る範囲と既定値にある。

## まとめ

- **権限の規則**: 拒否 → 確認 → 許可の順に見る。
  書き方を変えたコマンドはすり抜ける
- **Bash のサンドボックス**: 既定は切れている。
  組み込みの読み書き・MCP・フックは対象外
- **フック**: コマンドの全文を見て止められる。
  方針を守らせるなら、終了コード 2 を使う
- **管理設定**: 利用者が上書きできない。
  サーバーから配る形は、公式に「境界ではない」とされる
- **無人の実行**: コンテナか VM の中で、root 以外で動かす

## 1. 権限の規則

`.claude/settings.json` などの `permissions` に書く。

| 書き方 | 対象 |
|---|---|
| `Bash(npm run *)` | シェルのコマンド |
| `Read(./.env)`・`Edit(...)` | 組み込みの読み書き |
| `WebFetch(domain:example.com)` | 取得するドメイン |
| `mcp__サーバー名__ツール名` | MCP のツール |

- 拒否・確認・許可の順に見て、先に当たったものが効く。
  細かく書いた規則が勝つわけではない
- `&&` や `|` でつないだコマンドは、分けて 1 つずつ見る
- 守らせているのは Claude Code で、モデルや `CLAUDE.md` の指示ではない

**すり抜ける例**（公式の表から）:

| 規則 | 止まる | 止まらない |
|---|---|---|
| `Bash(curl *)` | `curl https://…` | `/usr/bin/curl …`・`sh -c 'curl …'` |
| `Bash(rm *)` | `rm -rf build/` | `/bin/rm -rf build/` |
| `Bash(git push *)` | `git push origin main` | `git -C . push origin main` |

出典: [Configure permissions](https://code.claude.com/docs/en/permissions)

## 2. 権限のモード

| モード | 動き |
|---|---|
| `default` | 読み取り以外は確認する |
| `acceptEdits` | ファイルの編集は確認しない |
| `plan` | 計画だけ立てる |
| `auto` | 別のモデルが危ない操作を止める |
| `dontAsk` | 許可した操作のほかは拒否する |
| `bypassPermissions` | 確認しない。隔離した環境だけで使う |

- 拒否の規則は、どのモードでも効く
- v2.1.283 からは、対話の既定が `auto` になった
- `auto` は、force push・本番へのデプロイ・IAM の付与などを既定で止める。
  作業中のリポジトリへの push は、既定のブランチも含めて許す
- `disableBypassPermissionsMode` と `disableAutoMode` を `"disable"` にすると、そのモードを使えなくなる
- `blockReadsOutsideWorkingDirectories` で、作業フォルダーの外の読み取りを確認に回せる

出典: [Permission modes](https://code.claude.com/docs/en/permission-modes)・[Configure auto mode](https://code.claude.com/docs/en/auto-mode-config)

## 3. Bash のサンドボックス

macOS は Seatbelt、Linux と WSL2 は bubblewrap で囲む。
Windows でそのまま動かす形には対応しない。

| 対象 | 既定の動き |
|---|---|
| 書き込み | 作業フォルダーと一時フォルダーだけ |
| 読み取り | 広く読める。主な鍵の置き場所は隠す |
| 通信 | 一覧にない宛先は、モードで許可・確認・拒否が変わる |
| 環境変数 | そのまま見える |

- 既定で隠すのは `~/.ssh`・`~/.aws`・`~/.azure` など。
  `gh`・npm・Docker・Kubernetes の資格情報は隠れない（v2.1.341 以降の一覧）
- `sandbox.credentials` に、隠すファイルと環境変数を足せる
- 一覧にない宛先は、`default` なら聞かれ、`bypassPermissions` なら聞かれずにつながる。
  必ず拒否するには `strictAllowlist` を `true` にする
- 使えないときに警告だけで続けるのが既定。
  `failIfUnavailable` を `true` にすると止まる
- `allowUnsandboxedCommands` を `false` にすると、外での再実行を頼めなくなる

**対象にならないもの**:

- 組み込みの読み書きと WebFetch。
  権限の規則で絞る
- MCP サーバー・フック・`excludedCommands` に書いたコマンド・`!` で人が打ったコマンド
- 許可したドメインへの持ち出し。
  通信先は名前で見るので、すり抜ける余地があると書かれている

出典: [Sandboxing](https://code.claude.com/docs/en/sandboxing)・[Set up Bash sandboxing](https://code.claude.com/docs/en/sandbox-setup)・[Sandbox reference](https://code.claude.com/docs/en/sandbox-reference)

## 4. フック

`PreToolUse` のフックは、実行の前にコマンドの全文を受け取り、許可・拒否・確認を返せる。

| 終わり方 | 結果 |
|---|---|
| 終了コード 2 | 止まる |
| 終了コード 1 | **止まらない** |
| JSON で `deny` を返す | 止まる |
| 時間切れ・起動できない | 止まらない（既定） |

- `onFailure` を `"block"` にすると、失敗や時間切れでも止まる（v2.1.295 以降）
- フックが許可を返しても、拒否と確認の規則は残る
- フックはサンドボックスの外で動く。
  スクリプトの中身も点検の対象にする

出典: [Hooks reference](https://code.claude.com/docs/en/hooks)

## 5. 組織の管理設定

| 配り方 | 置く場所 | 特徴 |
|---|---|---|
| サーバー管理 | 管理画面 | Team・Enterprise だけ |
| MDM | レジストリ・構成プロファイル | 会社の Windows・Mac |
| ファイル | `/etc/claude-code/` など | Linux・コンテナ |

- 既定では、優先の高い 1 つだけが使われる。
  合わせたいときは `managedSourcesBehavior` を `"merge"` にする
- サーバー管理は、PC の中のソフトが守る統制で、境界ではないと書かれている。
  Bedrock などの別の提供元を使うと効かない
- クラウドのセッションには、PC に置いたファイルは届かない
- 効いているかは `/status` で見る

### 固定できるもの

| キー | 効果 |
|---|---|
| `allowManagedPermissionRulesOnly` | 利用者とリポジトリの規則を使わない |
| `allowManagedHooksOnly` | 組織のフックだけを動かす |
| `allowManagedMcpServersOnly` | 許可した MCP サーバーだけにする |
| `strictKnownMarketplaces` | プラグインの入手先を絞る |
| `allowManagedDomainsOnly` | 通信先を組織の一覧だけにする |

- サンドボックスを必須にしても、開発者は `excludedCommands` と `allowWrite` を自分の設定で足せる。
  リポジトリに書かれた緩める設定は、無視させられる

出典: [Managed settings](https://code.claude.com/docs/en/managed-settings)・[Server-managed settings](https://code.claude.com/docs/en/server-managed-settings)・[Enforce sandboxing](https://code.claude.com/docs/en/sandbox-admin-config)・[Managed MCP](https://code.claude.com/docs/en/managed-mcp)

## 6. もっと強い隔離

| 形 | 囲む範囲 |
|---|---|
| Bash のサンドボックス | コマンドだけ |
| sandbox-runtime（ベータ） | Claude Code の全体 |
| Dev Container・コンテナ | 全体。ホストのカーネルは共有 |
| VM | 全体。カーネルも別 |
| クラウドのセッション | 全体。自分の PC の外 |

- `--dangerously-skip-permissions` は、コンテナ・VM・sandbox-runtime の中で、root 以外で使うよう書かれている
- 公式の Dev Container の見本は、起動時に通信を既定で拒否する
- それでも、コンテナの中にあるものの持ち出しは防げない。
  信頼できるリポジトリだけで使うよう書かれている
- クラウドのセッションは、Git の資格情報を VM の外のプロキシに置く。
  push できるブランチは絞らないので、ruleset が要る

出典: [Sandbox environments](https://code.claude.com/docs/en/sandbox-environments)・[Dev containers](https://code.claude.com/docs/en/devcontainer)・[Cloud environments](https://code.claude.com/docs/en/cloud-environments)

## 7. 知らないリポジトリを開くとき

- フォルダーを信頼するかを聞かれるまで、リポジトリの許可の規則は使われない
- 信頼すると、リポジトリのフックなどが PC でコマンドを動かせる。
  先に `.claude/` と `.mcp.json` を読む
- `claude -p`（対話なし）では、この確認が出ない。
  `.mcp.json` のサーバーも、聞かずにつながる
- `--setting-sources user` を付けると、リポジトリの設定と `.mcp.json` を読まない

出典: [Configure permissions](https://code.claude.com/docs/en/permissions#project-allow-rules-and-workspace-trust)

## 8. 記録

OpenTelemetry で、ツールの許可と拒否・実行の結果・モードの変更・MCP の接続を送れる。
コマンドの中身まで残すには `OTEL_LOG_TOOL_DETAILS=1` が要る。

出典: [Monitoring](https://code.claude.com/docs/en/monitoring-usage)
