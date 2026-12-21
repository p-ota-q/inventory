// Package auth はアクセストークン（JWT）を検証して、主体（app.Principal）を取り出す。
// バックエンドは BFF を信用せず、届いたトークンを毎回自分で検証する（ネットワークの位置で信用しない）。
package auth

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/MicahParks/keyfunc/v3"
	"github.com/golang-jwt/jwt/v5"

	"taskboard/backend/internal/app"
)

// Config は IdP ごとに変わるところ。Keycloak・Cognito・Entra ID で値を変えれば、コードは同じまま使える。
type Config struct {
	Issuer   string // iss と同じ値（ブラウザから見える URL）
	JWKSURL  string // 公開鍵の取り先（コンテナの中から見える URL）
	Audience string // aud に入っているべき値。空なら確かめない（Cognito のアクセストークンには aud が無い）
	// ClientIDs は azp / client_id に入っていてよい値。空なら確かめない。
	ClientIDs []string
	// RequiredScope は scope / scp に入っているべき値。空なら確かめない。
	RequiredScope string
	// RolesClaim はロールが入っているクレームの名前（例: roles・cognito:groups・realm_access.roles）。
	RolesClaim string
}

type Verifier struct {
	cfg    Config
	kf     keyfunc.Keyfunc
	parser *jwt.Parser
}

func NewVerifier(ctx context.Context, cfg Config) (*Verifier, error) {
	// aud も azp / client_id も確かめないと、同じ IdP がほかのアプリに出したトークンも通ってしまう。
	// 設定の漏れで黙って緩くならないよう、どちらも空なら起動しない
	if cfg.Audience == "" && len(cfg.ClientIDs) == 0 {
		return nil, errors.New("OIDC_AUDIENCE か OIDC_CLIENT_IDS の、少なくとも 1 つが要ります")
	}
	// 公開鍵は取ってきて覚えておき、知らない kid のトークンが来たら取り直す（鍵のローテーションに追いつく）
	kf, err := keyfunc.NewDefaultCtx(ctx, []string{cfg.JWKSURL})
	if err != nil {
		return nil, fmt.Errorf("JWKS の準備に失敗: %w", err)
	}
	opts := []jwt.ParserOption{
		jwt.WithIssuer(cfg.Issuer),
		jwt.WithValidMethods([]string{"RS256", "ES256", "PS256"}), // none や HS256 を受け付けない
		jwt.WithExpirationRequired(),
		jwt.WithIssuedAt(),
		jwt.WithLeeway(30 * time.Second),
	}
	if cfg.Audience != "" {
		opts = append(opts, jwt.WithAudience(cfg.Audience))
	}
	return &Verifier{cfg: cfg, kf: kf, parser: jwt.NewParser(opts...)}, nil
}

var ErrInvalidToken = errors.New("invalid token")

// Verify は Authorization ヘッダーの Bearer トークンを検証する。
func (v *Verifier) Verify(ctx context.Context, raw string) (app.Principal, error) {
	claims := jwt.MapClaims{}
	if _, err := v.parser.ParseWithClaims(raw, claims, v.kf.KeyfuncCtx(ctx)); err != nil {
		return app.Principal{}, fmt.Errorf("%w: %v", ErrInvalidToken, err)
	}
	// ID トークンをアクセストークンの代わりに使わせない
	if typ, _ := claims["typ"].(string); typ != "" && !strings.EqualFold(typ, "Bearer") {
		return app.Principal{}, fmt.Errorf("%w: typ=%s", ErrInvalidToken, typ)
	}
	if use, _ := claims["token_use"].(string); use != "" && use != "access" {
		return app.Principal{}, fmt.Errorf("%w: token_use=%s", ErrInvalidToken, use)
	}
	if len(v.cfg.ClientIDs) > 0 {
		client := str(claims, "azp")
		if client == "" {
			client = str(claims, "client_id")
		}
		if !slices.Contains(v.cfg.ClientIDs, client) {
			return app.Principal{}, fmt.Errorf("%w: client=%s", ErrInvalidToken, client)
		}
	}
	if v.cfg.RequiredScope != "" && !slices.Contains(scopes(claims), v.cfg.RequiredScope) {
		return app.Principal{}, fmt.Errorf("%w: scope %s が無い", ErrInvalidToken, v.cfg.RequiredScope)
	}
	sub := str(claims, "sub")
	if sub == "" {
		return app.Principal{}, fmt.Errorf("%w: sub が無い", ErrInvalidToken)
	}
	return app.Principal{
		Subject: sub,
		Name:    str(claims, "name"),
		Email:   str(claims, "email"),
		Roles:   stringsAt(claims, v.cfg.RolesClaim),
	}, nil
}

func str(c jwt.MapClaims, key string) string {
	s, _ := c[key].(string)
	return s
}

// scopes は scope（空白区切り。OAuth の標準）か scp（Entra ID）を読む。
func scopes(c jwt.MapClaims) []string {
	if s := str(c, "scope"); s != "" {
		return strings.Fields(s)
	}
	if s := str(c, "scp"); s != "" {
		return strings.Fields(s)
	}
	return nil
}

// stringsAt は「realm_access.roles」のような点区切りの場所にある文字列の配列を読む。
func stringsAt(c jwt.MapClaims, path string) []string {
	if path == "" {
		return nil
	}
	var cur any = map[string]any(c)
	for _, key := range strings.Split(path, ".") {
		m, ok := cur.(map[string]any)
		if !ok {
			return nil
		}
		cur = m[key]
	}
	list, _ := cur.([]any)
	out := make([]string, 0, len(list))
	for _, v := range list {
		if s, ok := v.(string); ok {
			out = append(out, s)
		}
	}
	return out
}
