# おすすめの構成と移行案

> - **結論**: mise でツールをそろえ、DB だけコンテナで動かす。
>   Dev Container は移行の間、残しておく。
> - **読むとき**: 構成を決めて、チームで試し始めるとき。
> - **判断ガイド**: [開発環境](../../../guides/dev-environment.md)

> **考察（推測を含む）**。
> [観点ごとの比較](comparison.md)から選んだ、筆者の案。
> 書いた日: 2026-12-23

## まとめ

- **基本の形**: `mise.toml`・`mise.lock`・`compose.yaml` をリポジトリに置く
- **Windows**: WSL2 の中にソースを置き、Mac・Linux と同じ手順にする
- **OS のライブラリも要るプロジェクト**: mise の代わりに devbox を使う
- **移行**: 今の設定の見直し → 1 つのリポジトリで試す → ひな形にする → 既定を切り替える、の順
- **やめる条件を先に決める**: 試して軽くならなければ、Dev Container の事前ビルドに戻る

## 1. 基本の構成

```mermaid
flowchart TB
  R["リポジトリ<br/>設定と lock"] --> M["mise<br/>言語とツール"]
  R --> C["compose.yaml"]
  C --> D["コンテナ<br/>DB だけ"]
  M --> A["アプリ<br/>PC で直接動く"]
  A --> D
```

- 言語・CLI・タスクは mise
- アプリの依存は、これまでどおり `package-lock.json` や `uv.lock`
- DB・キャッシュだけを `compose.yaml` で動かす
- コンテナの実行環境は、チームで 1 つに決める

### 条件ごとの選び方

| 条件 | 選ぶもの |
|---|---|
| Docker Desktop の契約がある | Docker Desktop（ユーザーごとの導入） |
| Windows で軽さと費用を優先 | WSL2 の中の Docker Engine |
| 画面のある無料の道具がよい | Rancher Desktop か Podman Desktop |
| OS のライブラリまでそろえたい | devbox |
| WSL2 が使えない Windows | mise をそのまま使い、DB は別に用意 |
| コンテナを一切使えない | devbox の PostgreSQL など |
| PC の性能がどうしても足りない | Codespaces か Coder を一部の人だけ |

- WSL2 の中から Docker Desktop を使うと、WSL の連携が要るので Resource Saver は働かない。
  そもそも WSL2 の上では、Resource Saver でメモリは減らない。
  DB だけなら、WSL2 の中に Docker Engine を直接入れるほうが、動くものが少ない
- Docker Engine を直接入れる形は、更新を各自でする。
  手順をひな形に書いておく
- Rancher Desktop は、VS Code の文書に例があり、Docker の CLI のまま使える。
  Podman は、Compose と Dev Containers の動きを先に確かめる
- Rancher Desktop と Podman も WSL2 か仮想マシンを使うので、負荷ではなく費用のための選択になる

## 2. ひな形

2026-12-23 に、Linux で次の形を試した。
`mise.lock` を使ったインストールと、PostgreSQL の起動まで動いた。
Windows と Mac は、まだ試していない。

### mise.toml

```toml
min_version = "2026.12.0"

[tools]
node = "24"

[settings]
lockfile = true
minimum_release_age = "7d"

[tasks."db:up"]
run = "docker compose up -d --wait"

[tasks.doctor]
run = ["node --version"]
```

lock は、チームで使う OS の分をまとめて作る。

```bash
mise lock --platform linux-x64,macos-arm64,windows-x64
git add mise.toml mise.lock
```

使う人が打つのは、次の 2 つ。

```bash
mise install --locked
mise run db:up
```

### compose.yaml

```yaml
services:
  db:
    image: postgres:18
    ports:
      - "127.0.0.1:5432:5432"
    environment:
      POSTGRES_PASSWORD: dev-only
    volumes:
      - db-data:/var/lib/postgresql
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      retries: 10
    mem_limit: 512m
volumes:
  db-data:
```

- `127.0.0.1` を付けて、ほかの PC から DB に届かないようにする
- パスワードは手元だけの値にし、本番の値は書かない
- 起動した直後のメモリは約 37 MB だった。
  Windows と Mac では、これに仮想マシンの分が加わる

### Windows の WSL2

`%UserProfile%\.wslconfig` で、WSL2 が使うメモリの上限を決める。
何も書かないと、上限は PC のメモリの 50%。

```ini
[wsl2]
memory=6GB

[experimental]
sparseVhd=true
```

- `6GB` は例。
  PC のメモリとアプリの大きさで決める
- `sparseVhd` は、消したファイルの分のディスクを空けやすくする設定。
  新しく作る仮想ディスクにだけ効く
- ソースは `/mnt/c` ではなく、WSL2 の中のフォルダーに置く
- WSL2 の有効化やエディターの導入は、WinGet Configuration のファイルにまとめられる

### 残す Dev Container

`mise generate devcontainer` で作ったものを土台にし、`postCreateCommand` を次のように変える。

```json
{
  "postCreateCommand": "mise trust && mise install --locked"
}
```

これで、PC で直接動かす人とコンテナで動かす人が、同じ版を使う。
この Dev Container の起動は、まだ試していない。

## 3. 段階的な移行

### 段階 0: 今の環境を軽くする

目安は 1 週間。
道具を替えずにできることを先に試し、比べる基準の数字を取る。

- 起動時間・メモリ・ディスクを、数人の PC で測る
- `.wslconfig` で WSL2 のメモリの上限を決める。
  Docker Desktop の Resource Saver は、WSL2 の上ではメモリを減らさないので、頼らない
- WSL2 の中にソースを移す
- Dev Container のイメージを、CI で事前にビルドする
- 使っていないイメージとボリュームを片付ける。
  DB のデータが入っていないかを先に見る

ここで困りごとが消えるなら、移行しなくてよい。

### 段階 1: 小さく試す

目安は 2〜4 週間。
1 つのリポジトリと、OS の違う 2〜3 人で試す。

- Dockerfile と Feature から、ツールと版の一覧を作る
- 版を `mise.toml` に移し、Dev Container も同じファイルを読む形にする
- DB を `compose.yaml` に分ける
- `apt-get` で入れていたものを見直す。
  2〜3 個を超えて残るなら、devbox も試す
- 許可が要る宛先を書き出し、プロキシの中で新しい PC から入るかを確かめる

### 段階 2: ひな形にする

- テンプレートのリポジトリに、設定・README・CI をまとめる
- CI でも `mise install --locked` を使い、手元と同じ版でテストする
- `mise doctor` と自作の `doctor` タスクで、困ったときに見る場所を決める
- 版を上げる担当と頻度を決める（例: 月に 1 回、PR で）

### 段階 3: 既定を切り替える

- 新しいリポジトリから、ひな形を使う
- 既存のリポジトリは、大きな改修のときに合わせて移す
- Dev Container は、使う人がいる間は残す。
  3 か月使われなければ消す

### 段階 4: 見直す

半年ごとに、次の変化を見る。

- `wslc` に Compose が入ったか
- mise の `daemons` が、実験的な機能でなくなったか
- Docker Desktop の料金と条件が変わったか

## 4. 続けるか、戻るか

段階 1 の終わりに、先に決めた条件で判断する。
数字は例なので、始める前にチームで決める。

| 見ること | 続ける目安 |
|---|---|
| 新しい PC での準備 | 半日かかっていたのが 1 時間以内 |
| 空きメモリ | 段階 0 より 2 GB 以上増えた |
| 「自分の PC だけ動かない」 | 月に 1 件以下 |
| 通信の許可 | 追加の宛先を認めてもらえる |

- メモリが減らず、版のずれも増えたなら、Dev Container の事前ビルドに戻す
- OS のライブラリの違いで困ったなら、devbox に進む
- 通信の許可が下りないなら、社内のミラーか、社内に置く Coder を考える

## 5. 失うものと補い方

- **隔離**: コンテナの外でツールと依存が動く。
  依存の導入スクリプトを止める、新しすぎる版を避ける、秘密の値をファイルに置かない、で減らす
- **強い再現性**: OS のライブラリは PC ごとに違う。
  CI を正とし、手元との差に早く気づけるようにする
- **信頼の確認**: `mise.toml` にはコマンドを書ける。
  コードと同じようにレビューする
- **社内の確認**: 導入の前に、ライセンス・テレメトリ・通信先を担当の部署に見てもらう。
  材料は [セキュリティとネットワーク](../facts/security-and-network.md) にある
