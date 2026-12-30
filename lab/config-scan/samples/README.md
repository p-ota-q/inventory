# わざと危なく書いた見本

> - **結論**: 検査の道具が見つけるはずのものを確かめるための、わざと危なく書いた見本で、デプロイはしない。
> - **読むとき**: 検査の道具を入れた・版を上げたあとに、正しく見つけるかを確かめるとき。
> - **判断ガイド**: [セキュリティ対策](../../../guides/security.md)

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
