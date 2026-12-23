# おすすめの構成と設定例

> - **結論**: 影響の範囲を区切った環境を先に作り、その中では書き込みも動作確認も、承認なしで AI に任せる。
> - **読むとき**: AI にどこまで任せるかを決め、環境を実際に作るとき。
> - **判断ガイド**: [セキュリティ対策](../../../guides/security.md)

> **考察（推測を含む）**。
> [仕組みの比較](comparison.md)と[事実の文書](../README.md#読む順番)から選んだ、筆者の案。
> 書いた日: 2026-12-23

## まとめ

- **操作ではなく、場所で区切る**: 1 つずつ承認する代わりに、壊れてもよい環境を渡す
- **中は自由、外は触れない**: 本番とほかのチームには、権限も通信の道も渡さない
- **段階は 3 つ**: ローカルだけ → 開発用クラウド → 無人。
  チームの決まりに合わせて選ぶ
- **本番へは PR と CI だけ**: 人が承認するのは、ここの 1 か所に集める

## 1. なぜ承認ではなく環境か

- コマンドを 1 つずつ確認すると、量が多くて中身を見なくなる。
  見落とすなら、守りにならない
- 作って、動かして、直すところまで任せるには、書き込みが要る。
  読み取りだけでは、動作確認の手前で止まる
- 公式の文書も、確認を省くときに守るのは、選んだ隔離の境界だと書いている

ただし、モデルの性能が上がっても、間違いと、読んだ文書に仕込まれた指示に従うおそれは残る。
だから、AI を信じるかどうかではなく、**最悪のときにどこまで壊れるか**で決める。

出典: [Claude Code の Sandbox environments](https://code.claude.com/docs/en/sandbox-environments)

## 2. 全体の形

```mermaid
flowchart TB
  subgraph Z["区切った環境（中は自由）"]
    A["AI エージェント<br/>承認なし"] --> L["ローカルの<br/>DB・エミュレーター"]
    A --> C["AI 専用の<br/>開発用クラウド"]
  end
  A -->|"ブランチと PR"| G["GitHub<br/>レビュー"]
  G -->|"人が承認"| I["CI"]
  I --> P["本番・共有の環境"]
```

| 中で任せること | 外に出すときに人が見ること |
|---|---|
| コードの変更・依存の追加 | PR の差分 |
| DB の作り直し・データの投入 | 本番のデータの移行 |
| クラウドのリソースの作成と削除 | 本番の IaC の適用 |
| 起動・テスト・画面の確認 | 公開・外部への通知 |

## 3. 段階を選ぶ

| 段階 | 触れるもの | 向くチーム |
|---|---|---|
| L1 ローカルだけ | Docker・エミュレーター | クラウドを触らせたくない |
| L2 開発用クラウド | L1 と、AI 専用の環境 | 動作確認まで任せたい |
| L3 無人 | L2 と同じ。使い捨ての VM で動かす | 長い作業を並べて流したい |

| 観点 | L1 | L2 | L3 |
|---|---|---|---|
| クラウドの資格情報 | なし | 専用の ID | 専用・短い期限 |
| 書き込み | ローカル | 専用の環境 | 専用の環境 |
| 承認 | なし | なし | なし |
| 最悪の被害 | 作業フォルダー | 専用の環境と予算 | 同じ |

- どの段階でも、本番と共有の環境には触れない
- このほか、中に置いたコードとデータは、許可した通信先へ漏れるおそれがある。
  漏れて困るものは入れない
- 迷ったら L1 から始める。
  エミュレーターで確かめられないことが出たら、L2 に上げる
- 承認を省く代わりに、L1 でも通信先は絞る

## 4. 共通の土台: GitHub の側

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

- 本番への反映は、CI の environment に承認者とブランチの条件を付ける。
  使える機能は、契約とリポジトリの公開の設定で変わる

出典: [Deployments and environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)

## 5. コンテナと通信の制限

L1 の形。
AI のコンテナは外へ直接出られず、DB とストレージはローカルのものを使う。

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
      DATABASE_URL: postgres://app:local-only@db:5432/app
      BLOB_ENDPOINT: http://storage:10000/devstoreaccount1
    volumes:
      - ..:/workspace
      - .:/workspace/.sandbox:ro
    working_dir: /workspace
    networks: [inside]
    command: sleep infinity
  db:
    image: postgres:18-alpine
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: local-only
    networks: [inside]
  storage:
    image: mcr.microsoft.com/azure-storage/azurite
    command: azurite --blobHost 0.0.0.0 --queueHost 0.0.0.0
    networks: [inside]

networks:
  inside:
    internal: true
  outside: {}
```

`.sandbox/squid.conf`:

```text
http_port 3128
acl allowed dstdomain api.anthropic.com
acl https port 443
http_access allow CONNECT allowed https
http_access deny all
```

- `.sandbox` を読み取りだけで重ね、AI が自分の制限を書き換えられないようにしている
- それ以外の作業フォルダーは書ける。
  `.git/hooks`・`.git/config`・`.vscode`・`.devcontainer` を書き換えられると、ホストで人が `git` や VS Code を使ったときに動く。
  `git status` も `.git/config` の設定でコマンドを動かせるので、ホストで `git` を使う前に `.git/config` と `.git/hooks` を目で確かめる。
  手間なら、コンテナの中の別の clone で作業し、PR で受け取る
- `docker.sock`・ホームのフォルダー・SSH の鍵は渡さない。
  DB などの起動と停止は、コンテナの外から人がする
- `user` の番号は、作業フォルダーの持ち主に合わせる。
  違うと書き込めない
- パッケージの取得先など、足りない宛先はプロキシの記録を見て 1 つずつ足す
- 使うイメージは、慣れたらダイジェストで固定する

**確かめたこと**: Linux の Docker で起動し、DB への書き込みと Azurite への保存ができた。
コンテナから外への直接の通信と、`.sandbox` への書き込みは失敗した。
AI エージェントを中で動かすところまでは、試していない。

エミュレーターの選び方と限界は、[ローカルのエミュレーター](../facts/local-emulators.md) にある。

## 6. 承認なしで動かす

コンテナの中で、root 以外の利用者として起動する。

```bash
# Claude Code
claude --dangerously-skip-permissions

# Copilot CLI
copilot --allow-all
```

- **この 2 つは、区切った環境の外では使わない**。
  PC で直接使うと、自分の権限のすべてで動く
- ログインの情報はコンテナの中に置くことになる。
  AI から読めるので、人の強いトークンを入れない
- PC で直接使うときは、Claude Code の `auto` か、OS のサンドボックスを使う。
  設定は [制限を足す選択肢](extra-restrictions.md) にある
- 会社の設定で省くモードが禁じられているときは、外さずに管理者と相談する

出典: [Permission modes](https://code.claude.com/docs/en/permission-modes)・[Copilot の Allowing tools](https://docs.github.com/en/copilot/how-tos/copilot-cli/use-copilot-cli/allowing-tools)

## 7. L2: 開発用クラウドを足す

L1 に、AI 専用のサブスクリプションと、その中だけで書き込める ID を足す。
作り方は [AI 専用のクラウド環境](cloud-sandbox.md) にまとめた。

プロキシの許可に足す例:

```text
acl allowed dstdomain login.microsoftonline.com management.azure.com
```

- データの宛先（`*.blob.core.windows.net` など）は、全体を許すと他人の環境へも送れる。
  作ったリソースの名前だけを足す
- `az` のログインは `AZURE_CONFIG_DIR` で人のものと分ける

## 8. 厳しいチーム向けの構成

クラウドの操作や、PC での自由な実行を認めないチームでは、L1 に次を足す。

| 足すもの | 理由 |
|---|---|
| 会社の開発用の VM かクラウドの環境 | PC の中のファイルから離す |
| 会社が配るイメージ | 道具の版と設定をそろえる |
| パッケージは社内の写しだけ | 外との通信を減らす |
| クラウドの資格情報を置かない | 事故の先をなくす |
| push は人がする | コードが外へ出る前に見る |
| 組織で固定する設定 | PC で承認を省けないようにする |

- この形でも、**ローカルの DB とコードへの書き込みは承認なしで任せる**。
  操作ごとの承認を増やすより、触れるものを減らす
- 本番の調査が要るときだけ、[読み取り専用の ID](extra-restrictions.md#2-読み取り専用の-azure) を人が決めた時間だけ渡す
- AI にコードを送ること自体が認められていないなら、この構成では解決しない。
  先に契約とデータの扱いを決める

## 9. 効いているかの確かめ方

承認をなくす前に、**外へ出られないこと**を試す。
人が、AI と同じコンテナと ID で行う。

| 試すこと | 期待する結果 |
|---|---|
| 許可していない宛先へ `curl` | つながらない |
| `.sandbox` への書き込み | 失敗する |
| 既定のブランチへの push | ruleset が断る |
| 本番のリソースの表示 | 見つからないか、権限不足 |
| 許していない地域での作成 | Azure Policy が断る |
| 専用の環境での作成と削除 | できる |

最後の行も大切で、中で自由に動けなければ、制限を外す人が出る。
本番に対しては、表示だけを試し、変更や削除は試さない。
