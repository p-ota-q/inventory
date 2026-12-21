package auth

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"encoding/base64"
	"encoding/json"
	"math/big"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

const testIssuer = "http://idp.test/realms/taskboard"

// newTestIdP は、公開鍵（JWKS）を配る偽の IdP と、署名に使う秘密鍵を作る。
func newTestIdP(t *testing.T) (*rsa.PrivateKey, string) {
	t.Helper()
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	b64 := base64.RawURLEncoding.EncodeToString
	jwks := map[string]any{"keys": []map[string]string{{
		"kty": "RSA", "kid": "k1", "alg": "RS256", "use": "sig",
		"n": b64(key.N.Bytes()), "e": b64(big.NewInt(int64(key.E)).Bytes()),
	}}}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_ = json.NewEncoder(w).Encode(jwks)
	}))
	t.Cleanup(srv.Close)
	return key, srv.URL
}

func sign(t *testing.T, key *rsa.PrivateKey, claims jwt.MapClaims) string {
	t.Helper()
	tok := jwt.NewWithClaims(jwt.SigningMethodRS256, claims)
	tok.Header["kid"] = "k1"
	s, err := tok.SignedString(key)
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func validClaims() jwt.MapClaims {
	now := time.Now()
	return jwt.MapClaims{
		"iss": testIssuer, "aud": []string{"taskboard-api", "account"}, "sub": "user-1",
		"azp": "taskboard-bff", "typ": "Bearer", "scope": "openid profile taskboard",
		"iat": now.Unix(), "exp": now.Add(5 * time.Minute).Unix(),
		"name": "Alice", "email": "alice@example.com", "roles": []string{"taskboard-admin"},
	}
}

func TestVerify(t *testing.T) {
	key, jwksURL := newTestIdP(t)
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	v, err := NewVerifier(ctx, Config{
		Issuer: testIssuer, JWKSURL: jwksURL, Audience: "taskboard-api",
		ClientIDs: []string{"taskboard-bff"}, RequiredScope: "taskboard", RolesClaim: "roles",
	})
	if err != nil {
		t.Fatal(err)
	}

	p, err := v.Verify(ctx, sign(t, key, validClaims()))
	if err != nil {
		t.Fatalf("正しいトークンが通らない: %v", err)
	}
	if p.Subject != "user-1" || p.Name != "Alice" || len(p.Roles) != 1 {
		t.Errorf("主体の取り出しが違う: %+v", p)
	}

	other, _ := rsa.GenerateKey(rand.Reader, 2048)
	cases := []struct {
		name   string
		key    *rsa.PrivateKey
		mutate func(jwt.MapClaims)
	}{
		{"期限切れ", key, func(c jwt.MapClaims) { c["exp"] = time.Now().Add(-time.Hour).Unix() }},
		{"発行者が違う", key, func(c jwt.MapClaims) { c["iss"] = "http://evil.test" }},
		{"aud が違う", key, func(c jwt.MapClaims) { c["aud"] = "other-api" }},
		{"ID トークン", key, func(c jwt.MapClaims) { c["typ"] = "ID" }},
		{"クライアントが違う", key, func(c jwt.MapClaims) { c["azp"] = "other-client" }},
		{"スコープが無い", key, func(c jwt.MapClaims) { c["scope"] = "openid" }},
		{"別の鍵で署名", other, func(jwt.MapClaims) {}},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			claims := validClaims()
			c.mutate(claims)
			if _, err := v.Verify(ctx, sign(t, c.key, claims)); err == nil {
				t.Error("通ってしまう")
			}
		})
	}

	t.Run("alg=none", func(t *testing.T) {
		tok := jwt.NewWithClaims(jwt.SigningMethodNone, validClaims())
		s, _ := tok.SignedString(jwt.UnsafeAllowNoneSignatureType)
		if _, err := v.Verify(ctx, s); err == nil {
			t.Error("通ってしまう")
		}
	})
}

func TestStringsAt(t *testing.T) {
	c := jwt.MapClaims{"realm_access": map[string]any{"roles": []any{"a", "b"}}, "cognito:groups": []any{"g"}}
	if got := stringsAt(c, "realm_access.roles"); len(got) != 2 {
		t.Errorf("got %v", got)
	}
	if got := stringsAt(c, "cognito:groups"); len(got) != 1 {
		t.Errorf("got %v", got)
	}
}

func TestNewVerifierRequiresAudienceOrClientID(t *testing.T) {
	_, err := NewVerifier(context.Background(), Config{Issuer: testIssuer, JWKSURL: "http://127.0.0.1:1/certs"})
	if err == nil {
		t.Fatal("aud も client も確かめない設定を受け付けた")
	}
}
