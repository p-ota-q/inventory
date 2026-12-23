# 事実: Claude Code の部品とエージェントの組み方

> - **結論**: サブエージェントごとに、使えるツール・MCP・フックを絞り、要約だけを受け取れる。
> - **読むとき**: サブエージェント・スキル・MCP・ヘッドレスの仕様を、組み立てのために確かめるとき。
> - **判断ガイド**: [デザインと上流工程](../../../guides/design.md)

> **事実のまとめ**。
> 機能ごとのまとめやシナリオを作る仕組みを、Claude Code で組むときに使う部品を、公式のドキュメントで確かめた。
> 権限・フックの使い方の例は[エージェントへの指示](../../testing/design/agent-instructions.md)に書いたので、ここでは仕組みを組む部品に絞る。
> 調べた日: 2026-12-17（2026-12-23 に今の公式の文書と照らし直した）

## まとめ

- **サブエージェント**: `.claude/agents/*.md` に置く。
  自分のコンテキストで動き、親には最後の報告だけを返す。
  使えるツール・MCP サーバー・先に読むスキル・フック・モデルを、ファイルごとに決められる
- **スキル**: `.claude/skills/<名前>/SKILL.md` に置く。
  補助のファイルは要るときだけ読まれる。
  `context: fork` でサブエージェントの中で動かせる
- **MCP の設定**: `.mcp.json` でチームに配る。
  ツールの出力は 10,000 トークンで警告、既定の上限は 25,000 トークン
- **ヘッドレス**: `claude -p` で、JSON の出力や、JSON Schema に沿った出力が取れる。
  `dontAsk` のモードなら、許可していない操作は聞かずに断る
- **CI**: GitHub Actions は公式のアクション、GitLab CI/CD はベータ
- **Anthropic の勧め**: 単純なものから始め、必要なときだけ複雑にする。
  サブエージェントは、多くて 1,000〜2,000 トークンの要約を返す

関連:

- [Figma・Confluence から読む手段](figma-confluence-access.md)
- [エージェントへの指示とガードレール](../../testing/design/agent-instructions.md)

---

## 1. サブエージェント

### 置き場所

優先の高い順に並べる。
名前が同じなら、上のものが使われる。

1. 組織の管理設定
2. CLI の `--agents`（JSON で渡す）
3. プロジェクトの `.claude/agents/`
4. 利用者の `~/.claude/agents/`
5. プラグインの `agents/`

- ファイルは YAML のフロントマターと Markdown。
  フロントマターの後ろがシステムプロンプトになる
- プロジェクトのものはバージョン管理に入れて、チームで共有するよう勧められている
- 出典: [Subagents](https://code.claude.com/docs/en/sub-agents)

### フロントマターの主な項目

| 項目 | 意味 |
|---|---|
| `name`・`description` | 必須。名前と、いつ任せるか |
| `tools` | 使えるツール。省くと全部を継ぐ |
| `disallowedTools` | 使わせないツール |
| `model` | `sonnet`・`opus`・`haiku`・`fable`・`inherit` など |
| `mcpServers` | このサブエージェントの MCP |
| `skills` | 起動時に中身を読み込むスキル |
| `hooks` | このサブエージェントのフック |
| `maxTurns` | ターンの上限 |
| `memory` | 残しておくメモの範囲 |
| `isolation` | `worktree` で別の作業フォルダー |

- `tools` には `mcp__github__*` のように、MCP サーバーのツールをまとめて書ける
- `tools` に `Read(docs/**)` のようなパスつきの決まりを書ける、という記述は見つからなかった。
  `disallowedTools` に指定子を付けても、ツール全体が除かれる
- プラグインのサブエージェントでは、`hooks`・`mcpServers`・`permissionMode` が無視される
- 知らない項目は、エラーにならずに無視される
- 出典: [Subagents](https://code.claude.com/docs/en/sub-agents)

### MCP を絞る

公式の例（このサブエージェントだけで使う Playwright と、すでにある `github`）:

```yaml
---
name: browser-tester
description: Tests features in a real browser using Playwright
mcpServers:
  # Inline definition: scoped to this subagent only
  - playwright:
      type: stdio
      command: npx
      args: ["-y", "@playwright/mcp@latest"]
  # Reference by name: reuses an already-configured server
  - github
---
```

- 名前で書くと、親のセッションの接続を共有する
- プロジェクトや利用者のフォルダーの中の、その場で定義した MCP サーバーは、フォルダーを信頼するまで読み込まれない

### フック

公式の例:

```yaml
---
name: db-reader
description: Execute read-only database queries
tools: Bash
hooks:
  PreToolUse:
    - matcher: "Bash"
      hooks:
        - type: command
          command: "./scripts/validate-readonly-query.sh"
---
```

- よく使うのは `PreToolUse`・`PostToolUse`・`Stop`
- サブエージェントが動いている間だけ効き、終わると外れる
- プロジェクトのサブエージェントのフックは、フォルダーを信頼するまで動かない
- 出典: [Subagents](https://code.claude.com/docs/en/sub-agents)、[Hooks](https://code.claude.com/docs/en/hooks)

### 動き方

- 自分のコンテキストで動き、親の会話・読んだファイル・使ったスキルを見ない
- 親に返るのは、最後の報告だけ
- 前で動かすと終わるまで親が待つ。
  後ろで動かすと並行して動き、終わったら知らせが来る
- サブエージェントは、自分のサブエージェントを呼べる。
  既定では親の会話から 3 段まで
- 組み込みに Explore（読むだけの探索）・Plan・general-purpose がある
- 勧め: 1 つのサブエージェントに 1 つの仕事。
  ツールは要るものだけ。
  大量の出力を親のコンテキストから切り離す用途に向く
- 出典: [Subagents](https://code.claude.com/docs/en/sub-agents)

---

## 2. スキル

### 置き場所

| 種類 | 場所 |
|---|---|
| 個人 | `~/.claude/skills/<名前>/SKILL.md` |
| プロジェクト | `.claude/skills/<名前>/SKILL.md` |
| プラグイン | `<plugin>/skills/<名前>/SKILL.md` |

- 名前が同じなら、組織・個人・プロジェクトの順に優先
- `.claude/commands/` のコマンドはスキルにまとめられた。
  新しく作るなら、補助ファイルを置けるスキルが勧められている
- Agent Skills のオープンな標準（agentskills.io）に沿っている
- 出典: [Skills](https://code.claude.com/docs/en/skills)

### フロントマターの主な項目

| 項目 | 意味 |
|---|---|
| `description` | 何をするか・いつ使うか |
| `argument-hint` | 引数のヒント |
| `disable-model-invocation` | 人が呼んだときだけ動く |
| `allowed-tools` | 聞かずに使えるツール |
| `context: fork` | サブエージェントの中で動かす |
| `agent` | そのときのサブエージェントの種類 |
| `model` | 使うモデル |

- `description` と `when_to_use` は合わせて 1,536 字で切られる。
  大事な用途を先に書く
- 引数は `$ARGUMENTS`（全部）・`$0`・`$1`（順番）で受け取る
- `${CLAUDE_SKILL_DIR}` は SKILL.md のあるフォルダー
- 出典: [Skills](https://code.claude.com/docs/en/skills)

### 補助ファイルと読み込み

- SKILL.md は 500 行より短くし、詳しいものは別のファイルに分ける。
  SKILL.md から「いつ何を読むか」を指す
- 大きな資料は毎回は読み込まれず、要るときに読まれる。
  スクリプトは読まずに実行される
- 呼んだスキルの本文は、その後のターンにも残る。
  毎ターン読み直さない
- 出典: [Skills](https://code.claude.com/docs/en/skills)

### サブエージェントとの組み合わせ

- **スキルをサブエージェントで動かす**: `context: fork` と `agent`。
  会話の履歴を見ないので、指示はそれだけで分かるように書く
- **サブエージェントにスキルを先に読ませる**: サブエージェントの `skills` に名前を並べる。
  `disable-model-invocation: true` のスキルは先に読ませられない
- 出典: [Skills](https://code.claude.com/docs/en/skills)、[Subagents](https://code.claude.com/docs/en/sub-agents)

---

## 3. MCP の設定

- 足すときの既定の範囲は local（自分だけ）。
  `--scope project` で `.mcp.json` に書き、コミットしてチームに配る
- `.mcp.json` の中で `${VAR}` と `${VAR:-既定値}` を使える
- 認証は `/mcp` の OAuth か、`--header` などのヘッダー
- ツールの出力が 10,000 トークンを超えると警告が出る。
  既定の上限は 25,000 トークンで、`MAX_MCP_OUTPUT_TOKENS` で変えられる
- 画像の無い結果が 50,000 字を超えると、ファイルに保存され、会話には参照だけが入る
- 出典: [MCP](https://code.claude.com/docs/en/mcp)

---

## 4. 権限

### MCP のツールの書き方

- サーバーのツール全部: `mcp__<server>__*`（`mcp__<server>` も同じ）
- 1 つのツール: `mcp__<server>__<tool>`
- プラグインで入れたサーバーは、`mcp__plugin_<プラグイン名>_<サーバー名>__<ツール名>` になる
- 出典: [Permissions](https://code.claude.com/docs/en/permissions)、[MCP](https://code.claude.com/docs/en/mcp)

### ファイルのパスの書き方

| 書き方 | 起点 |
|---|---|
| `//path` | ファイルシステムの根 |
| `~/path` | ホーム |
| `/path` | 設定ファイルの場所 |
| `path`・`./path` | 今のフォルダー |

- 例: `Read(./secrets/**)` を deny に書くと、そのフォルダーを読めない
- deny は、どの設定・どのモードでも勝つ。
  `--allowedTools` でも上書きできない
- 出典: [Permissions](https://code.claude.com/docs/en/permissions)

### モード

| モード | 聞かずに動くもの |
|---|---|
| `default` | 作業フォルダーの読み取りなど |
| `acceptEdits` | 読み取り・編集・よくあるファイル操作 |
| `plan` | 読み取りと、分類器が認めたコマンド |
| `auto` | ほぼ全部（分類器が裏で確かめる） |
| `dontAsk` | 読み取りと、事前に許可したもの |
| `bypassPermissions` | ほぼ全部 |

- `dontAsk` では、聞くはずの操作は断られる。
  作業フォルダーの中の読み取りは動く
- 出典: [Permission modes](https://code.claude.com/docs/en/permission-modes)

---

## 5. ヘッドレスと CI

### `claude -p`

```bash
claude -p "F-03 のシナリオを作って" \
  --output-format json \
  --permission-mode dontAsk \
  --allowedTools "Read,Write"
```

- `--output-format` は `text`・`json`・`stream-json`
- `--json-schema` で出力の形を決めると、結果は `structured_output` に入る
- `--bare` は自動の読み込みを省いて速く起動する。
  スクリプトからの呼び出しに勧められている。
  省くのは、フック・スキル・コマンド・サブエージェント・MCP サーバー・自動のメモリ・CLAUDE.md。
  設定ファイルと権限の決まりは読む
- `--bare` を付けないと、信頼していないフォルダーでも、プロジェクトのフックと `.mcp.json` の MCP サーバーが確認なしに動く。
  よそのリポジトリを CI で動かすときに注意する
- プロンプトに `/<スキル名>` を渡すと、そのスキルを呼べる
- `--mcp-config` で MCP の設定を渡す
- `--append-system-prompt` で指示を足す
- 出典: [Headless](https://code.claude.com/docs/en/headless)

### GitHub Actions と GitLab CI/CD

- **GitHub Actions**: `anthropics/claude-code-action@v1`。
  `prompt` を渡すと自動で動き、`claude_args` で CLI の引数を足す。
  Bedrock・Vertex などは OIDC で認証できる
- **GitLab CI/CD**: ベータで、GitLab が保守する。
  ジョブの中で Claude Code を入れて `claude -p` を動かす例がある
- どちらも `--max-turns` とジョブの時間の上限を付けるよう勧めている
- 出典: [GitHub Actions](https://code.claude.com/docs/en/github-actions)、[GitLab CI/CD](https://code.claude.com/docs/en/gitlab-ci-cd)

### プラグイン

- スキル・サブエージェント・フック・MCP サーバーを 1 つにまとめて配る仕組み
- どれも単独でも動く。
  まとめて配りたいときに使う
- プラグインは、使う人の権限でコードを動かせる
- 出典: [Plugins](https://code.claude.com/docs/en/plugins/overview)

---

## 6. エージェントの組み方（Anthropic）

### ワークフローの型

決まった手順で LLM とツールをつなぐ型が 5 つある。

| 型 | 向く場面 |
|---|---|
| prompt chaining | 決まった手順に分けられる |
| routing | 入力の種類で分けて扱う |
| parallelization | 独立した仕事を並べる・何回か試す |
| orchestrator-workers | 仕事を前もって決められない |
| evaluator-optimizer | 評価の基準がはっきりしている |

- prompt chaining では、途中にプログラムの検査（ゲート）を入れられる
- エージェント（LLM が手順を決める）は、手順を予測できない仕事に向くが、費用が高く、誤りが積み重なりうる
- 「最も単純な方法を見つけ、成果がはっきり良くなるときだけ複雑にする」と勧めている
- 出典: [Building effective agents](https://www.anthropic.com/research/building-effective-agents)（2024-12-19）

### コンテキストの扱い

- **サブエージェント**: きれいなコンテキストで集中した仕事をし、数万トークンを使っても、返すのは要約だけ（多くて 1,000〜2,000 トークン）
- **just-in-time**: 全部を先に読まず、パスやリンクを持っておき、要るときにツールで読む
- **メモを残す**: コンテキストの外にメモを書き、後で読み戻す
- トークンが増えると思い出す精度が落ちる（context rot）
- 出典: [Effective context engineering for AI agents](https://www.anthropic.com/research/effective-context-engineering-for-ai-agents)（2025-09-29）
