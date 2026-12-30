package httpapi

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"taskboard/backend/internal/app"
	"taskboard/backend/internal/auth"
	"taskboard/backend/internal/domain"
)

type ctxKey int

const (
	keyPrincipal ctxKey = iota
	keyActor
	keyRequestID
)

func principalFrom(ctx context.Context) app.Principal {
	p, _ := ctx.Value(keyPrincipal).(app.Principal)
	return p
}

func actorFrom(ctx context.Context) domain.Actor {
	a, _ := ctx.Value(keyActor).(domain.Actor)
	return a
}

// RequestID は BFF から届いた X-Request-Id を引き継ぎ（無ければ作り）、ログに載せる。
func RequestID(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		id := r.Header.Get("X-Request-Id")
		if id == "" || len(id) > 64 {
			b := make([]byte, 8)
			_, _ = rand.Read(b)
			id = hex.EncodeToString(b)
		}
		w.Header().Set("X-Request-Id", id)
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), keyRequestID, id)))
	})
}

type statusRecorder struct {
	http.ResponseWriter
	status int
}

func (s *statusRecorder) WriteHeader(code int) {
	s.status = code
	s.ResponseWriter.WriteHeader(code)
}

// AccessLog は 1 リクエストを 1 行の JSON で残す。トークンや本文は書かない。
func AccessLog(log *slog.Logger) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			start := time.Now()
			rec := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
			next.ServeHTTP(rec, r)
			if r.URL.Path == "/healthz" || r.URL.Path == "/readyz" {
				return // ヘルスチェックは数が多いので残さない
			}
			log.LogAttrs(r.Context(), slog.LevelInfo, "request",
				slog.String("method", r.Method),
				slog.String("path", r.URL.Path),
				slog.Int("status", rec.status),
				slog.Duration("duration", time.Since(start)),
				slog.String("request_id", requestID(r.Context())),
				slog.String("traceparent", r.Header.Get("traceparent")),
			)
		})
	}
}

func requestID(ctx context.Context) string {
	id, _ := ctx.Value(keyRequestID).(string)
	return id
}

// Recover は panic を 500 にして、プロセスを落とさない。
func Recover(log *slog.Logger) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			defer func() {
				if v := recover(); v != nil {
					log.ErrorContext(r.Context(), "panic", "value", v, "request_id", requestID(r.Context()))
					writeProblem(w, http.StatusInternalServerError, "internal", "内部エラー")
				}
			}()
			next.ServeHTTP(w, r)
		})
	}
}

// Authenticate はアクセストークンを検証して、主体と業務のユーザー（Actor）を文脈に入れる。
func Authenticate(v *auth.Verifier, svc *app.Service, log *slog.Logger) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			raw, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
			if !ok || raw == "" {
				w.Header().Set("WWW-Authenticate", `Bearer`)
				writeProblem(w, http.StatusUnauthorized, "unauthenticated", "アクセストークンがありません")
				return
			}
			p, err := v.Verify(r.Context(), raw)
			if err != nil {
				log.InfoContext(r.Context(), "token rejected", "error", err, "request_id", requestID(r.Context()))
				w.Header().Set("WWW-Authenticate", `Bearer error="invalid_token"`)
				writeProblem(w, http.StatusUnauthorized, "invalid_token", "アクセストークンが正しくありません")
				return
			}
			actor, err := svc.ResolveActor(r.Context(), p)
			if err != nil {
				log.ErrorContext(r.Context(), "resolve actor", "error", err, "request_id", requestID(r.Context()))
				writeProblem(w, http.StatusInternalServerError, "internal", "内部エラー")
				return
			}
			ctx := context.WithValue(r.Context(), keyPrincipal, p)
			ctx = context.WithValue(ctx, keyActor, actor)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}
