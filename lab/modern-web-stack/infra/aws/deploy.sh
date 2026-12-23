#!/usr/bin/env bash
# AWS（ECS Fargate・S3・CloudFront）へ出す手順の見本。.github/workflows/deploy-aws-env.yml から呼ぶ。
# 動かしていない。クラスター・サービス・タスク定義・バケットなどは、IaC（Terraform など）で先に作ってある前提。
#
# 順番と理由:
#   1. マイグレーション: 新しい API が使う列や表を先に足す（足すだけの変更。消すのは次のリリース以降）
#   2. API: 古い BFF からの呼び出しにも答えられる形で出す（契約は後ろ向きの互換を保つ）
#   3. BFF: 新しい API を使い始める
#   4. SPA: 中身の名前にハッシュの付いたファイルを先に置き、最後に index.html を差し替える
#
# 使う環境変数: API_IMAGE BFF_IMAGE ECS_CLUSTER PRIVATE_SUBNETS MIGRATE_SECURITY_GROUP WEB_BUCKET CF_DISTRIBUTION_ID
set -euo pipefail

: "${API_IMAGE:?}" "${BFF_IMAGE:?}" "${ECS_CLUSTER:?}" "${PRIVATE_SUBNETS:?}"
: "${MIGRATE_SECURITY_GROUP:?}" "${WEB_BUCKET:?}" "${CF_DISTRIBUTION_ID:?}"

# タスク定義の今の版を読み、イメージだけを差し替えた新しい版を登録して、その ARN を返す
register_with_image() {
  local family="$1" image="$2"
  aws ecs describe-task-definition --task-definition "$family" --query taskDefinition --output json \
    | jq --arg image "$image" '
        .containerDefinitions[0].image = $image
        | del(.taskDefinitionArn, .revision, .status, .requiresAttributes,
              .compatibilities, .registeredAt, .registeredBy)' \
    > /tmp/taskdef.json
  aws ecs register-task-definition --cli-input-json file:///tmp/taskdef.json \
    --query taskDefinition.taskDefinitionArn --output text
}

echo "== 1. マイグレーション"
migrate_def="$(register_with_image taskboard-migrate "$API_IMAGE")"
task_arn="$(aws ecs run-task \
  --cluster "$ECS_CLUSTER" \
  --task-definition "$migrate_def" \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[$PRIVATE_SUBNETS],securityGroups=[$MIGRATE_SECURITY_GROUP],assignPublicIp=DISABLED}" \
  --query 'tasks[0].taskArn' --output text)"
aws ecs wait tasks-stopped --cluster "$ECS_CLUSTER" --tasks "$task_arn"
exit_code="$(aws ecs describe-tasks --cluster "$ECS_CLUSTER" --tasks "$task_arn" \
  --query 'tasks[0].containers[0].exitCode' --output text)"
if [ "$exit_code" != 0 ]; then
  echo "マイグレーションが失敗した（終了コード $exit_code）。ここで止める" >&2
  exit 1
fi

# サービスは IaC で「デプロイのサーキットブレーカー（失敗したら前の版に戻す）」を有効にしてある
for svc in api bff; do
  echo "== 2-3. $svc"
  image_var="${svc^^}_IMAGE"
  def="$(register_with_image "taskboard-$svc" "${!image_var}")"
  aws ecs update-service --cluster "$ECS_CLUSTER" --service "taskboard-$svc" \
    --task-definition "$def" --query 'service.deployments[0].id' --output text
  aws ecs wait services-stable --cluster "$ECS_CLUSTER" --services "taskboard-$svc"
done

echo "== 4. SPA"
# ハッシュ付きのファイルは中身が変わらないので長くキャッシュする。古いものは消さない
# （デプロイの途中で古い index.html を持っている人がいても壊れない。古いものはライフサイクルで消す）
aws s3 cp web/dist/assets "s3://$WEB_BUCKET/assets" --recursive \
  --cache-control 'public, max-age=31536000, immutable'
aws s3 cp web/dist/index.html "s3://$WEB_BUCKET/index.html" \
  --cache-control 'no-cache'
aws cloudfront create-invalidation --distribution-id "$CF_DISTRIBUTION_ID" \
  --paths /index.html --query Invalidation.Id --output text
