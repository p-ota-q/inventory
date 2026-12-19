# syntax=docker/dockerfile:1
# バックエンド（Go）。静的にリンクした 1 つのバイナリを、シェルも無い distroless に載せる。
# 同じイメージを、サーバー（既定）とマイグレーション（`migrate`）の両方に使う。
# ビルドは手元の CPU のまま行い、Go のクロスコンパイルで目的の CPU（amd64 / arm64）向けに作る（QEMU が要らない）。

FROM --platform=$BUILDPLATFORM golang:1.27-alpine AS build
ARG TARGETOS TARGETARCH
WORKDIR /src
COPY go.mod go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod go mod download
COPY . .
RUN --mount=type=cache,target=/go/pkg/mod \
    --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -trimpath -ldflags="-s -w" -o /out/api ./cmd/api

FROM gcr.io/distroless/static-debian13:nonroot
COPY --from=build /out/api /api
USER nonroot:nonroot
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --retries=3 CMD ["/api", "healthcheck"]
ENTRYPOINT ["/api"]
