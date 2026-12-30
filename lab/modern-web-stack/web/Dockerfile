# syntax=docker/dockerfile:1
# 画面（React の SPA）をビルドし、エッジ（Caddy）に載せる。
# クラウドでは、ビルドした web/dist を S3 / Storage に置き、CloudFront / Front Door が配る。
# ビルドの文脈は TypeScript のワークスペースの直下（compose.yaml の context: .）。

FROM node:26-alpine AS build
WORKDIR /app
RUN npm install -g pnpm@12.30.1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY bff/package.json bff/
COPY web/package.json web/
COPY packages/shared/package.json packages/shared/
COPY tools/codegen/package.json tools/codegen/
RUN --mount=type=cache,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir /pnpm/store --filter "@taskboard/web..."
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY web web
# ソースマップは配らない（エラー追跡のサービスに上げるなら、ここで上げてから消す）
RUN pnpm --filter @taskboard/web build && find web/dist -name '*.map' -delete

FROM caddy:2-alpine
COPY infra/edge/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/web/dist /srv
# root で動かさない。Caddy が書く場所だけ、そのユーザーのものにする
RUN mkdir -p /data /config && chown -R 65532:65532 /data /config
USER 65532:65532
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:8080/ || exit 1
