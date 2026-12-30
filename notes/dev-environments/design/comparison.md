# 観点ごとの比較

> - **結論**: 負荷・学びやすさ・Windows では mise、再現性では Nix を使う道具と Dev Container が強い。
> - **読むとき**: 候補を並べて、自分のチームの条件に合うものを絞るとき。
> - **判断ガイド**: [開発環境](../../../guides/dev-environment.md)

> **考察（推測を含む）**。
> [事実の文書](../README.md#読む順番)をもとに、筆者が付けた評価で、主観を含む。
> 書いた日: 2026-12-23

◎ 強い・○ 足りる・△ 条件つき・× 弱い、で並べた。
同じプロジェクトで測った数字ではないので、試すときの当たりを付けるために使う。

## まとめ

- 全部の観点で強いものは無い。
  **負荷の軽さと再現性は引き換え**になる
- 今の困りごとは PC の負荷なので、コンテナを減らす mise の形が合う
- 実行環境だけを替える案（Podman など）は、費用には効くが、負荷にはあまり効かない
- クラウド型は負荷に一番効くが、ネットワークと費用の壁が残る

## 1. 使いやすさ

「移行」は、今の Dev Container の資産からの移しやすさ。

| 案 | PC の負荷 | 学びやすさ | 移行 |
|---|---|---|---|
| Dev Container のまま | × | ○ | ◎ |
| 実行環境だけ替える | △ | ○ | ◎ |
| mise ＋ DB だけコンテナ | ○ | ◎ | ○ |
| mise だけ（DB もコンテナなし） | ◎ | ○ | △ |
| devbox | ○ | ○ | ○ |
| devenv | ○ | △ | △ |
| Flox | ○ | ○ | △ |
| Nix flakes | ○ | × | × |
| asdf | ◎ | ○ | △ |
| Codespaces | ◎ | ◎ | ◎ |
| Coder（自前） | ◎ | △ | ○ |

- Nix を使う道具は仮想マシンが要らない代わりに、`/nix/store` にディスクを使う
- mise だけの形は、PostgreSQL などを動かす機能がまだ実験的なので、移行を△にした
- Coder の学びやすさは、サーバーを運用する人の負担を含めた

## 2. 対応 OS

| 案 | Windows | Mac | Linux |
|---|---|---|---|
| Dev Container | WSL2 など | ○ | ○ |
| Podman 6 | 11 だけ・WSL2 など | Apple シリコン | ○ |
| mise | そのまま | ○ | ○ |
| Pixi | そのまま | ○ | ○ |
| devbox・devenv・Nix | WSL2 | Apple シリコン | ○ |
| Flox | WSL2 | ○ | ○ |
| asdf | WSL2 | ○ | ○ |
| Codespaces・Coder | ブラウザーか VS Code | 同じ | 同じ |

- 「WSL2 など」は、Hyper-V などの別の仮想化でも動くという意味
- devbox・devenv は、新しい nixpkgs（26.11 以降）を使う場合に Intel の Mac が外れる
- mise は Windows でそのまま動くが、シェルのスクリプトは書き分けが要る。
  チームに Mac もいるなら、Windows は WSL2 の中にそろえるほうが楽

## 3. 配布と再現性

| 案 | リポジトリに置くもの | 固定の強さ |
|---|---|---|
| Dev Container | `.devcontainer/` | ○（事前ビルドで◎） |
| mise | `mise.toml`・`mise.lock` | ○ |
| asdf | `.tool-versions` | △ |
| devbox | `devbox.json`・`devbox.lock` | ◎ |
| devenv | `devenv.nix`・`devenv.lock` | ◎ |
| Flox | `.flox/` | ◎ |
| Nix flakes | `flake.nix`・`flake.lock` | ◎ |

- どれも Git に置けるので、配り方の差は小さい。
  差が出るのは、何をそろえられるか
- mise がそろえるのは、ツールの版まで。
  画像の処理や DB の接続で OS のライブラリに頼るなら、devbox か Dev Container が向く
- Dev Container は、Dockerfile の `apt-get` で入れたものが日によって変わる。
  事前ビルドのイメージをハッシュで指すと、強く固定できる

## 4. 安全性と通信

| 案 | 隔離 | 管理者権限 | 通信の制限の中 |
|---|---|---|---|
| Dev Container | ○ | WSL2 の有効化 | △ |
| mise | × | 不要 | △ |
| asdf | × | 不要 | △ |
| devbox・devenv・Flox | × | 導入で要る | △ |
| Codespaces | ◎ | 不要 | × |
| Coder（自前） | ◎ | サーバーの側だけ | ○ |

- **隔離が無くなるのは、mise や devbox に移るときの一番の損**。
  悪い npm のパッケージが入ると、開発者のファイルや鍵に直接触れる
- Dev Container の隔離も完全ではない。
  ソースのフォルダーや Git の認証は、中から使える
- 通信の制限は、どの案でも許可する宛先の確認が要る。
  細かい差は [セキュリティとネットワーク](../facts/security-and-network.md#4-通信を絞った環境) にある

## 5. 費用と続きやすさ

| 案 | 費用 | 開発の様子 |
|---|---|---|
| Docker Desktop | 規模により有料 | 活発 |
| Podman・Rancher Desktop | 無料 | 活発 |
| mise | 無料 | とても活発・1 人が中心 |
| asdf | 無料 | 続いている |
| devbox | CLI は無料 | 活発・1 社が中心 |
| devenv | CLI は無料 | 活発・1 社が中心 |
| Flox | 一部が有料 | 活発・1 社が中心 |
| Nix | 無料 | 活発・コミュニティ |
| Codespaces | 時間と容量 | 活発 |
| Coder | サーバー代・一部が有料 | 活発 |
| Dev Box | — | 2028-09-18 に終了 |
| DevPod | 無料 | 止まっている |

- mise は開発が速い分、動きが変わることもある。
  使う版を決めて、上げるときは PR で確かめる
- 1 人や 1 社が中心の道具は、止まったときの逃げ道を先に見ておく。
  mise の設定は短い TOML なので、書き直しは軽い
- devbox の中身は Nix なので、止まっても flakes などに移る道がある

## 6. 選ばなかったもの

- **DevPod**: 安定版が 1 年 9 か月出ていない。
  フォークと Devsy は、続くかを見極めるには新しい
- **Microsoft Dev Box**: 終了の日が決まっている
- **asdf**: mise が同じファイルを読め、ハッシュの固定と Windows への対応もある。
  すでに使っているチームが急いで替える必要は無い
- **Nix flakes を直接書く**: 学ぶ量が多い。
  同じ土台を devbox で使える
- **Vagrant**: 仮想マシンごと動かすので、負荷を下げる目的に合わない
- **`wslc`**: Compose が無いので、今の構成をそのまま移せない。
  出そろったら、Windows の有力な候補になる
