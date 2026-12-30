# 認証・ログイン

SPA や Web アプリのログインの構成・トークンの置き場所・パスキーを、状況から選ぶための判断ガイドです。

## まとめ

- **迷ったら BFF**: トークンはサーバー側に持たせ、ブラウザーには HttpOnly のクッキーだけを渡す
- **オリジンはそろえる**: 画面と API を同じオリジンに置くと、クッキーも CSRF 対策も単純になる
- **ブラウザーに置くしかないとき**: メモリか sessionStorage にし、localStorage は避ける
- **自分のアカウント**: 使えるところはパスキーにする

## 構成を選ぶ

| 状況・条件 | 案 | 文書 |
|---|---|---|
| 用語やフローが分からない | 認可コード ＋ PKCE を知る | [OAuth と OIDC の基礎](../notes/web-security/oauth-oidc-basics.md) |
| 業務や個人データを扱う SPA | BFF | [SPA の認証構成](../notes/web-security/spa-auth-architecture.md) |
| 画面と API のドメインを決める | 同じオリジンに置く | [オリジンとクッキー](../notes/web-security/origin-cookie-cors-csrf.md) |
| サーバーを置けない | メモリか sessionStorage | [トークンの置き場所](../notes/web-security/spa-token-storage.md) |
| クッキーの属性に迷う | HttpOnly・Secure・SameSite | [HttpOnly クッキー](../notes/web-security/httponly-cookie.md) |
| XSS が心配 | 危ない書き方を避け、CSP を入れる | [XSS](../notes/web-security/xss.md) |

## AWS と Azure で作る

| 状況・条件 | 案 | 文書 |
|---|---|---|
| Cognito ＋ S3 配信の SPA | CloudFront でまとめて BFF | [Cognito を使う SPA](../notes/aws/cognito-spa-auth.md) |
| AWS で API サーバーがある | API サーバーに BFF を兼ねさせる | [BFF と ALB](../notes/aws/bff-and-alb-auth.md) |
| AWS でサーバーレス | Lambda の BFF | [BFF と ALB](../notes/aws/bff-and-alb-auth.md) |
| AWS で認証のコードを持ちたくない | ALB の認証 | [BFF と ALB](../notes/aws/bff-and-alb-auth.md) |
| App Service の Easy Auth を使う | nginx で中継し、JS に渡さない | [Easy Auth と nginx](../notes/azure/easy-auth-token-relay.md) |
| 複数チームに認証を配る | 共通のイメージと APIM の設定 | [共通ライブラリへの組み込み](../notes/azure/internal-spa-platform-auth.md) |
| BFF の実装を見たい | Hono の BFF の見本 | [見本の認証の設計](../lab/modern-web-stack/docs/design/auth.md) |
| 標準の要件を確かめたい | RFC 10017 を見る | [認証の標準](../lab/modern-web-stack/docs/facts/auth-standards.md) |

Easy Auth の検証プロジェクトの比較は、SessionStorage や毎回の取得も候補に入れています。
あとから調べた [Easy Auth と nginx](../notes/azure/easy-auth-token-relay.md) は、毎回の取得と localStorage を避ける案としているので、食い違うときはこちらを優先してください。

## ログイン方式とテスト

| 状況・条件 | 案 | 文書 |
|---|---|---|
| パスキーを短く知りたい | 使えるところから切り替える | [パスキーの入口](../notes/passkeys/README.md) |
| 数字の PIN が不安 | 6 桁以上にする | [PIN と方式の選び方](../notes/passkeys/design/pin-and-choices.md) |
| ログインをテストしたい | 認可は偽の IdP で大量に | [認証のテスト設計](../notes/testing/design/auth-test-design.md) |
| トークンがメモリだけの SPA | 使い捨てのユーザーで試す | [メモリのトークンの E2E](../notes/testing/design/memory-token-e2e.md) |

## 詳細ページ

この分野の文書の一覧です。
どんなときに読むかは、各文書の冒頭にあります。

### AppService_AcceccToken

- [Easy Auth + Vue3 アクセストークン検証](../lab/AppService_AcceccToken/README.md)
- [AppService Easy Auth デモアプリ](../lab/AppService_AcceccToken/app/README.md)
- [アクセストークン取り扱い方法の比較検討](../lab/AppService_AcceccToken/docs/implementation-comparison.md)
- [セキュリティガイド](../lab/AppService_AcceccToken/docs/security-guide.md)
- [@appservice-auth/axios](../lab/AppService_AcceccToken/lib/auth-axios/README.md)

### aws

- [Cognito ＋ SPA で BFF・ALB を使う](../notes/aws/bff-and-alb-auth.md)
- [Cognito ＋ SPA のトークンの扱いと構成の選び方](../notes/aws/cognito-spa-auth.md)

### azure

- [Easy Auth と nginx でトークンを中継する](../notes/azure/easy-auth-token-relay.md)
- [社内共通 UI ライブラリへの認証の組み込み](../notes/azure/internal-spa-platform-auth.md)

### passkeys

- [パスキーとパスワード（ログイン方式の違い）](../notes/passkeys/README.md)
- [考察: 数字の PIN は弱いのか・どの方式を選ぶか](../notes/passkeys/design/pin-and-choices.md)
- [事実: ログイン方式の仕組み](../notes/passkeys/facts/mechanisms.md)
- [事実: 最近の出来事（2025〜2026 年）](../notes/passkeys/facts/recent-events.md)

### prompt

- [AppService_アクセストークン](../notes/prompt/AppService_アクセストークン.md)

### web-security

- [HttpOnly クッキー](../notes/web-security/httponly-cookie.md)
- [OAuth 2.0 と OpenID Connect の基礎](../notes/web-security/oauth-oidc-basics.md)
- [オリジン・サイト・クッキー・CORS・CSRF](../notes/web-security/origin-cookie-cors-csrf.md)
- [SPA の認証構成パターン](../notes/web-security/spa-auth-architecture.md)
- [SPA のトークンの置き場所](../notes/web-security/spa-token-storage.md)
- [XSS（クロスサイトスクリプティング）](../notes/web-security/xss.md)
