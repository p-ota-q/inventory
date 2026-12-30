# コンテナの実行環境

> - **結論**: 代わりはあるが、Windows と Mac ではどれも仮想マシンのメモリが要る。
> - **読むとき**: Docker Desktop の設定を見直すか、別の実行環境に替えるかを考えるとき。
> - **判断ガイド**: [開発環境](../../../guides/dev-environment.md)

> **事実**。
> 公式のドキュメントとリポジトリで確かめた。
> 調べた日: 2026-12-23

Dev Container は、コンテナを動かす道具（実行環境）の上で動く。
実行環境だけを軽いものに替えられるかを調べた。

## まとめ

- Windows と Mac では、Linux のコンテナのために仮想マシンが動く
- Docker Desktop は、管理者権限なしで入れられるようになった（WSL2 を最初に有効にするときは要る）
- VS Code の Dev Containers は、Docker 以外の CLI を正式にはサポートしていない
- Podman 6 は、Windows 10 と Intel の Mac で動かない
- WSL のコンテナ機能（`wslc`）は正式版になったが、Compose がまだ無い

## 1. 一覧

| 道具 | 対応 OS | ライセンス | 確かめた版 |
|---|---|---|---|
| Docker Desktop | Win・Mac・Linux | 条件つき有料 | 4.103.0 |
| Podman Desktop | Win・Mac・Linux | Apache-2.0 | 1.31.0（2026-11-18） |
| Podman | Win 11・Mac・Linux | Apache-2.0 | 6.2.1（2026-11-24） |
| Rancher Desktop | Win・Mac・Linux | Apache-2.0 | 1.25.0（2026-11-04） |
| Colima | Mac・Linux | MIT | 0.10.3（2026-06-04） |
| WSL の `wslc` | Windows | MIT | 3.0.5（2026-11-03） |
| Apple `container` | Mac（Apple シリコン） | Apache-2.0 | 1.8.0（2026-12-15） |

日付は、版のタグが指すコミットか、リリースのページの日付。
Podman の Mac は、Apple シリコンだけ。

## 2. Dev Container（現状の土台）

- **設定**: `.devcontainer/devcontainer.json` をリポジトリに置く
- **固定**: Feature の版とハッシュを `devcontainer-lock.json` に残せる。
  CLI の 0.87.0（2026-05）から、ビルドのときに既定で作られる
- **速くする方法**: VS Code の文書は、ツール入りのイメージを CI で先に作っておくこと（事前ビルド）を勧めている
- **遅くなる所**: Windows と Mac では、PC のフォルダーをそのまま見せる方式（bind mount）が遅くなることがある。
  WSL2 の中にソースを置くか、`node_modules` などを名前付きボリュームに置くと改善する
- **ほかの CLI**: Podman 5 以降は Docker の CLI とおおむね互換で、設定の `dockerPath` で切り替える。
  ただし正式なサポートの対象ではない

出典:

- [Developing inside a Container](https://github.com/microsoft/vscode-docs/blob/main/docs/devcontainers/containers.md)（2026-12-15 版）
- [Docker options](https://github.com/microsoft/vscode-docs/blob/main/remote/advancedcontainers/docker-options.md)・[Improve performance](https://github.com/microsoft/vscode-docs/blob/main/remote/advancedcontainers/improve-performance.md)（2026-11-25 版）
- [Dev Container CLI の変更履歴](https://github.com/devcontainers/cli/blob/main/CHANGELOG.md)

## 3. Docker Desktop

### PC への負荷

- 必要なメモリは 8 GB（Windows の要件）
- **Resource Saver**: コンテナが動いていないと、既定では 5 分で仮想マシンを止める。
  公式は 2 GB 以上の節約としている
- **WSL2 の上での落とし穴**: 仮想マシンは止めず、中の Docker Engine を一時停止するだけ。
  CPU は減るが、メモリは減らない。
  さらに、WSL の連携（WSL integration）を 1 つでも有効にすると、Resource Saver 自体が働かない
- **WSL2 のメモリ**: 公式は、WSL の `autoMemoryReclaim` で減らすよう案内している。
  WSL の文書では、この設定は既定で有効（`dropCache`）
- **Docker VMM**: Windows でも選べる方式で、使っていないメモリを PC に返す。
  ただし WSL2 も使うなら、仮想マシンが 2 つ同時に動く

### 権限と費用

- **権限**: ユーザーごとのインストールなら、管理者権限は要らない。
  WSL2 を最初に有効にするときは要る
- **有料の条件**: 無料で使えるのは、従業員が 250 人未満で、年間の売上が 1,000 万ドル未満の企業と、非商用の OSS。
  政府機関は、規模によらず有料
- **料金**: Team は 1 人あたり年払いで月 15 ドル、月払いで 16 ドル。
  Pro は年払いで月 9 ドル、月払いで 11 ドル

出典:

- [Windows へのインストール](https://github.com/docker/docs/blob/main/content/manuals/desktop/setup/install/windows-install.md)・[必要な権限](https://github.com/docker/docs/blob/main/content/manuals/desktop/setup/install/windows-permission-requirements.md)
- [Resource Saver](https://github.com/docker/docs/blob/main/content/manuals/desktop/use-desktop/resource-saver.md)・[Virtual Machine Manager](https://github.com/docker/docs/blob/main/content/manuals/desktop/features/vmm/_index.md)
- [料金](https://www.docker.com/pricing)・[料金の FAQ](https://www.docker.com/pricing/faq/)

### Docker Engine だけを使う

- VS Code の文書は、WSL2 の中に Docker Engine を入れて使う方法も案内している。
  WSL の設定で `systemd` を有効にすると、自動で起動できる
- 上の有料の条件は、Docker Desktop と、それに付いてくる Docker Engine が対象。
  Linux に直接入れた Docker Engine は、OSS（Apache-2.0）として使える

出典: [Linux の Docker Desktop と Docker Engine](https://github.com/docker/docs/blob/main/content/manuals/desktop/setup/install/linux/_index.md)・[Moby のライセンス](https://github.com/moby/moby/blob/master/LICENSE)

## 4. Podman Desktop と Podman

- **負荷**: Windows では、仮想マシン（Podman machine）に 6 GB のメモリを求めている。
  Docker Desktop から替えても、軽くなるとは限らない
- **対応 OS**: Podman 6.0 で、Windows 10 と Intel の Mac のサポートが外れた
- **権限**: 本体はユーザーごとに入れられる。
  WSL か Hyper-V を有効にするときは、管理者権限が要る
- **Compose**: 使えるが、Docker Compose などの実体を別に入れる
- **制限のあるネットワーク**: 公式に専用の手順がある。
  Podman 6.0 からは、PC が信頼する証明書を仮想マシンに取り込む設定（`--import-native-ca`）もある

出典:

- [Windows へのインストール](https://github.com/podman-desktop/podman-desktop/blob/main/website/docs/installation/windows-install/index.mdx)
- [制限のある環境](https://github.com/podman-desktop/podman-desktop/blob/main/website/docs/proxy/index.mdx)
- [Podman のリリースノート](https://github.com/containers/podman/blob/main/RELEASE_NOTES.md)

## 5. そのほかの実行環境

- **Rancher Desktop**: 実行環境に `dockerd (moby)` を選ぶと、Docker の CLI と Dev Containers がそのまま使える。
  VS Code の文書でも、代わりの例に挙がっている
- **Rancher Desktop の負荷**: 公式の推奨は、メモリ 8 GB・CPU 4 コア。
  Docker Desktop の要件と同じ水準
- **Rancher Desktop の権限**: 管理者でなくても使える。
  その場合、コンテナのポートは `127.0.0.1` にだけ公開できる
- **Colima**: Mac で `docker` の CLI をそのまま使える、画面の無い道具。
  Windows では使えない
- **OrbStack**: Mac 専用（macOS 14 以降）の、Docker の代わりになるアプリ。
  ソースは非公開で、商用で使うには有料のライセンスが要る（30 日の試用のあとは個人用だけ）

出典:

- [Rancher Desktop のインストール](https://github.com/rancher-sandbox/docs.rancherdesktop.io/blob/main/docs/getting-started/installation.md)
- [Rancher Desktop と Dev Containers](https://github.com/rancher-sandbox/docs.rancherdesktop.io/blob/main/docs/how-to-guides/vs-code-remote-containers.md)
- [Colima](https://github.com/abiosoft/colima)
- [OrbStack の FAQ](https://docs.orbstack.dev/faq)・[ライセンス](https://docs.orbstack.dev/licensing)

## 6. WSL のコンテナ機能

- **何か**: WSL に付属する `wslc.exe` で、Linux のコンテナを作って動かす。
  別のエンジンを入れなくてよい
- **時期**: WSL 3.0.1（2026-09-29）のリリースノートが、正式版（generally available）と書いている
- **負荷**: メモリの上限は既定で PC の 50%。
  何も動いていないと、30 秒で仮想マシンが止まる。
  上限は `settings.yaml` で下げられる
- **Dev Containers**: CLI は 0.88.0（2026-06）で `wslc` に対応した。
  0.93.0（2026-12）にも不具合の修正が入っている
- **Compose**: 要望の issue が開いたままで、`compose.yaml` はまだ動かせない
- **Docker の API**: `DOCKER_HOST` でつなぐ口も要望の段階。
  この口に頼る道具は、そのままでは使えない

出典:

- [WSL container](https://learn.microsoft.com/en-us/windows/wsl/wsl-container)・[設定](https://learn.microsoft.com/en-us/windows/wsl/wsl-container-settings)（2026-10-16 版）
- [WSL 3.0.1 のリリース](https://github.com/microsoft/WSL/releases/tag/3.0.1)
- [Compose の要望（#40948）](https://github.com/microsoft/WSL/issues/40948)・[DOCKER_HOST の要望（#40976）](https://github.com/microsoft/WSL/issues/40976)

## 7. Apple の container

- コンテナを 1 つずつ軽い仮想マシンで動かす、Apple の OSS
- Apple シリコンと macOS 26 以降が要る。
  インストールには管理者のパスワードが要る
- Dev Containers や Compose と一緒に使えるかは、確かめていない

出典: [apple/container](https://github.com/apple/container)
