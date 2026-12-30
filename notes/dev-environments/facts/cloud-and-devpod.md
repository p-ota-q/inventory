# クラウド型と DevPod

> - **結論**: Dev Box は終了が決まり、DevPod は止まっている。
>   残るのは Codespaces と自前の Coder。
> - **読むとき**: PC の外に環境を置く案や、DevPod を候補に入れるかを決めるとき。
> - **判断ガイド**: [開発環境](../../../guides/dev-environment.md)

> **事実**。
> 公式のドキュメント・リポジトリ・issue で確かめた。
> 調べた日: 2026-12-23

PC の負荷は小さいが、いつも通信が要り、時間かサーバーの費用がかかる。

## まとめ

- **Codespaces**: 組織には無料枠が無く、使った時間と容量で課金される
- **Microsoft Dev Box**: 2028-09-18 に終了する。
  公式は新しく頼らないよう勧めている
- **Coder**: 自分のサーバーに置く OSS。
  開発が続いている
- **DevPod**: 公式の終了宣言は見つからないが、安定版は 2025-03-10 が最後
- **Gitpod と Daytona**: どちらも、以前の OSS の形では勧められていない

## 1. GitHub Codespaces

### 料金

| 項目 | 単価 |
|---|---|
| 2 コア | 1 時間 0.18 ドル |
| 4 コア | 1 時間 0.36 ドル |
| 8 コア | 1 時間 0.72 ドル |
| 保存 | 1 GB・1 か月 0.07 ドル |

- 個人の無料枠は、Free で月 120 時間（コア数で割る）と 15 GB。
  組織とエンタープライズのプランには無料枠が無い
- **計算の例**: 4 コアを月 160 時間、保存 30 GB なら、1 人あたり月に約 59.7 ドル（57.6 ＋ 2.1）
- 保存の料金は、止めている間もかかる

### ネットワークと管理

- 社内の通信の制限で切れることがある。
  要る宛先は `gh api meta --jq .domains.codespaces` で分かる
- 動きが無いと、既定では 30 分で止まる
- 組織では、マシンの大きさ・止まるまでの時間・保存の期間・1 人あたりの数を制限できる
- 管理対象のユーザー（Enterprise Managed Users）が持つリポジトリでは使えない

出典:

- [Codespaces の課金](https://docs.github.com/en/billing/concepts/product-billing/github-codespaces)
- [接続のトラブル対応](https://docs.github.com/en/codespaces/troubleshooting/troubleshooting-your-connection-to-github-codespaces)
- [組織での管理](https://docs.github.com/en/codespaces/managing-codespaces-for-your-organization)

## 2. Microsoft Dev Box

- 2026-09-14 に終了に向けた期間に入り、2028-09-18 17:00（UTC）に終わる
- 残った環境は、終了のあとに消される見込み
- 公式の移行先は Windows 365。
  ただし 1 対 1 の置き換えではないと書いている

出典: [Microsoft Dev Box retirement guide](https://learn.microsoft.com/en-us/azure/dev-box/dev-box-retirement-guide)

## 3. Coder

- 自分のサーバーやクラウドに置いて、開発環境を配る。
  本体は AGPL-3.0 で、2.40.3 が 2026-12-22 に出ている
- `devcontainer.json` を使える。
  Nix を使う方法も書かれている
- インターネットにつながらない環境に置く手順がある
- **テレメトリ**: 既定で有効。
  最初に作ったユーザーのメールアドレスは、そのままの文字で送られる。
  `CODER_TELEMETRY_ENABLE=false` で止める
- サーバーの用意・更新・監視は、自分たちの仕事になる

出典:

- [Dev Containers](https://github.com/coder/coder/blob/main/docs/admin/integrations/devcontainers/index.md)・[Telemetry](https://github.com/coder/coder/blob/main/docs/admin/setup/telemetry.md)
- [Coder のリポジトリ](https://github.com/coder/coder)

## 4. DevPod の現状

「開発が止まった」という話を、リポジトリで確かめた。

### 確かめられたこと

- 元のリポジトリ（`loft-sh/devpod`）の安定版は、2025-03-10 の 0.6.15 が最後
- `main` の最後のコミットは 2025-11-14
- リポジトリはアーカイブされておらず、README にも終了の案内は無い
- 保守を尋ねる issue は、開発元の回答が見当たらないまま、自動の整理で閉じられた
- 「1 年以上、保守されていない」と書いた issue もある。
  書いたのはフォークの作者で、開発元ではない

### 確かめられなかったこと

- 開発元の公式の終了宣言は、見つからなかった
- 「OSS をやめるわけではない」という Slack の発言の画像が issue にあるが、元の発言は確かめられない

### 後継

- フォーク（`skevetter/devpod`）は、2026-10-02 に 0.26.3 が出ている
- 同じ作者は、軸足を新しい [Devsy](https://github.com/devsy-org/devsy) に移すと書いている。
  Devsy は 2026-12-22 に 1.29.0 が出た
- どちらも、個人が中心で始めた新しいプロジェクト

新しく採用する理由は弱い。
もともと `devcontainer.json` を使う道具なので、設定は VS Code の Dev Containers などでも使える。

出典:

- [loft-sh/devpod](https://github.com/loft-sh/devpod)
- issue: [#1915](https://github.com/loft-sh/devpod/issues/1915)・[#1946](https://github.com/loft-sh/devpod/issues/1946)・[#1992](https://github.com/loft-sh/devpod/issues/1992)
- [フォークの作者の説明（#773）](https://github.com/skevetter/devpod/issues/773)

## 5. ほかの候補

- **Gitpod**: Ona に名前が変わった。
  以前の版（Classic）の従量課金は、2025-10-15 に終わった
- **Daytona**: OSS のリポジトリは 2026-06 から保守されていない。
  今は AI のコードを動かす基盤が中心
- **Eclipse Che**: Kubernetes に置く開発環境。
  7.126.0 が 2026-12-16 に出ている

出典:

- [Gitpod の README](https://github.com/gitpod-io/gitpod)
- [Daytona の README](https://github.com/daytonaio/daytona)
- [Eclipse Che](https://github.com/eclipse-che/che)
