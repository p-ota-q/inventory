# ツールをまたぐ隔離の仕組み

> - **結論**: コンテナは「見せるもの」を絞ってこそ効く。
>   通信の制限は、AI が変えられない外側に置く。
> - **読むとき**: 使う AI が変わっても通用する隔離を選ぶとき。
> - **判断ガイド**: [セキュリティ対策](../../../guides/security.md)

> **事実**。
> 公式のドキュメントと、手元の Linux で動かした結果。
> 調べた日: 2026-12-23

ツールごとの設定は、ツールを替えると使えなくなる。
ここでは、どの AI にも同じように効くものを並べる。

## まとめ

- **OS のサンドボックス**: 軽いが、カーネルは共有する
- **コンテナ**: 渡したフォルダー・資格情報・Docker のソケットは守れない
- **VM**: 一番強い。
  確認を省くモードを使うなら、ここかクラウド
- **通信の制限**: 許可した宛先だけのプロキシを、コンテナの外に置く
- **Git のフック**: 手元では飛ばせる。
  守りはサーバー側の ruleset に置く

## 1. 隔離の強さ

| 形 | 分けるもの | 残る穴 |
|---|---|---|
| OS のサンドボックス | プロセスごとのファイルと通信 | カーネル・対象外のツール |
| コンテナ | プロセス・ファイル・通信 | カーネル・渡したもの |
| VM | カーネルも別 | 渡したもの・許可した通信先 |
| 使い捨てのクラウド | 自分の PC から切り離す | 渡した資格情報 |

どの形でも、**渡したものと、許可した通信先への持ち出しは防げない**。

出典: [Claude Code の Sandbox environments](https://code.claude.com/docs/en/sandbox-environments)・[Secure deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment)

## 2. コンテナで気をつけること

- Docker のデーモンは、既定で root の権限で動く。
  操作できる人は、ホストの `/` をコンテナに見せて書き換えられる
- だから、AI のコンテナに `docker.sock` を渡すと、隔離の意味がなくなる
- 権限（capability）を減らし、root 以外の利用者で動かす。
  Docker は、必要なもの以外を外すのがよいとしている
- `--network none` を付けると、外との通信がなくなる

出典: [Docker の Security（元のファイル）](https://github.com/docker/docs/blob/main/content/manuals/engine/security/_index.md)・[None network driver](https://github.com/docker/docs/blob/main/content/manuals/engine/network/drivers/none.md)

## 3. Dev Container の注意

| 設定 | 役割 | 注意 |
|---|---|---|
| `remoteUser` | 中で使う利用者 | root 以外にする |
| `capAdd`・`securityOpt` | 権限を足す | 足すほど隔離が弱くなる |
| `mounts` | ホストのものを見せる | ホームや鍵を渡さない |
| `initializeCommand` | 準備のコマンド | **ホストで動く** |

- `initializeCommand` があるので、知らないリポジトリの Dev Container は、開く前に中身を読む
- AI が `.devcontainer/` を書き換え、人が作り直すと、次から弱い設定で動く。
  変更はレビューの対象にする
- コンテナの中で、さらに OS のサンドボックスを使うには、コンテナの側を緩める設定が要ることがある

出典: [Dev Container metadata reference](https://containers.dev/implementors/json_reference/)・[VS Code の Agent sandboxing](https://code.visualstudio.com/docs/agents/run/agent-sandboxing)・[Claude Code の Dev containers](https://code.claude.com/docs/en/devcontainer)

## 4. 通信の制限

| 方法 | 決められる単位 | 弱いところ |
|---|---|---|
| 通信なし | 全部 | パッケージも取れない |
| 許可の一覧のプロキシ | ドメイン | 許可した先への持ち出し |
| コンテナの中の iptables | IP アドレス | 中で権限を得ると外せる |
| クラウドの環境の設定 | ドメイン | 製品ごとに対象が違う |

- プロキシは、つなぐ先の名前だけを見る形が多い。
  許可した名前を使って別の先へ届ける手口（domain fronting）が残る
- `github.com` のような広い宛先を許すと、別のリポジトリへも送れる。
  渡す資格情報の範囲も一緒に絞る

内側だけのネットワークにプロキシを置く形を、手元の Linux の Docker で試した。

| 試したこと | 結果 |
|---|---|
| 許可した名前へ、プロキシ経由 | つながる |
| 許可していない名前へ、プロキシ経由 | 403 で止まる |
| プロキシを使わず、直接 | つながらない |

設定は [おすすめの構成](../design/recommended-setup.md#5-コンテナと通信の制限) にある。

出典: [Claude Code の Secure deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment)

## 5. ポリシーを置く場所

| 場所 | 例 | AI が外せるか |
|---|---|---|
| 指示 | `AGENTS.md`・`CLAUDE.md` | 従わないことがある |
| 手元のフック | Git の `pre-push` | 飛ばせる |
| エージェントの設定 | 権限の規則・PreToolUse | すり抜けがある |
| PC の管理設定 | MDM・`/etc/` の設定 | 管理者権限がなければ外せない |
| サーバー側 | ruleset・RBAC・Azure Policy | 外せない |

- Git の `pre-push` は `--no-verify` で飛ばせる。
  `core.hooksPath` を変えても外れる
- 「外せない」は、AI に管理者の権限を渡していないことが前提
- 規則をコードで書いて判定する道具に、Open Policy Agent がある。
  多くのツールで同じ規則を使いたくなってから考えればよい

出典: [githooks](https://git-scm.com/docs/githooks)・[git push](https://git-scm.com/docs/git-push)・[git config](https://git-scm.com/docs/git-config)・[Open Policy Agent](https://github.com/open-policy-agent/opa)
