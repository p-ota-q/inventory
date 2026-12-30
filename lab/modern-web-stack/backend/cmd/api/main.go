// api はタスクボードの業務 API。
//
//	api           サーバーを起動する（既定）
//	api migrate   マイグレーションを流して終わる（アプリとは別の、権限の強い DB ユーザーで動かす）
//	api healthcheck  自分の /readyz を叩いて、結果を終了コードで返す（シェルの無いイメージのヘルスチェック用）
//
// 設定はすべて環境変数から読む（12-Factor）。
package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"

	"taskboard/backend/internal/app"
	"taskboard/backend/internal/auth"
	"taskboard/backend/internal/httpapi"
	"taskboard/backend/internal/postgres"
)

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	var err error
	switch {
	case len(os.Args) > 1 && os.Args[1] == "migrate":
		err = migrate(ctx, log)
	case len(os.Args) > 1 && os.Args[1] == "healthcheck":
		err = healthcheck(ctx)
	default:
		err = serve(ctx, log)
	}
	if err != nil {
		log.Error("exit", "error", err)
		os.Exit(1)
	}
}

func env(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

func mustEnv(key string) (string, error) {
	if v := os.Getenv(key); v != "" {
		return v, nil
	}
	return "", fmt.Errorf("環境変数 %s がありません", key)
}

func serve(ctx context.Context, log *slog.Logger) error {
	dsn, err := mustEnv("DATABASE_URL")
	if err != nil {
		return err
	}
	issuer, err := mustEnv("OIDC_ISSUER")
	if err != nil {
		return err
	}
	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		return err
	}
	defer pool.Close()

	cfg := auth.Config{
		Issuer:        issuer,
		JWKSURL:       env("OIDC_JWKS_URL", strings.TrimSuffix(issuer, "/")+"/protocol/openid-connect/certs"),
		Audience:      os.Getenv("OIDC_AUDIENCE"),
		RequiredScope: os.Getenv("OIDC_REQUIRED_SCOPE"),
		RolesClaim:    env("OIDC_ROLES_CLAIM", "roles"),
	}
	if ids := os.Getenv("OIDC_CLIENT_IDS"); ids != "" {
		cfg.ClientIDs = strings.Split(ids, ",")
	}
	verifier, err := auth.NewVerifier(ctx, cfg)
	if err != nil {
		return err
	}

	svc := app.NewService(postgres.NewStore(pool), env("ADMIN_ROLE", "taskboard-admin"))
	srv := &http.Server{
		Addr:              ":" + env("PORT", "8080"),
		Handler:           httpapi.NewHandler(svc, verifier, pool.Ping, log),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	errc := make(chan error, 1)
	go func() {
		log.Info("listen", "addr", srv.Addr)
		errc <- srv.ListenAndServe()
	}()
	select {
	case err := <-errc:
		return err
	case <-ctx.Done():
	}
	// SIGTERM を受けたら、受け付け中のリクエストを終えてから止まる（ローリング更新で取りこぼさない）
	log.Info("shutting down")
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil && !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}

func migrate(ctx context.Context, log *slog.Logger) error {
	dsn, err := mustEnv("MIGRATION_DATABASE_URL")
	if err != nil {
		return err
	}
	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		return err
	}
	defer pool.Close()
	db := stdlib.OpenDBFromPool(pool)
	defer db.Close()

	goose.SetBaseFS(postgres.Migrations)
	if err := goose.SetDialect("postgres"); err != nil {
		return err
	}
	if err := goose.UpContext(ctx, db, "migrations"); err != nil {
		return err
	}
	log.Info("migrated")
	return nil
}

func healthcheck(ctx context.Context) error {
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "http://127.0.0.1:"+env("PORT", "8080")+"/readyz", nil)
	if err != nil {
		return err
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusNoContent {
		return fmt.Errorf("readyz: %d", res.StatusCode)
	}
	return nil
}
