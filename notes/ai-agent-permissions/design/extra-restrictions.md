# 制限を足す選択肢

> - **結論**: 読み取り専用の ID・コマンドの規則・フックは、区切った環境に足す選択肢。
>   土台にはしない。
> - **読むとき**: 区切った環境を用意できないときや、チームの決まりで制限を強めるとき。
> - **判断ガイド**: [セキュリティ対策](../../../guides/security.md)

> **考察（推測を含む）**。
> [おすすめの構成](recommended-setup.md)に足せる設定を、限界と一緒に並べた。
> 書いた日: 2026-12-23

## まとめ

- **読み取り専用の ID が向くのは、区切れない環境を見るとき**: 本番の調査など
- **コマンドの規則とフックは、うっかりを止める補助**: すり抜ける形が多い
- **PC のサンドボックス**: コンテナを使わない人の PC を守る
- **組織で固定する設定**: 承認を省く場所を、区切った環境の中だけに限るために使う

## 1. どれを足すか

| 選択肢 | 足す場面 | 限界 |
|---|---|---|
| 読み取り専用の ID | 本番や共有の環境を調べる | 動作確認まで任せられない |
| PC のサンドボックス | コンテナなしで使う | 組み込みのツールなどは対象外 |
| コマンドの規則 | 決まった操作だけ確認する | 書き方を変えるとすり抜ける |
| フック | 独自の決まりを試す | 見えた文字しか調べられない |
| 組織で固定する設定 | 会社の PC に配る | 契約と動かす場所で届かない |

足すほど、AI の手が止まり、人の確認も増える。
先に[区切った環境](cloud-sandbox.md)で済ませられないかを考える。

## 2. 読み取り専用の Azure

本番や、ほかのチームと共有する環境を調べるときの形。
書き込みは、この ID ではさせない。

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

## 3. PC のサンドボックスと鍵

### Claude Code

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

### Copilot

`~/.copilot/settings.json` に書く。
外への通信が既定で許可なので、ホストの一覧まで入れる。

ホストの一覧は、`/sandbox` の Network のタブからも足せる。
下のキーは利用者の設定か、端末ごとに配る管理設定で使える。
サーバー管理の設定では使えない。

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

## 4. リポジトリで共有する規則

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

## 5. az を読み取りだけにするフック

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
だから、このフックはうっかりを止める補助にし、守りはロールとサブスクリプションの区切りに任せる。

### Copilot から使う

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

## 6. 組織で固定する設定

ここで `disableBypassPermissionsMode` を入れると、承認を省くモードが使えなくなる。
区切った環境でだけ省くには、置く場所を分ける。

- **PC に置くファイルと MDM**: 省くモードを禁じる
- **コンテナのイメージに入れるファイル**: 省くモードを禁じない。
  サンドボックスや MCP の決まりは残す
- **サーバー管理の設定**: コンテナの中にも届く。
  ここで禁じると、区切った環境でも省けない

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

出典:

- [Set up Bash sandboxing](https://code.claude.com/docs/en/sandbox-setup)・[Enforce sandboxing](https://code.claude.com/docs/en/sandbox-admin-config)・[Settings reference](https://code.claude.com/docs/en/settings-reference)
- [Configuring local sandbox settings](https://docs.github.com/en/copilot/how-tos/cloud-and-local-sandboxes/configuring-local-sandbox-settings)・[Enterprise managed settings reference](https://docs.github.com/en/copilot/reference/enterprise-administrators/enterprise-managed-settings)
- [サービスプリンシパル](https://learn.microsoft.com/en-us/cli/azure/azure-cli-sp-tutorial-1)
