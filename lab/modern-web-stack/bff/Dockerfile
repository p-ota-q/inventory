# syntax=docker/dockerfile:1
# BFF（Hono）。依存ごと 1 つの JS ファイルにまとめ、シェルの無い distroless の Node で動かす。
# ビルドの文脈は、このフォルダではなく TypeScript のワークスペースの直下（compose.yaml の context: .）。
# まとめた JS は CPU に依らないので、ビルドは手元の CPU のまま行う（arm64 向けでも QEMU が要らない）。

FROM --platform=$BUILDPLATFORM node:26-alpine AS build
WORKDIR /app
RUN npm install -g pnpm@12.30.1
# 依存の定義だけ先に写す（ソースを変えても、依存の取り直しが起きない）
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY bff/package.json bff/
COPY web/package.json web/
COPY packages/shared/package.json packages/shared/
COPY tools/codegen/package.json tools/codegen/
RUN --mount=type=cache,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir /pnpm/store --filter "@taskboard/bff..."
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY bff bff
RUN pnpm --filter @taskboard/bff build

FROM gcr.io/distroless/nodejs26-debian13:nonroot
WORKDIR /app
COPY --from=build /app/bff/dist/server.mjs ./server.mjs
ENV NODE_ENV=production
USER nonroot
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --retries=3 \
  CMD ["/nodejs/bin/node", "-e", "fetch('http://127.0.0.1:3000/readyz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["server.mjs"]
