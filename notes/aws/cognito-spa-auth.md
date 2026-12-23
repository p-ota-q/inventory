# Cognito ＋ SPA のトークンの扱いと構成の選び方

> - **結論**: できればトークンをブラウザに置かず、CloudFront で SPA と API を同じオリジンにまとめて BFF に持たせる。
> - **読むとき**: Cognito ＋ S3 配信の SPA で、構成（SPA で完結・BFF・ALB）を選ぶとき。
> - **判断ガイド**: [認証・ログイン](../../guides/auth.md)

## 概要

Amazon Cognito のユーザープールで利用者を認証し、SPA を S3（CloudFront 経由）で配信する構成で、トークンをどこに持たせるかの整理。
よくある構成の選択肢と、それぞれのメリット・デメリット、どの場合にどれを選ぶかをまとめる。

結論:

- **できればトークンをブラウザに置かない**。
  CloudFront で SPA と API を同じオリジンにまとめ、BFF（API サーバーか Lambda）がトークンかセッションを持つ。
  ブラウザには HttpOnly クッキーだけを渡す
- **Cognito の SPA 向けライブラリ（Amplify）は、何も設定しないとトークンを localStorage に保存する**。
  リフレッシュトークンの既定の有効期間も 30 日と長い。
  SPA だけで完結させるなら、この 2 つを必ず見直す
- XSS が起きれば、どの構成でもその場で API を呼ばれる。
  トークンの置き場所で防げるのは持ち出しまでで、XSS そのものの対策（CSP・出力時のエスケープ）が先

関連:

- 詳細: [BFF と ALB の Cognito 認証（設定・流れ・注意点）](bff-and-alb-auth.md)
- 前提知識: [OAuth 2.0 と OpenID Connect の基礎](../web-security/oauth-oidc-basics.md)、[オリジン・サイト・クッキー・CORS・CSRF](../web-security/origin-cookie-cors-csrf.md)
- 一般論: [SPA のトークンの置き場所](../web-security/spa-token-storage.md)、[SPA の認証構成パターン](../web-security/spa-auth-architecture.md)、[XSS](../web-security/xss.md)
- クラウド全般: [クラウド開発のアンチパターン](../cloud-antipatterns/README.md)（秘密の置き場所・権限・公開の設定）

## 前提知識

### Cognito の構成要素

- **ユーザープール**: 利用者の台帳と認証の機能。
  OIDC の認可サーバー（IdP）として動く
- **アプリクライアント**: ユーザープールを使うアプリごとの設定。
  シークレット無し（公開クライアント、SPA 向け）とシークレット付き（機密クライアント、サーバー向け）がある。
  許可するフロー、コールバック URL、トークンの有効期間もここで決める
- **マネージドログイン**: Cognito が用意するログイン画面（旧ホスト型 UI）。
  ブランドに合わせてデザインを調整できる。
  サインアップ・MFA・パスワードの再設定も含む
- **ドメイン**: マネージドログインと OAuth のエンドポイント（`/oauth2/authorize`・`/oauth2/token` など）を公開するドメイン。
  独自ドメインも使える
- **リソースサーバーとカスタムスコープ**: API ごとのスコープ（例: `orders/read`）を定義する。
  アクセストークンに入る
- **Lambda トリガー**: サインアップ前やトークン発行前などに独自の処理を差し込む
- **脅威保護**: 漏えいしたパスワードの検知や、不審なログインに応じた追加認証
- **ID プール**: 利用者に AWS の一時的な資格情報を渡す仕組み。
  ブラウザに AWS の資格情報を持たせることになるので、S3 や DynamoDB をブラウザから直接触る必要がある場合だけ使う

### Cognito のトークン

| トークン | 用途 | 既定の有効期間 | 設定できる範囲 |
|---|---|---|---|
| ID トークン | ログインした人の情報。クライアントが使う | 60 分 | 5 分〜1 日 |
| アクセストークン | API を呼ぶ。スコープが入る | 60 分 | 5 分〜1 日 |
| リフレッシュトークン | トークンの取り直し | **30 日** | 60 分〜10 年 |

### 押さえておく性質

- Amplify の保存先は既定で **localStorage**: 何もしないと、いちばん持ち出されやすい場所に置かれる
- Amplify の `CookieStorage` は **HttpOnly ではない**（JS が書き込むクッキー）: 名前に反して、XSS への耐性は localStorage と変わらない。
  SSR のフレームワークでサーバーとトークンを共有するための機能
- **アクセストークンには `aud` が無く、`client_id` と `token_use` が入る**: API は `token_use` が `access` であること、`client_id`、発行元、期限、スコープを確かめる。
  ID トークンで API を呼ばない
- **ログアウト時の失効（`RevokeToken`、グローバルサインアウト）はリフレッシュトークンに効く**: API Gateway の JWT オーソライザーのように署名と期限だけを見る検証では、失効させたアクセストークンも期限までは通る。
  **アクセストークンの有効期間を短くする**ことが重要
- **リフレッシュトークンのローテーション**: 2025-04 に追加された。
  Essentials プランの機能で、Plus でも使える（[Essentials の機能](https://docs.aws.amazon.com/cognito/latest/developerguide/feature-plans-features-essentials.html)）。
  ブラウザにリフレッシュトークンを持たせるなら有効にする
- **マネージドログインのセッション**: マネージドログインは自分のドメインにセッションクッキーを持ち、その間は再ログインなしで戻ってこられる。
  アプリクライアントごとに 0 分〜90 日で決められ、既定は 60 分（[ユーザーのセッションの管理](https://docs.aws.amazon.com/cognito/latest/developerguide/managing-user-sessions.html) の `SSOSession.MaxValidityMinutes`）。
  0 にすると毎回ログインを求める
- **AWS WAF**: ユーザープールにも関連付けられる。
  ログインやトークン取得の口に、IP 制限や回数制限を掛けられる

### CloudFront の用語

どの構成でも CloudFront を使うので、設定に出てくる用語をまとめておく。

- **ディストリビューション**: CloudFront の設定の単位。
  独自ドメインと証明書を付ける
- **オリジン**: CloudFront の後ろにある配信元（S3、ALB、API Gateway、Lambda 関数 URL など）
- **ビヘイビア**: パス（`/*`、`/api/*` など）ごとに、どのオリジンへ送り、どうキャッシュするかを決めるルール
- **OAC（オリジンアクセスコントロール）**: S3 などを CloudFront からだけ読めるようにする仕組み
- **キャッシュポリシー**: キャッシュするか、何をキャッシュのキーにするか。
  API には `CachingDisabled` を使う
- **オリジンリクエストポリシー**: クッキー・ヘッダー・クエリのうち、何をオリジンへ転送するか
- **レスポンスヘッダーポリシー**: 応答にヘッダー（CSP など）を付ける
- **CloudFront Functions**: リクエストや応答を軽く書き換える小さな関数（パスの書き換えなど）
- **VPC オリジン**: プライベートサブネットにある ALB などを、インターネットに公開せずにオリジンにする仕組み（2024 年に追加）

## 構成の選択肢

- **A. SPA で完結**
  - 構成: S3 ＋ CloudFront。
    SPA が Amplify などで Cognito に直接ログインする
  - トークン・セッションの場所: ブラウザ（localStorage・sessionStorage・メモリ）
  - 詳細: このページの下
- **B. Lambda の BFF**
  - 構成: CloudFront で `/api/*` と `/auth/*` を Lambda の BFF に送る
  - トークン・セッションの場所: DynamoDB（サーバー側）
  - 詳細: [BFF と ALB](bff-and-alb-auth.md#b-cloudfront--lambda-の-bff)
- **B'. API サーバーが BFF を兼ねる**
  - 構成: CloudFront で `/api/*` を ALB → API サーバー（ECS など）に送り、API サーバーがログインとセッションも担う
  - トークン・セッションの場所: API サーバーの DB（サーバー側）
  - 詳細: [BFF と ALB](bff-and-alb-auth.md#b-api-サーバーが-bff-を兼ねる)
- **C. ALB の Cognito 認証**
  - 構成: ALB がログインとトークンの保持を担い、後ろのサーバーにヘッダーで渡す
  - トークン・セッションの場所: ALB が発行する暗号化クッキー
  - 詳細: [BFF と ALB](bff-and-alb-auth.md#c-alb-の-cognito-認証)

### メリットとデメリット

- **A. SPA で完結**
  - メリット: サーバーが要らず、いちばん単純。
    Amplify の部品でログイン画面も作りやすい
  - デメリット: トークンがブラウザにあり、XSS で持ち出される。
    公開クライアントなので、リフレッシュトークンを盗まれるとそれだけで使われる。
    ブラウザを閉じても保持するには localStorage が必要になる
- **B. Lambda の BFF**
  - メリット: トークンがブラウザに出ない。
    S3 での配信をそのまま使える。
    リクエスト課金で、利用が少なければ安い。
    失効やセッションの期限を細かく制御できる
  - デメリット: ログイン・コールバック・更新・ログアウト・中継を自分で作る。
    OIDC の実装を間違えると穴になる。
    Lambda の応答サイズ（6 MB）などの制約がある
- **B'. API サーバーが BFF を兼ねる**
  - メリット: 部品が増えない。
    セッションを既存の DB に置ける。
    認証の入口が API サーバー 1 か所にまとまる
  - デメリット: API サーバーにクッキーとセッションの処理を足す（API 専用のフレームワーク設定だと、クッキーや CSRF 対策が外れていることがある）。
    後ろに別のサービスがあると、そこへの認証の渡し方を決める必要がある
- **C. ALB の Cognito 認証**
  - メリット: 認証のコードがほぼ要らない。
    トークンをブラウザに返す口が無い。
    後ろのサーバーが ECS でも Lambda でも同じヘッダーを受け取れる
  - デメリット: ALB の固定費がかかる。
    ログイン画面はマネージドログインになる。
    ALB が持つリフレッシュトークンをアプリから失効できない。
    SPA を S3 から配信していると、ALB を通らない画面のためにログイン開始用のパスなどを用意する手間がある

## 選び方

- **すでに API サーバーがあり、CloudFront で `/api/*` をそこへ振り分けている**
  - おすすめ: **B'**
  - 理由: 同じオリジンがすでにできている。
    部品を増やさずにトークンをブラウザから消せる
- **一般公開で、ポイント・決済・個人情報など、盗まれたときの被害が大きい操作がある**
  - おすすめ: **B' か B**
  - 理由: トークンを持ち出させない。
    重要な操作では MFA で本人確認をし直す（ステップアップ認証）も組み合わせる
- **API がサーバーレス（API Gateway ＋ Lambda）中心で、S3 での配信を続けたい**
  - おすすめ: **B**
  - 理由: 常時かかる費用を抑えつつ、トークンをサーバー側に置ける
- **社内向けで、VPC の中に ALB を置き、コンテナで画面も配信できる**
  - おすすめ: **C**
  - 理由: 設定だけで済み、OIDC の実装ミスが起きない
- **認証のコードを書ける人がいない、作り込みたくない**
  - おすすめ: **C**
  - 理由: 同上
- **サーバーを置けない、試作、扱うデータのリスクが低い**
  - おすすめ: **A**（下の対策をすべて入れる）
  - 理由: 構成が単純。
    代わりに被害を小さくする設定を必ず入れる
- **モバイルアプリや外部の提携先も同じ API を使う**
  - おすすめ: Web は **B' か B**、それ以外はトークン
  - 理由: クッキーはブラウザ向けの仕組み。
    モバイルは認可コード ＋ PKCE でトークンを使い、API の入口を分ける（[SPA の認証構成パターン](../web-security/spa-auth-architecture.md#api-を同じオリジンに置くか分けるか)）

## A. SPA で完結させる場合の対策

```mermaid
flowchart LR
  CF["CloudFront + S3"] -.->|"HTML / JS"| B
  B["ブラウザ<br/>SPA + Amplify<br/>トークンを保持"] <-->|"認可コード + PKCE"| C["Cognito"]
  B -->|"Authorization: Bearer<br/>アクセストークン"| GW["API<br/>JWT を検証"]
```

- **アプリクライアント**: シークレット無しにし、認可コード ＋ PKCE だけを許可する。
  インプリシットフローは無効にする
- **保存先**: Amplify の保存先を sessionStorage かメモリに変える

  ```ts
  import { Amplify } from 'aws-amplify';
  import { cognitoUserPoolsTokenProvider } from 'aws-amplify/auth/cognito';
  import { sessionStorage } from 'aws-amplify/utils';

  Amplify.configure(config);
  // 既定の localStorage ではなく sessionStorage に保存する
  cognitoUserPoolsTokenProvider.setKeyValueStorage(sessionStorage);
  ```

  メモリに置く場合は、`setItem`・`getItem`・`removeItem`・`clear` を `Map` で実装したものを渡す
- **有効期間**: アクセストークンは 5〜15 分、リフレッシュトークンは業務に合わせて数時間〜1 日程度にし、ローテーションを有効にする。
  ローテーションで受け取った新しいリフレッシュトークンも、期限は最初のものと同じで延びない（[リフレッシュトークン](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-the-refresh-token.html)）
- **ローテーションと更新の API**: ローテーションを有効にしたアプリクライアントでは、`InitiateAuth` の `REFRESH_TOKEN_AUTH` で更新できない。
  トークンエンドポイントか `GetTokensFromRefreshToken` を使う（Amplify の更新処理は `GetTokensFromRefreshToken` を呼んでいる）
- **ログアウト**: リフレッシュトークンを失効させる（Amplify の `signOut` のグローバルサインアウト）
- **CSP**: CloudFront のレスポンスヘッダーポリシーで付ける。
  `connect-src` には Cognito のドメインと API のドメインを入れる
- **API 側**: アクセストークンを受け取り、`token_use`・`client_id`・発行元・期限・スコープを検証する。
  API Gateway なら HTTP API の JWT オーソライザーで検証できる
- **AWS WAF**: ユーザープールと API に関連付け、ログインの口に回数制限、社内向けなら IP 制限を掛ける。
  ユーザープールの WAF が見るのは、マネージドログインと OAuth のエンドポイント、AWS の資格情報なしで呼ぶ API（`InitiateAuth` など）。
  どの機能プランでも使える（[ユーザープールに WAF を関連付ける](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-waf.html)）

## ログイン状態の保持

リロードやブラウザの再起動の後もログインしたままにしたい場合の整理。
一般論は [SPA のトークンの置き場所](../web-security/spa-token-storage.md#ログイン状態をどこまで保持するか) を参照。

- **リロードで消えなければよい**
  - 方法: A で Amplify の保存先を sessionStorage にする
  - 注意: sessionStorage はリロードでは消えない。
    新しいタブでは消える
- **タブやブラウザを閉じても保持し、持ち出しも防ぎたい**
  - 方法: B・B'・C のクッキーで保持する
  - 注意: B・B' はクッキーの `Max-Age` とサーバー側のセッションの期限、C は ALB の `SessionTimeout`（既定 7 日）で長さを決める
- **サーバーを置かずに、ブラウザを閉じても保持したい**
  - 方法: A で localStorage に置く
  - 注意: リフレッシュトークンを短くし、ローテーション・IP 制限・CSP を必ず入れる
- **トークンをメモリだけに置き、リロードのたびに取り直したい**
  - 方法: 起動時に Cognito の認可画面へリダイレクトし、マネージドログインのセッションで戻ってくる
  - 注意: リロードのたびに画面遷移が 1 往復入る。
    マネージドログインのセッションが切れると再ログインになる。
    iframe で画面を出さずに取り直す方法は、サードパーティクッキーのブロックで動かないことがある

- E2E のテストでは、メモリに置いたトークンは `storageState` に入らない。
  テストの組み方は [トークンをメモリに置く SPA の E2E](../testing/design/memory-token-e2e.md)

「ログインしたままでいられる期間」は、盗まれたときに使われ続ける期間でもある。
業務で必要な長さ（多くは 1 営業日）を先に決めてから、有効期間を設定する。

## どの構成でも確認すること

- **CSP** を SPA の応答に付ける（CloudFront のレスポンスヘッダーポリシー）
- **AWS WAF** を CloudFront とユーザープールに付ける
- **API にはアクセストークンを使う**。
  ID トークンで API を呼ばない
- **外部サービスの API キーなどはブラウザに出さない**。
  Secrets Manager に置き、サーバーから呼ぶ
- CloudFront で SPA と API を同じオリジンにする場合の注意点（エラーページの設定・キャッシュ・ALB への直接アクセスなど）は [BFF と ALB](bff-and-alb-auth.md#cloudfront-で同じオリジンにするときの注意点) を参照

## 確認が必要な点

2026-12 に公式ドキュメントで確かめ、本文に反映した。

- リフレッシュトークンのローテーション: 使える機能プランは本文の「押さえておく性質」。
  古いトークンを残す猶予は 0〜60 秒（`RetryGracePeriodSeconds`）
- マネージドログインのセッションの長さ: 本文の「押さえておく性質」
- ユーザープールの AWS WAF の対象: 本文の「A. SPA で完結させる場合の対策」

## 参考

- [Amazon Cognito: ユーザープールのトークンを使う](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-tokens-with-identity-providers.html)
- [Application Load Balancer でユーザーを認証する](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/listener-authenticate-users.html)
- [Amazon Cognito: Essentials プランの機能](https://docs.aws.amazon.com/cognito/latest/developerguide/feature-plans-features-essentials.html)
- [Amazon Cognito: ユーザーのセッションの管理](https://docs.aws.amazon.com/cognito/latest/developerguide/managing-user-sessions.html)
