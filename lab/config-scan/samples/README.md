# わざと危なく書いた見本

構成の検査（[config-scan](../README.md)）の道具が、何を見つけるかを確かめるための見本。
どれも、わざと危なく書いてある。

## まとめ

- ビルド・デプロイ・適用をしない
- `github-actions/` のファイルを `.github/workflows/` に移さない（移すと動いてしまう）
- 本物の鍵やパスワードは入れていない
- `lab/` を検査するときは、ここを除く

## 中身

- **docker/Dockerfile**: 版を決めない・root で動く・URL から ADD
- **terraform/main.tf**: S3 の公開・どこからでも SSH・暗号化しないディスク・IMDSv1
- **bicep/main.bicep**: HTTP と TLS 1.0 を許すストレージ・HTTPS だけにしない App Service
- **kubernetes/deployment.yaml**: 特権・root・ホストのネットワーク
- **github-actions/insecure-workflow.yml**: `pull_request_target`・PR のタイトルをシェルに埋め込む・SHA で固定しない

## 検査する

```bash
lab/config-scan/scan.sh lab/config-scan/samples \
  --workflows lab/config-scan/samples/github-actions
```

2026-12-11 に CI で動かすと、Checkov が 66 件、Trivy が 36 件、Semgrep が 9 件、zizmor が 4 件を見つけた。
