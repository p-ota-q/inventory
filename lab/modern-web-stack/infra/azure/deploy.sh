#!/usr/bin/env bash
# Azure（Container Apps・Storage・Front Door）へ出す手順の見本。.github/workflows/deploy-azure.yml から呼ぶ。
# 動かしていない。Container Apps の環境・アプリ・ジョブ・ストレージなどは、IaC（Bicep など）で先に作ってある前提。
# 順番と理由は infra/aws/deploy.sh と同じ（マイグレーション → API → BFF → SPA）。
#
# 使う環境変数: API_IMAGE BFF_IMAGE RESOURCE_GROUP STORAGE_ACCOUNT FRONT_DOOR_PROFILE FRONT_DOOR_ENDPOINT
set -euo pipefail

: "${API_IMAGE:?}" "${BFF_IMAGE:?}" "${RESOURCE_GROUP:?}" "${STORAGE_ACCOUNT:?}"
: "${FRONT_DOOR_PROFILE:?}" "${FRONT_DOOR_ENDPOINT:?}"

echo "== 1. マイグレーション（手動で起動するジョブ）"
az containerapp job update -g "$RESOURCE_GROUP" -n taskboard-migrate --image "$API_IMAGE" -o none
execution="$(az containerapp job start -g "$RESOURCE_GROUP" -n taskboard-migrate --query name -o tsv)"
for _ in $(seq 1 60); do
  status="$(az containerapp job execution show -g "$RESOURCE_GROUP" -n taskboard-migrate \
    --job-execution-name "$execution" --query properties.status -o tsv)"
  case "$status" in
    Succeeded) break ;;
    Failed | Stopped | Degraded)
      echo "マイグレーションが失敗した（$status）。ここで止める" >&2
      exit 1
      ;;
  esac
  sleep 10
done
if [ "${status:-}" != Succeeded ]; then
  echo "マイグレーションが 10 分で終わらなかった" >&2
  exit 1
fi

# 単一リビジョンのモード。新しいリビジョンが準備できる（readiness プローブが通る）まで古いものに流す
for app in api bff; do
  echo "== 2-3. $app"
  image_var="${app^^}_IMAGE"
  az containerapp update -g "$RESOURCE_GROUP" -n "taskboard-$app" --image "${!image_var}" -o none
done

echo "== 4. SPA（静的 Web サイトの \$web コンテナー）"
# ハッシュ付きのファイルを先に、index.html を最後に置く。古いファイルは消さない（ライフサイクルで消す）
# '$web' は静的 Web サイトのコンテナーの名前そのもの（シェルの変数ではない）
# shellcheck disable=SC2016
az storage blob upload-batch --auth-mode login --account-name "$STORAGE_ACCOUNT" \
  -d '$web' --destination-path assets -s web/dist/assets --overwrite \
  --content-cache-control 'public, max-age=31536000, immutable' -o none
# shellcheck disable=SC2016
az storage blob upload --auth-mode login --account-name "$STORAGE_ACCOUNT" \
  -c '$web' -n index.html -f web/dist/index.html --overwrite \
  --content-cache-control 'no-cache' -o none
az afd endpoint purge -g "$RESOURCE_GROUP" --profile-name "$FRONT_DOOR_PROFILE" \
  --endpoint-name "$FRONT_DOOR_ENDPOINT" --content-paths '/index.html'
