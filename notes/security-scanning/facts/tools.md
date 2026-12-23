# 構成まで検査する OSS の事実

> - **結論**: Trivy がいちばん広いが Bicep と CI の設定は見ず、Bicep は Checkov と KICS、CI は zizmor が見る。
> - **読むとき**: 検査の道具を、見る範囲・ライセンス・版で比べるとき。
> - **判断ガイド**: [セキュリティ対策](../../../guides/security.md)

> **事実のまとめ**。
> コード・依存・コンテナ・IaC・動いているクラウド・シークレット・CI の設定を検査する OSS の、ライセンス・版・見るものを出典つきで並べる。
> どれを選ぶかの考察は [design/minimal-set.md](../design/minimal-set.md) に分ける。
> 調べた日: 2026-12-11（版とライセンスは 2026-12-23 に確かめ直した）

## まとめ

- **何でも見る 1 本は無い**。
  Trivy がいちばん広いが、Bicep は読まず、CI の設定（GitHub Actions）の危ない書き方も見ない
- **Bicep を読むのは Checkov と KICS**。
  Trivy は ARM テンプレートなら読む
- **CI の設定は zizmor が専門**。
  版を SHA で固定していない・PR のタイトルをシェルに埋め込む、などを見つける
- **動いているクラウドを見るのは Prowler**（AWS・Azure・GCP など）。
  ScoutSuite は 2024-05 から更新が止まっている
- **ライセンスに注意するもの**: TruffleHog は AGPL-3.0。
  Semgrep の公式のルールは、オープンソースのライセンスではない（自分や社内で使うのはよい）

関連: 検査の種類（SAST・SCA・DAST など）の一覧は [セキュリティテストの事実](../../testing/facts/security-testing.md)

---

## 1. 何を見るかの表

○ は主な用途、△ は一部だけ、空欄は見ない。
2026-12-11 に、各道具の README・公式の文書と、手元で動かした結果から作った。

| 道具 | コード | 依存 | イメージ | IaC | クラウド | 鍵 | CI |
|---|---|---|---|---|---|---|---|
| Trivy | | ○ | ○ | ○ | | ○ | |
| Checkov | | △ | | ○ | | △ | △ |
| KICS | | | | ○ | | △ | △ |
| Semgrep CE | ○ | | | △ | | △ | |
| OSV-Scanner | | ○ | △ | | | | |
| Grype・Syft | | ○ | ○ | | | | |
| gitleaks | | | | | | ○ | |
| TruffleHog | | | | | | ○ | |
| zizmor | | | | | | | ○ |
| Prowler | | | | △ | ○ | | |

- **コード**: ソースコードの危ない書き方（SAST）
- **依存**: ライブラリの既知の脆弱性（SCA）
- **イメージ**: コンテナイメージの中の OS パッケージ
- **IaC**: Terraform・Bicep・Dockerfile・Kubernetes などの設定
- **クラウド**: 動いているクラウドのアカウントの設定
- **CI**: GitHub Actions のワークフローの書き方

---

## 2. 道具ごとの事実

版は 2026-12-23 時点の最新。
日付は、Go のモジュールのプロキシ・PyPI・Git のタグで確かめた。

### Trivy

- ライセンス: Apache-2.0
- 版: v0.77.0（2026-12-01）
- 対象: コンテナイメージ・ファイルシステム・Git リポジトリ・VM イメージ・Kubernetes
- 見つけるもの: 依存とその脆弱性・IaC の設定ミス・シークレット・ライセンス
- IaC で読む形式: Kubernetes・Dockerfile・Terraform（plan も）・CloudFormation・Azure ARM・Helm・Ansible。
  **Bicep は一覧に無い**
- 2026-03 に、配布物と GitHub Action が乗っ取られた（[サプライチェーンの事件](supply-chain-incidents.md)）

出典: [Trivy の README](https://github.com/aquasecurity/trivy)、[Trivy: IaC の対応](https://trivy.dev/docs/dev/coverage/iac/)

### Checkov

- ライセンス: Apache-2.0
- 版: 3.4.15（2026-12-13）
- 見るもの: Terraform・Bicep・ARM・CloudFormation・Kubernetes・Helm・Dockerfile・GitHub Actions など
- 2026-12-11 に、わざと危なく書いた Bicep・Terraform・Dockerfile・Kubernetes の見本で試すと、66 件を見つけた
- 有料の基盤（Prisma Cloud）につながないと、指摘に重さが付かない。
  SARIF では全部 `error` になった（手元で確かめた）

出典: [Checkov](https://github.com/bridgecrewio/checkov)、[PyPI の checkov](https://pypi.org/project/checkov/)

### KICS

- ライセンス: Apache-2.0
- 版: v2.2.3（2026-12-04）
- 見るもの: Terraform・OpenTofu・Bicep・ARM・CloudFormation・Ansible など。
  Kubernetes・Helm・Docker・Docker Compose・GitHub Workflows・OpenAPI も読む
- 2026-03・04 に、GitHub Action と Docker Hub のイメージが乗っ取られた（[サプライチェーンの事件](supply-chain-incidents.md)）

出典: [KICS の README](https://github.com/Checkmarx/kics)

### Semgrep CE と Opengrep

- **Semgrep CE**: エンジンは LGPL-2.1。
  版は 1.190.0（2026-12-17）
- **公式のルール**: 2024-12 から「Semgrep Rules License」。
  Semgrep 自身が「オープンソースのライセンスではない」と書いている
  - 個人・コンサルタント・会社が、内部で使うのはよい
  - 競合する製品や SaaS に組み込むのはだめ
- **Opengrep**: Semgrep CE 1.100.0 から分かれた LGPL-2.1 のエンジン。
  版は v2.2.0（2026-12-16）。
  自前のルールの集まりは無く、ルールは自分で用意する

出典: [Semgrep: Opengrep との比較](https://docs.semgrep.dev/faq/comparisons/opengrep)、[Opengrep](https://github.com/opengrep/opengrep)

### OSV-Scanner

- ライセンス: Apache-2.0
- 版: v2.8.1（2026-12-22）
- ロックファイルなどから依存を読み、Google の脆弱性データベース（OSV）に問い合わせる
- 問い合わせられないと、エラーを出しつつ 0 件の結果を書いた（手元で確かめた）。
  「0 件」と読み違えないよう、ログも見る

出典: [OSV-Scanner](https://github.com/google/osv-scanner)

### Grype と Syft

- ライセンス: どちらも Apache-2.0
- 版: Grype v0.124.0（2026-12-16）、Syft v1.58.0（2026-12-16）
- **Syft**: イメージやフォルダから SBOM（使っている部品の一覧）を作る
- **Grype**: イメージ・フォルダ・SBOM の既知の脆弱性を探す。
  EPSS・KEV で優先度を付けられる

出典: [Grype](https://github.com/anchore/grype)、[Syft](https://github.com/anchore/syft)

### gitleaks と TruffleHog

- **gitleaks**: MIT。
  版は v8.30.1（2026-03-12。そのあと新しい版は出ていない）。
  フォルダか Git の履歴から、鍵やトークンを探す
- **TruffleHog**: **AGPL-3.0**。
  版は v3.101.0（2026-12-22）。
  800 種類以上の鍵を見分け、本物かどうかを実際にログインして確かめる機能がある

出典: [gitleaks](https://github.com/gitleaks/gitleaks)、[TruffleHog](https://github.com/trufflesecurity/trufflehog)

### zizmor

- ライセンス: MIT
- 版: 1.33.1（2026-11-22）
- GitHub Actions のワークフローを静的に調べる
- 主な監査:
  - **unpinned-uses**: アクションを SHA で固定していない
  - **template-injection**: 誰でも書ける値（PR のタイトルなど）をシェルに埋め込む
  - **dangerous-triggers**: `pull_request_target` などの危ない起動
  - **excessive-permissions**: 権限が広すぎる
  - **artipacked**: checkout の資格情報がディスクに残る
- 4 つの監査（偽のコミット・タグの取り違えなど）だけ、GitHub への問い合わせが要る。
  `--offline` で外せる

出典: [zizmor: 監査の一覧](https://docs.zizmor.sh/audits/)

### Prowler と ScoutSuite

- **Prowler**: Apache-2.0。
  版は 5.55.0（2026-12-11）。
  AWS・Azure・GCP・Kubernetes・GitHub・M365 などの、動いている設定を調べる。
  README の表では、AWS に 662・Azure に 191 の検査がある
- **ScoutSuite**: GPL-2.0。
  最後のリリース（5.14.0）と最後のコミットが、どちらも 2024-05-10

出典: [Prowler](https://github.com/prowler-cloud/prowler)、[ScoutSuite](https://github.com/nccgroup/ScoutSuite)
