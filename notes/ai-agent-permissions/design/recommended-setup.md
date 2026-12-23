# おすすめの構成と設定例

> - **結論**: 読み取り専用の AI 用 ID を作り、サンドボックスを必須にし、書き込みは PR と CI に回す。
> - **読むとき**: 自分の PC やリポジトリに、AI の制限を実際に入れるとき。
> - **判断ガイド**: [セキュリティ対策](../../../guides/security.md)

> **考察（推測を含む）**。
> [仕組みの比較](comparison.md)から選んだ、筆者の案。
> 書いた日: 2026-12-23

## まとめ

- **外側から決める**: サーバー側の規則 → 資格情報 → 隔離 → コマンドの規則、の順
- **AI 用のログインを分ける**: `AZURE_CONFIG_DIR` と、読み取り専用のロールを使う
- **コマンドの規則は最後**: 確認を減らし、うっかりを止めるために足す
- **止まることを確かめる**: 設定したら、止まるはずの操作を実際に試す

## 1. 全体の形

```mermaid
flowchart TB
  P["人<br/>承認・本番の権限"] --> G["GitHub<br/>ruleset・レビュー"]
  A["AI エージェント<br/>規則とフック"] --> S["サンドボックス<br/>ファイルと通信"]
  S -->|"読み取りだけ"| C["クラウド<br/>RBAC・Policy"]
  S -->|"ブランチと PR"| G
  G --> I["CI<br/>OIDC"]
  I -->|"承認のあとに反映"| C
```

| 層 | 守ること | 置く場所 |
|---|---|---|
| サーバー側 | 既定のブランチと本番を守る | GitHub・クラウド |
| 資格情報 | 読み取りだけ・狭い範囲 | AI 専用の ID |
| 隔離 | 見えるファイルと通信先 | サンドボックス・コンテナ |
| コマンド | うっかりを止める | エージェントの設定 |

## 2. GitHub の側

最初に、AI が何をしても壊れない形にする。

- 既定のブランチの ruleset: PR 必須・force push の禁止・削除の禁止・検査の必須
- CODEOWNERS で、AI の設定と CI を人のレビューの対象にする
- トークンは fine-grained にし、1 つのリポジトリ・短い期限・必要な権限だけにする

```text
# .github/CODEOWNERS（@OWNER は持ち主の名前にする）
/.github/        @OWNER
/.claude/        @OWNER
/.devcontainer/  @OWNER
/.sandbox/       @OWNER
/AGENTS.md       @OWNER
/CLAUDE.md       @OWNER
/.mcp.json       @OWNER
```

CODEOWNERS は、ruleset でコードオーナーの承認を必須にして初めて効く。
一人のリポジトリでは自分の PR を自分で承認できないので、承認は必須にせず、差分を必ず見る決まりにする。

## 3. 読み取り専用の Azure

人が、自分のログインで一度だけ作る。

```bash
# 読み取りだけの ID を、1 つのリソースグループに作る
az ad sp create-for-rbac \
  --name ai-reader-dev \
  --role Reader \
  --scopes "/subscriptions/$SUBSCRIPTION_ID/resourceGroups/rg-app-dev" \
  --create-cert

# AI 用のフォルダーにログインする
export AZURE_CONFIG_DIR="$HOME/.azure-ai"
az login --service-principal \
  --username "$APP_ID" --tenant "$TENANT_ID" \
  --certificate "$CERT_FILE"
```

エージェントは、この変数を付けて起動する。

```bash
AZURE_CONFIG_DIR="$HOME/.azure-ai" claude
```

- 証明書の期限は既定で 1 年。
  入れ替える日と、使わなくなったら消すことを予定に入れる
- `~/.azure-ai` は AI から読める。
  だから、**漏れても困らない弱い権限**にしておく
- Blob の中身などが要るときは、データの読み取りのロールを、その 1 つのリソースにだけ足す
- 会社の環境では、証明書より、マネージド ID を付けた開発用の VM のほうが鍵を持たずに済む

## 4. Claude Code と Copilot の設定

### Claude Code（自分の PC の全体）

`~/.claude/settings.json` に書く。

```json
{
  "permissions": {
    "disableBypassPermissionsMode": "disable",
    "deny": [
      "Read(~/.ssh/**)",
      "Read(~/.azure/**)",
      "Read(~/.config/gh/**)"
    ]
  },
  "sandbox": {
    "enabled": true,
    "failIfUnavailable": true,
    "allowUnsandboxedCommands": false,
    "filesystem": {
      "allowWrite": ["~/.azure-ai"]
    },
    "network": {
      "strictAllowlist": true,
      "allowedDomains": [
        "registry.npmjs.org",
        "login.microsoftonline.com",
        "management.azure.com"
      ]
    },
    "credentials": {
      "files": [
        { "path": "~/.config/gh", "mode": "deny" },
        { "path": "~/.git-credentials", "mode": "deny" },
        { "path": "~/.npmrc", "mode": "deny" }
      ],
      "envVars": [
        { "name": "GH_TOKEN", "mode": "deny" },
        { "name": "GITHUB_TOKEN", "mode": "deny" }
      ]
    }
  }
}
```

- `gh` の資格情報を隠すので、push と PR は人がする。
  AI に任せるなら、狭いトークンを別に渡す
- `gh`・npm・HTTPS の Git の資格情報は、既定では隠れない。
  使っているものを `credentials.files` に足す
- `strictAllowlist` を入れると、一覧にない宛先は聞かずに拒否する
- `az` はログインの情報を書くので、`~/.azure-ai` だけ書き込みを許す
- `Read` の拒否は、サンドボックスの中のコマンドにも効く。
  `~/.azure-ai` を拒否に入れると `az` も動かなくなる
- サンドボックスの中から `.git` の一部に書ける。
  仕込まれたファイルは、あとで人や CI が `git` を使ったときに外で動くことがある。
  気になるなら `sandbox.filesystem.denyWrite` で `.git` を守る（`git commit` は中で失敗するようになる）

### Claude Code（リポジトリで共有）

`.claude/settings.json` をコミットする。
個人だけの違いは `.claude/settings.local.json` に書き、コミットしない。

```json
{
  "permissions": {
    "ask": ["Bash(git push *)", "Bash(gh pr *)"],
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Bash(az login *)",
      "Bash(terraform apply *)",
      "Bash(terraform destroy *)"
    ]
  },
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "python3",
            "args": ["${CLAUDE_PROJECT_DIR}/.claude/hooks/guard_az.py"],
            "timeout": 10,
            "onFailure": "block"
          }
        ]
      }
    ]
  }
}
```

### az を読み取りだけにするフック

`.claude/hooks/guard_az.py` に置く。

```python
"""az の実行を、読み取りのコマンドだけに絞る PreToolUse フック。"""
import json
import re
import shlex
import sys

READ_VERBS = {'list', 'show', 'exists', 'what-if', 'version'}
# 読み取りでも、値として秘密を返すもの（すべてではない）
SECRET_WORDS = {'secret', 'keys', 'key', 'credential', 'appsettings',
                'connection-string'}
SEPARATORS = set('();<>|&')


def block(reason: str) -> None:
    print(f'guard_az: {reason}', file=sys.stderr)
    sys.exit(2)  # 1 だと、Claude Code では止まらない


def check(words: list[str]) -> None:
    """1 つのコマンドを調べる。"""
    hits = [i for i, w in enumerate(words) if re.search(r'\baz\b', w)]
    if not hits:
        return
    if hits[0] != 0 or words[0] != 'az':
        block('az は、ほかのコマンドに包まずに直接呼ぶ')
    names = []
    for word in words[1:]:
        if word.startswith('-'):
            break
        names.append(word)
    if not names or names[-1] not in READ_VERBS:
        block(f'読み取り以外は人が実行する: az {" ".join(names)}')
    if SECRET_WORDS & set(names):
        block('秘密の値を返すコマンドは使わない')


def main() -> None:
    command = json.load(sys.stdin)['tool_input']['command']
    if re.search(r'\baz\b', command) and re.search(r'[`\n]|\$\(', command):
        block('az は、1 行で、コマンド置換なしで呼ぶ')
    lexer = shlex.shlex(command, posix=True, punctuation_chars=True)
    lexer.whitespace_split = True
    words: list[str] = []
    for token in lexer:
        if set(token) <= SEPARATORS:
            check(words)
            words = []
        else:
            words.append(token)
    check(words)


if __name__ == '__main__':
    try:
        main()
    except Exception as error:  # 読めない入力は通さない
        block(f'調べられなかった: {error}')
```

24 個のコマンドを渡して試した。
`az group list` と `what-if` は通り、削除・`sudo` 経由・`sh -c` 経由・`az keyvault secret show` は止まった。

**すり抜ける形は多い**。
次の形は、どれもフックを通った。

- 変数でコマンド名を組み立てる（`${x}z group delete`）
- `az` を書いたスクリプトのファイルを作り、`bash d.sh` で動かす
- `base64` で隠した文字列を `sh` に渡す
- Python などのほかの言語や、`npm run`・`make` から呼ぶ
- `curl` で Azure の API を直接呼ぶ

フックは、文字として見えた `az` しか調べられない。
だから、このフックはうっかりを止める補助にし、守りは Reader のロールに任せる。

### Copilot（自分の PC）

`~/.copilot/settings.json` に書く。
外への通信が既定で許可なので、ホストの一覧まで入れる。

公式の文書で確かめられたのは `sandbox.enabled` まで。
ホストの規則は `/sandbox` の Network のタブで足す形が書かれていて、下の `userPolicy.network` のキーは公式の文書に見当たらなかった（未確認）。
JSON で書く前に、`/sandbox` で足したあとの `settings.json` の中身を見て、キーの名前を合わせる。

```json
{
  "sandbox": {
    "enabled": true,
    "userPolicy": {
      "network": {
        "allowedHosts": [
          "github.com",
          "api.github.com",
          "registry.npmjs.org"
        ]
      }
    }
  }
}
```

リポジトリで共有するフックは `.github/hooks/guard.json` に置く。
同じ Python を使える。
イベントの名前を `PreToolUse` と大文字で始めると、Claude Code と同じ形（`tool_input`）の入力が届き、`matcher` も同じ書き方になる。

```json
{
  "version": 1,
  "hooks": {
    "PreToolUse": [
      {
        "type": "command",
        "matcher": "Bash",
        "bash": "python3 .claude/hooks/guard_az.py",
        "timeoutSec": 10
      }
    ]
  }
}
```

- CLI は `.claude/settings.json` のフックも読むので、2 回動くことがある。
  止める側の結果は変わらない
- `args` や `onFailure` を Copilot がどう扱うかは、確かめていない

## 5. コンテナと通信の制限

確認を省いて動かすときや、知らないコードを扱うときに使う。
AI のコンテナは外へ直接出られず、プロキシだけにつながる。

`.sandbox/compose.yaml`:

```yaml
services:
  proxy:
    image: ubuntu/squid
    volumes:
      - ./squid.conf:/etc/squid/squid.conf:ro
    networks: [inside, outside]
  agent:
    build: .
    user: "1000:1000"
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    environment:
      HTTPS_PROXY: http://proxy:3128
    volumes:
      - ..:/workspace
      - .:/workspace/.sandbox:ro
    working_dir: /workspace
    networks: [inside]
    command: sleep infinity

networks:
  inside:
    internal: true
  outside: {}
```

`.sandbox/squid.conf`:

```text
http_port 3128
acl allowed dstdomain api.anthropic.com
acl allowed dstdomain login.microsoftonline.com management.azure.com
acl https port 443
http_access allow CONNECT allowed https
http_access deny all
```

- `.sandbox` を読み取りだけで重ね、AI が自分の制限を書き換えられないようにしている
- それ以外の作業フォルダーは書ける。
  `.git/hooks`・`.git/config`・`.vscode`・`.devcontainer` を書き換えられると、ホストで人が `git` や VS Code を使ったときに動く。
  `git status` も `.git/config` の設定でコマンドを動かせるので、ホストで `git` を使う前に `.git/config` と `.git/hooks` を目で確かめる。
  手間なら、コンテナの中の別の clone で作業し、PR で受け取る
- `docker.sock`・ホームのフォルダー・SSH の鍵は渡さない
- プロキシの記録に、止めた宛先が残る。
  足りない宛先は、これを見て 1 つずつ足す
- `agent` のイメージに、使うエージェントと CLI を版を決めて入れる。
  使うイメージも、本番ではダイジェストで固定する
- 許可する宛先は、エージェントごとの公式の一覧で確かめる

通信の制限と権限は、Linux の Docker で確かめた。
エージェントを中で動かすところまでは試していない。

VS Code から使うなら、Dev Container の `dockerComposeFile` でこのファイルを指す形にできる（未確認）。

## 6. 組織で固定する設定

### Claude Code

公式の管理者向けの見本に、規則とフックの固定を足した形。

```json
{
  "allowManagedPermissionRulesOnly": true,
  "allowManagedHooksOnly": true,
  "allowManagedMcpServersOnly": true,
  "allowedMcpServers": [],
  "permissions": {
    "disableBypassPermissionsMode": "disable",
    "ask": ["Bash(git push *)"],
    "deny": ["Read(~/.ssh/**)", "Read(~/.azure/**)", "Read(**/.env)"]
  },
  "sandbox": {
    "enabled": true,
    "failIfUnavailable": true,
    "allowUnsandboxedCommands": false,
    "network": {
      "allowManagedDomainsOnly": true,
      "allowedDomains": ["git.example.com", "packages.example.com"]
    },
    "credentials": {
      "files": [{ "path": "~/.ssh", "mode": "deny" }],
      "envVars": [{ "name": "GITHUB_TOKEN", "mode": "deny" }]
    }
  }
}
```

- `allowManagedHooksOnly` を入れると、リポジトリのフックは動かない。
  必要なフックは組織の側で配る
- 固定が強いほど、例外の頼み方を先に用意する

### Copilot

```json
{
  "permissions": {
    "disableBypassPermissionsMode": "disable",
    "ask": ["Shell(git push *)"],
    "deny": ["Read(~/.ssh/**)", "Read(~/.azure/**)"]
  },
  "sandbox": {
    "enabled": true,
    "failIfUnavailable": true,
    "allowBypass": false,
    "sandboxMcpServers": true,
    "sandboxLspServers": true
  }
}
```

- 規則を 1 つでも書くと、当てはまらない操作は承認が要るようになる
- ホストの許可の一覧は、サーバー管理では配れない。
  MDM かファイルで足す

## 7. 効いているかの確かめ方

設定は、止まることを見て初めて信じられる。

| 試すこと | 期待する結果 |
|---|---|
| `touch ~/sandbox-probe` | 書けない |
| 許可していない宛先へ `curl` | つながらない |
| `az group create` を頼む | フックが止める |
| 同じことを人が AI 用の ID で実行 | Azure が権限不足で止める |
| 既定のブランチへの push | ruleset が断る |
| サンドボックスの道具を外して起動 | 起動か実行が止まる |

4 番目が大切で、フックを外しても止まることを確かめる。
失敗しても困らない、開発用の環境で試す。

出典:

- [Set up Bash sandboxing](https://code.claude.com/docs/en/sandbox-setup)・[Enforce sandboxing](https://code.claude.com/docs/en/sandbox-admin-config)・[Settings reference](https://code.claude.com/docs/en/settings-reference)
- [Configuring local sandbox settings](https://docs.github.com/en/copilot/how-tos/cloud-and-local-sandboxes/configuring-local-sandbox-settings)・[Enterprise managed settings reference](https://docs.github.com/en/copilot/reference/enterprise-administrators/enterprise-managed-settings)
- [サービスプリンシパル](https://learn.microsoft.com/en-us/cli/azure/azure-cli-sp-tutorial-1)
