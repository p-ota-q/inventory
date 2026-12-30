# コンテナを使わない道具

> - **結論**: Windows でそのまま動くのは mise と Pixi。
>   Nix を使う道具は WSL2 が要る。
> - **読むとき**: 言語やツールの版を、コンテナなしでそろえる道具を選ぶとき。
> - **判断ガイド**: [開発環境](../../../guides/dev-environment.md)

> **事実**。
> 公式のドキュメントとリポジトリで確かめ、mise だけは手元でも動かした。
> 調べた日: 2026-12-23

PC に直接入れて、プロジェクトごとに版を切り替える道具を調べた。
仮想マシンを使わないので、コンテナの分のメモリは要らない（Windows で WSL2 を使う場合は、WSL2 の分が要る）。

## まとめ

- **版を切り替える道具**: mise・asdf。
  作者が配るビルドを入れる。
  OS のライブラリまではそろわない
- **Nix を使う道具**: devbox・devenv・Flox・Nix flakes。
  ライブラリまで含めてそろう。
  最初の導入が重い
- 6 つとも、2026-09 から 12 月の間に新しい版が出ている

## 1. 一覧

| 道具 | Windows | 固定のファイル | 確かめた版 |
|---|---|---|---|
| mise | そのまま動く | `mise.lock` | 2026.12.15（12-21） |
| asdf | WSL2 | `.tool-versions` | 0.20.2（09-22） |
| devbox | WSL2 | `devbox.lock` | 0.23.2（12-22） |
| devenv | WSL2 | `devenv.lock` | 2.4.0（09-24） |
| Flox | WSL2 | `manifest.lock` | 1.21.1（12-15） |
| Nix flakes | WSL2 | `flake.lock` | 2.36.1（12-13） |

日付はすべて 2026 年で、版のタグが指すコミットの日付。
ライセンスは、mise と asdf が MIT、devbox と devenv が Apache-2.0、Flox が GPL-2.0、Nix が LGPL-2.1。

## 2. mise

- **できること**: 言語とツールの版・環境変数・タスクを、`mise.toml` 1 枚に書く
- **固定**: `mise.lock` に、正確な版・ダウンロード先・ハッシュを OS ごとに残す。
  `mise install --locked` は、lock に書いたとおりにだけ入れる
- **固定できない範囲**: アプリの依存（npm や pip）と、OS のライブラリ。
  `package-lock.json` などは別に要る
- **Windows**: PowerShell でそのまま動く。
  ただし asdf のプラグインで入れる道具は動かない
- **Dev Container とのつながり**: `mise generate devcontainer` で、同じ設定を読む Dev Container を作れる
- **DB**: `mise daemons` で PostgreSQL などをコンテナなしで動かせるが、まだ実験的な機能

出典:

- [FAQ](https://github.com/jdx/mise/blob/main/docs/faq.md)・[mise.lock](https://github.com/jdx/mise/blob/main/docs/dev-tools/mise-lock.md)
- [サービスのプリセット](https://github.com/jdx/mise/blob/main/docs/daemons/presets.md)
- [Dev Container の生成](https://github.com/jdx/mise/blob/main/docs/cli/generate/devcontainer.md)

### 手元で試した結果

2026-12-23 に、Linux のコンテナの中で mise 2026.12.15 を動かした。
外への通信を許可リストで絞った環境で、mise の配信元（`mise-versions.jdx.dev`）には届かない。

- **Node.js 24**: 3 つの OS 向けの lock を作り、`mise install --locked` で入った。
  ダウンロードから展開まで 3.4 秒、ディスクは 208 MB
- **Python 3.13**: 入らなかった。
  ビルド済みの Python の一覧を、届かない配信元から取るため
- **分かること**: 通信を絞った職場では、使う言語ごとに要る宛先を先に確かめる必要がある

## 3. asdf

- **できること**: 言語とツールの版を `.tool-versions` に書いて切り替える
- **固定**: 正確な版しか書けないので、版はそろう。
  ハッシュは残らない
- **注意**: 道具ごとのプラグインは、それぞれの作者の責任になる。
  asdf の本体のセキュリティ方針の対象外
- **移りやすさ**: mise は `.tool-versions` をそのまま読める

出典:

- [FAQ](https://github.com/asdf-vm/asdf/blob/master/docs/more/faq.md)・[セキュリティ方針](https://github.com/asdf-vm/asdf/blob/master/SECURITY.md)
- [asdf から mise への移行](https://github.com/jdx/mise/blob/main/docs/dev-tools/comparison-to-asdf.md)

## 4. devbox

- **できること**: `devbox.json` に `nodejs@24` のように書くと、Nix のパッケージで環境を作る。
  Nix の言語は書かなくてよい
- **固定**: `devbox.lock` に、正確な版と Nix のコミットを残す
- **DB**: PostgreSQL・MySQL・Redis などのプラグインがあり、コンテナなしで `devbox services` から動かせる
- **Dev Container とのつながり**: `devbox generate devcontainer` で作れる
- **起きやすい問題**: 古いパッケージや、npm・pip で入れたものと混ぜると、`GLIBC` の版のエラーが出ることがある。
  公式の FAQ に直し方がある
- **導入**: Nix が無ければ自動で入れる

出典:

- [インストール](https://github.com/jetify-com/docs/blob/main/devbox/installing-devbox/index.mdx)・[FAQ](https://github.com/jetify-com/docs/blob/main/devbox/faq/index.mdx)
- [版の固定](https://github.com/jetify-com/docs/blob/main/devbox/guides/pinning-packages/index.mdx)・[サービス](https://github.com/jetify-com/docs/blob/main/devbox/guides/services/index.mdx)

## 5. devenv

- **できること**: `devenv.nix` に、言語・サービス・Git のフック・テストまで書く。
  サービスは PostgreSQL・MySQL・Redis など 40 種類以上
- **固定**: `devenv.lock`
- **学ぶこと**: 設定は Nix の言語で書く
- **注意**: 公式の手順は、GitHub の API の回数制限を避けるために、アクセストークンの設定を勧めている
- **Dev Container とのつながり**: 設定を 1 行足すと `devcontainer.json` を作る

出典:

- [Getting Started](https://github.com/cachix/devenv/blob/main/docs/src/content/docs/getting-started.mdx)・[README](https://github.com/cachix/devenv/blob/main/README.md)
- [Codespaces と Dev Container](https://github.com/cachix/devenv/blob/main/docs/src/content/docs/integrations/codespaces-devcontainer.md)

## 6. Flox

- **できること**: `flox install` で足したパッケージを `.flox` フォルダーに残し、Git で配る。
  Nix の言語は書かなくてよい
- **固定**: `.flox/env/manifest.lock`
- **DB**: `[services]` に起動のコマンドを書いて動かす
- **導入**: Mac は Homebrew か pkg、Linux は deb か rpm。
  すでにある Nix は置き換えられる
- **費用**: CLI は OSS。
  チーム向けの一部の機能は有料（Flox for Teams）

出典:

- [インストール](https://github.com/flox/floxdocs/blob/main/docs/install-flox/install.md)・[環境の共有](https://github.com/flox/floxdocs/blob/main/docs/tutorials/sharing-environments.md)
- [サービス](https://github.com/flox/floxdocs/blob/main/docs/concepts/services.md)・[README](https://github.com/flox/flox/blob/main/README.md)

## 7. Nix flakes

- **できること**: `flake.nix` と `flake.lock` で、環境もビルドも固定する。
  devbox・devenv・Flox の土台にあたる
- **注意**: flakes は公式のインストーラーでも「実験的」な機能で、入れるときに有効にするかを選ぶ
- **対応 OS**: Linux・WSL2・Apple シリコンの Mac。
  Intel の Mac は、パッケージ集（nixpkgs）の 26.11 からサポートが外れた

出典:

- [Nix のインストール](https://github.com/NixOS/nix/blob/master/doc/manual/source/installation/index.md)・[公式のインストーラー](https://github.com/NixOS/nix-installer)
- [nixpkgs 26.11 のリリースノート](https://github.com/NixOS/nixpkgs/blob/master/doc/release-notes/rl-2611.section.md)

## 8. ほかの道具

- **[Pixi](https://github.com/prefix-dev/pixi)**: conda のパッケージを使い、Windows・Mac・Linux でそのまま動く。
  lock ファイルが標準で付く。
  Python とデータ分析が中心なら候補（0.87.0、2026-12-14）
- **[aqua](https://github.com/aquaproj/aqua)**: CLI の道具の版をそろえる（2.66.7、2026-12-23）
- **[proto](https://github.com/moonrepo/proto)**: 言語の版をそろえる（0.65.2、2026-12-22）
- **[Vagrant](https://github.com/hashicorp/vagrant)**: 仮想マシンごと配る。
  負荷を下げる目的に合わず、最新の版も 2025-08-21 の 2.4.9
- **[WinGet Configuration](https://learn.microsoft.com/en-us/windows/package-manager/configuration/)**: Windows の側に入れるアプリと設定をファイルに書く。
  WSL やエディターの準備に使え、上の道具と組み合わせられる
