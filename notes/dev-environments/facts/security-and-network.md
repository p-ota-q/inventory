# セキュリティとネットワーク

> - **結論**: どの道具も出どころの確認が要る。
>   mise は分析の情報を送らず、devbox と Flox は止める設定が要る。
> - **読むとき**: 道具を入れてよいかの確認や、プロキシの中での使い方を調べるとき。
> - **判断ガイド**: [開発環境](../../../guides/dev-environment.md)

> **事実**。
> 公式のドキュメントとソースコードで確かめた。
> 調べた日: 2026-12-23

## まとめ

- **出どころ**: mise は作者の配布物を直接取り、Nix を使う道具は nixpkgs のパッケージを取る
- **lock の意味**: 中身がすり替わったことには気づける。
  元から悪いものが入っていたかは分からない
- **テレメトリ**: `DO_NOT_TRACK=1` を配ると、devbox と Flox を止められる
- **権限**: mise はユーザーの権限だけで入る。
  Nix・WSL2 の有効化には管理者権限が要る
- **コンテナの外で動かすこと**: ツールや依存が、開発者のファイルに直接触れられるようになる

## 1. テレメトリと止め方

| 道具 | 既定 | 止め方 |
|---|---|---|
| mise | 送らない | 不要 |
| devbox | 送る | `DO_NOT_TRACK=1` |
| Flox | 送る | `FLOX_DISABLE_METRICS=true` |
| devenv | 記載が見つからない | 確かめていない |
| asdf | 記載が見つからない | 確かめていない |
| Docker Desktop | 送る | 設定の Send usage statistics を切る |
| Podman Desktop | 最初に聞く | 設定か、管理用の設定ファイル |
| VS Code | 送る | `telemetry.telemetryLevel` を `off` |
| Coder | 送る | `CODER_TELEMETRY_ENABLE=false` |

- mise も、版の一覧や更新の確認のために `mise-versions.jdx.dev` などへ通信する。
  2026.11.14 までの版は、入れたツールの記録も送っていた
- devbox の止め方は、文書ではなくソースコードで確かめた。
  `1` か `true` が効く
- Flox は `FLOX_DISABLE_METRICS=1` だとエラーになる。
  `true` と書くか、`DO_NOT_TRACK=1` を使う
- Rancher Desktop にも、統計を送るかの設定がある

出典:

- [mise の FAQ](https://github.com/jdx/mise/blob/main/docs/faq.md)
- [devbox のソース](https://github.com/jetify-com/devbox/blob/main/internal/telemetry/telemetry.go)・[Flox のマニュアル](https://github.com/flox/flox/blob/main/cli/flox/doc/flox.md)
- [Docker Desktop の設定](https://github.com/docker/docs/blob/main/content/manuals/desktop/settings-and-maintenance/settings.md)・[Podman Desktop の利用データ](https://github.com/podman-desktop/podman-desktop/blob/main/USAGE_DATA.md)
- [VS Code の Telemetry](https://github.com/microsoft/vscode-docs/blob/main/docs/configure/telemetry.md)

## 2. パッケージの出どころ

### mise

- Node.js はハッシュと OpenPGP の署名、Go はハッシュ、ビルド済みの Python は GitHub の証明（attestation）を確かめる
- ほかのツールは、配布元が署名や証明を出しているときだけ確かめられる。
  `mise tool <名前>` の `Security` の行で分かる
- 出てから 24 時間たっていない版は、既定で選ばない。
  `minimum_release_age` で延ばせる
- 設定ファイルにコマンドを書けるので、実行の前に「信頼」が要る。
  ただし端末で自分が `mise` を打つと、そのフォルダーは自動で信頼される
- 信頼は場所に付くので、あとで中身が変わっても有効なまま。
  変わるたびに確かめたいなら、paranoid の設定を使う

出典: [mise の Security](https://github.com/jdx/mise/blob/main/docs/security.md)

### Nix を使う道具

- パッケージの作り方は、公開の [nixpkgs](https://github.com/NixOS/nixpkgs) にまとまっている
- lock ファイルが nixpkgs のコミットを指すので、いつ入れても同じ定義になる
- 導入の手順は、ネットから取ったスクリプトをそのまま動かす形が多い。
  職場で使うなら、中身を確かめて版を固定したものを配る

### コンテナのイメージ

- `postgres:18` のようなタグは、あとで中身が変わる。
  完全にそろえるなら `@sha256:…` を付ける
- Dev Container の Feature は、`devcontainer-lock.json` にハッシュが残る
- `mise generate devcontainer` が使う Feature は、公式ではなくコミュニティのもの（`devcontainers-extra`）

### asdf

- プラグインは作者ごとの責任で、本体のセキュリティ方針の対象外

## 3. 管理者権限

| 道具 | 管理者権限 |
|---|---|
| mise | 要らない |
| WSL2 | 最初の有効化で要る |
| Nix・devbox・devenv・Flox | 導入で要る（WSL2 は中の `sudo`） |
| Docker Desktop | ユーザーごとの導入なら要らない |
| Podman Desktop | 本体は要らない（WSL の有効化で要る） |

- Nix の公式の推奨（マルチユーザー）は、専用のユーザーと常駐のサービスを作る
- WSL の中の root は、Windows の管理者の権限を持たない。
  Windows のファイルには、起動したユーザーの権限で触る
- Intune やグループポリシーで、WSL を使ってよいかと主な設定を管理できる。
  Microsoft Defender for Endpoint は、WSL の中のできごとも見られる

出典:

- [Nix のインストール](https://github.com/NixOS/nix/blob/master/doc/manual/source/installation/index.md)
- [企業での WSL](https://learn.microsoft.com/en-us/windows/wsl/enterprise)・[Intune での WSL の設定](https://learn.microsoft.com/en-us/windows/wsl/intune)

## 4. 通信を絞った環境

### WSL2

- `autoProxy=true`（既定）で、Windows のプロキシの設定を引き継ぐ
- VPN で切れるときは `networkingMode=mirrored` と `dnsTunneling=true` を公式が勧めている（Windows 11 22H2 以降）

### mise

- `url_replacements` で、取りに行く先を社内のミラーに書き換えられる
- lock があっても、手元に無いものはネットから取る。
  オフラインで入るという意味ではない
- 要る宛先は言語ごとに違う。
  Node.js は `nodejs.org`、ビルド済みの Python は `mise-versions.jdx.dev` と GitHub
- 通信を絞った環境で試した結果は、[コンテナを使わない道具](local-tools.md#手元で試した結果) にある

### Nix を使う道具

- 会社の証明書は `ssl-cert-file` で渡せる
- ビルド済みのものが取れないと、自分の PC でソースから作り始めて、時間がかかる

### コンテナの道具

- Podman 6.0 からは、PC が信頼する証明書を仮想マシンに取り込める
- イメージの置き場所（Docker Hub や `ghcr.io` など）への通信が要る

出典:

- [mise の URL replacements](https://github.com/jdx/mise/blob/main/docs/url-replacements.md)
- [Nix の環境変数と証明書](https://github.com/NixOS/nix/blob/master/doc/manual/source/installation/env-variables.md)
- [WSL の設定](https://learn.microsoft.com/en-us/windows/wsl/wsl-config)・[Podman のリリースノート](https://github.com/containers/podman/blob/main/RELEASE_NOTES.md)
