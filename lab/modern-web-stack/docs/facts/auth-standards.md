# ブラウザーのアプリの認証の標準

> - **結論**: RFC 10017 は BFF をいちばん安全な形とし、HttpOnly のクッキーと CSRF の対策を必須としている。
> - **読むとき**: ブラウザーのアプリの認証について、標準が何を求めているかを確かめるとき。
> - **判断ガイド**: [クラウドと設計](../../../../guides/cloud.md)

> **事実のまとめ**。
> BFF・トークンの持ち方・CSRF について標準が何を求めているかと、移行先の IdP のトークンの形。
> 調べた日: 2026-12-19

## まとめ

- 2026-08 に [RFC 10017](https://www.rfc-editor.org/rfc/rfc10017.html)
  「OAuth 2.0 for Browser-Based Applications」が BCP 212 として出た
- RFC 10017 は 3 つの形を、安全な順に BFF・トークンを仲介するバックエンド・ブラウザーだけの OAuth クライアントと並べている
- BFF は機密クライアント（confidential client）になり、トークンをブラウザーに渡さない
- BFF のクッキーは Secure と HttpOnly が必須（MUST）。
  SameSite=Strict・Path=/・Domain 無し・`__Host-Http-` の接頭辞が推奨（SHOULD）
- CSRF の対策は必須（MUST）。
  独自のリクエストヘッダーを必ず付けさせることが推奨（SHOULD）
- Cognito のアクセストークンには、ふつう `aud` が無く `client_id` がある。
  Entra ID のアクセストークンは `aud`・`azp`・`scp`・`roles` を持つ

## RFC 10017 の要点

### 位置づけ

- 種類は Best Current Practice（BCP 212）、2026 年 8 月
- [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html)（OAuth 2.0 のセキュリティの BCP）を、
  ブラウザーのアプリ向けに広げて、さらに絞ったもの（1 章）
- ブラウザーのアプリの今の最善は、認可コードのグラントと PKCE を使うこと（4 章）

### 3 つの形

6 章は「安全さの高い順に並べた」と書いている。

| 形 | トークンの置き場 |
| --- | --- |
| BFF | サーバー（BFF）だけ |
| トークンを仲介するバックエンド | 取得はサーバー、アクセストークンはブラウザー |
| ブラウザーだけの OAuth クライアント | ブラウザー |

- BFF なら、悪意のある JavaScript がアプリの中で動いても、多くの攻撃に耐えられる（6.1 節）
- トークンは BFF にしか無いので、ブラウザーから抜き取れるトークンが無い（6.1 節）

### BFF の作り方（6.1.2 節）

- BFF は認可サーバーと、機密クライアントとしてやり取りする
- アクセストークンとリフレッシュトークンを、クッキーのセッションに結び付けて BFF が持つ
- アクセストークンが切れていれば、BFF がリフレッシュトークンで取り直す
- セッションの寿命は、リフレッシュトークンの最大の寿命と同じにするのがよい
- リフレッシュトークンが使えなくなったと分かったら、セッションも終わらせるのがよい
- サーバー側のセッションは、スティッキーセッションや複製が要るので、小さな規模でだけ勧めている

### クッキー（6.1.3.2 節）

| 決まり | 強さ |
| --- | --- |
| Secure を付ける | MUST |
| HttpOnly を付ける | MUST |
| SameSite=Strict を付ける | SHOULD |
| Path を / にする | SHOULD |
| Domain を付けない | SHOULD NOT（付けない） |
| 名前を `__Host-Http-` で始める | SHOULD |

- `__Host-Http-` は、サブドメインとのクッキーの共有を防ぐ
- 典型的な BFF では、これよりゆるくする理由は無い、と書いている

### CSRF（6.1.3.3 節）

- BFF は CSRF の対策を必ず持つ（MUST）
- SameSite=Strict は、同じサイト（eTLD+1）にほかのアプリが無ければ十分。
  サブドメインを乗っ取られると、同じサイトからの攻撃になって防げない
- CORS を対策に使うなら、独自のリクエストヘッダーを必ず付けさせる（SHOULD）。
  付けると、別のオリジンからは必ずプリフライトになる
- ヘッダーを使うなら、来るリクエストのすべてに付いているか確かめる（MUST）
- 名前は自由で、`My-Static-Header: 1` のような固定の値の例を挙げている
- SPA と BFF を同じオリジンに置けば、正しいリクエストでプリフライトは起きない

## 移行先の IdP のアクセストークン

### Amazon Cognito

- [JWT の確かめ方](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-tokens-verifying-a-jwt.html)によると、
  アクセストークンは `client_id` を持ち、リソースに結び付けない限り `aud` を持たない
- [アクセストークンの説明](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-the-access-token.html)によると、
  `token_use` は `access`
- ログアウトは、独自の[ログアウトのエンドポイント](https://docs.aws.amazon.com/cognito/latest/developerguide/logout-endpoint.html)を使う

### Microsoft Entra ID・External ID

[アクセストークンのクレーム](https://learn.microsoft.com/en-us/entra/identity-platform/access-token-claims-reference)によると:

- v2.0 のトークンの `aud` は、API のクライアント ID
- `azp` は、トークンを使うクライアントのアプリケーション ID
- `scp` は委任されたスコープで、ユーザーのトークンにだけ入る
- `roles` は、ユーザーのトークンなら、そのアプリでユーザーに割り当てたロール

## 出典

- [RFC 10017: OAuth 2.0 for Browser-Based Applications](https://www.rfc-editor.org/rfc/rfc10017.html)
- [RFC 9700: Best Current Practice for OAuth 2.0 Security](https://www.rfc-editor.org/rfc/rfc9700.html)
- [Cognito: Verifying JSON web tokens](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-tokens-verifying-a-jwt.html)
- [Cognito: Understanding the access token](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-the-access-token.html)
- [Microsoft identity platform: Access token claims reference](https://learn.microsoft.com/en-us/entra/identity-platform/access-token-claims-reference)
