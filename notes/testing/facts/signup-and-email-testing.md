# 会員登録・初期設定・メールのテスト（事実）

> - **結論**: Cognito の既定のメールは 1 日 50 通まで、SES のシミュレーター宛ては上限に数えない。
> - **読むとき**: メールが絡むテストの道具と、Cognito・SES の制限を確かめるとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

> **事実（出典つき、推測を入れない）**。
> 会員登録・初期設定・パスワードの変更やリセットなど、**メールが絡む流れ**をテストするための公式の勧め・道具・クラウドの仕様。
> どう組み合わせるかの考察は [会員登録・初期設定・メールのテスト設計](../design/signup-onboarding-email-tests.md) と [Cognito のメールのリンクを E2E で読む](../design/cognito-email-link-e2e.md)。
> 調べた日: 2026-12-10（3 節の送信の評価と、4 節の管理用 API とトリガーは 2026-12-16。
> Mailpit の設定・ほかのローカルの SMTP・SES の受信のアクション・Cognito のメッセージのトリガーの詳細・パスワードなしは 2026-12-20。
> カスタム送信者の鍵の権限・OTP に要る設定・VPC エンドポイント・SMTP の道具の版は 2026-12-23）

## まとめ

- **公式の勧め**
  - Cypress: 画面からのログインを毎回繰り返すのはアンチパターン。
    **プログラムでログインし、アプリの状態をテストが作る**
  - Playwright: **サーバーの状態を変えるテスト**（設定を変える・パスワードを変えるなど）は、**別のアカウント**を使う
- **送ったメールの確かめ方は、Cypress のドキュメントに 3 つある**
  1. ローカルのテスト用 SMTP サーバーで受ける
  2. API で読める**テスト用の受信箱**を使う
  3. 「送った・送る予定のメール」を返す**エンドポイントをサーバーに作る**
- **道具**

  | 種類 | 例 |
  |---|---|
  | アプリの中で捕まえる | Rails の `delivery_method = :test` |
  | ローカルの SMTP サーバー | **Mailpit**・smtp4dev・Inbucket（MailHog は保守が止まった） |
  | 疑似 AWS | LocalStack の `/_aws/ses` |
  | 受信箱のサービス | Mailosaur・MailSlurp・testmail.app |
  | 送信を横取りするサービス | Mailtrap Email Sandbox |
  | 自分のドメインで受ける | SES の受信 → S3 か SNS（東京リージョンも対応） |

- **Amazon SES**
  - **メールボックスシミュレーター**に送ったメールは、送信の上限やバウンス率に数えない（料金はかかる）
  - **サンドボックス**の間は、検証済みのアドレス・ドメインとシミュレーターにしか送れない（24 時間に 200 通、1 秒に 1 通）
  - **バウンス率が 5% 以上でアカウントが見直しになり、10% 以上で送信を止められることがある**
- **Amazon Cognito**
  - **既定のメール設定では、AWS アカウント全体で 1 日 50 通まで**
  - 確認コードは `AdminConfirmSignUp` で省ける。
    pre sign-up トリガーで自動で確認済みにもできる
  - **確認後（post confirmation）のトリガーは、`AdminConfirmSignUp` でも動く。
    `AdminCreateUser` で作ったユーザーでは動かない**
  - カスタムメッセージのトリガーには、**コードの値ではなくプレースホルダー**が渡る。
    返せるのは件名と本文だけで、宛先を返す項目は無い
  - カスタム送信者のトリガーには、**KMS で暗号化されたコード**が渡る。
    プールの**すべてのメール**がこの関数に回り、関数が自分で届ける
  - 確認のメールは、コード（`CONFIRM_WITH_CODE`）かリンク（`CONFIRM_WITH_LINK`）を選べる
  - メールの OTP でサインインするプールでは、**パスワードなしで登録できる**（Essentials 以上）
- **Entra External ID**: メールとパスワードで登録するときも、**メールの使い捨てコード（OTP）**でアドレスを確かめる。
  パスワードのリセット（SSPR）もメールの OTP か SMS で確かめる
- **CAPTCHA**: reCAPTCHA v2 と Cloudflare Turnstile には、**必ず通る・必ず落ちるテスト用のキー**がある。
  reCAPTCHA v3 はテスト環境に別のキーを作る
- **アドレス**: `example.com` などは説明用に予約されている（RFC 2606）。
  `user+tag@` の形は RFC 5233 のサブアドレス。
  使えるかどうかは受け取る側のメールサーバーによる

関連: [認証・認可のある E2E（事実）](e2e-authentication.md)、[テスト環境の選択肢](test-environments.md)

---

## 1. 公式の勧め

### Cypress のベストプラクティス

- **アンチパターン**: ページオブジェクトを共有する、**画面を使ってログインする**、近道をしない
- **ベストプラクティス**: テストを独立させる、**プログラムでログインする**、**アプリの状態をテストが制御する**
- **自分で管理していないサービス**: `cy.visit()`・`cy.origin()` は、**自分が管理しているドメインや環境**に使う。
  例として Cognito・Auth0・Okta・Microsoft など、ユーザー名とパスワードで入る認証サービスを挙げている
- **ソーシャルログイン**: テストを勧めない。
  遅い、画面が変わる、ボットと判定されて CAPTCHA や 2 段階認証を出される、などが理由

**送ったメールの確かめ方**（「Verifying sent emails」の節）

- 会員登録やパスワードを忘れたときの流れでは、サーバーがメールの送信を予約するのが普通
- アプリがローカルで動き、**SMTP サーバーへ直接送っている**なら、テスト用の SMTP サーバーで受ける
- **外部のメール配信サービスを使っている**、または SMTP を差し替えられないなら、**API で読めるテスト用の受信箱**を使う。
  受け取った HTML のメールをブラウザで開いて、動きや見た目も確かめられる
- ほかには、**「どのメールを予約した・送ったか」を返すエンドポイント**をサーバーに作り、`cy.request()` で問い合わせる。
  画面を使わずに確かめられる

- 出典: [Cypress: Best Practices](https://docs.cypress.io/app/core-concepts/best-practices)

### Playwright の認証のドキュメント

- アカウントを 1 つ共有してよいのは、テストが**サーバーの状態を変えない**とき
- 共有してはいけない例: あるテストが設定の画面の表示を確かめ、別のテストが同時にその設定を変える
- **サーバーの状態を変えるテストには「並列のワーカーごとに 1 アカウント」を勧めている**
- 出典: [Playwright: Authentication](https://playwright.dev/docs/auth)

---

## 2. メールを受け取って確かめる道具

### アプリの中で捕まえる

Rails の Action Mailer

- `ActionMailer::Base.delivery_method = :test`: メールを実際には送らず、`ActionMailer::Base.deliveries` の配列に入れる。
  `config/environments/test.rb` の既定の設定
- `assert_emails`: ブロックの中で送られたメールの数を確かめる
- `assert_enqueued_email_with`: `deliver_later` で、どのメーラーがどの引数で予約されたかを確かめる
- **メールのプレビュー**: `test/mailers/previews/` にプレビューのクラスを置くと、`/rails/mailers/...` の URL で描画したメールを見られる。
  テンプレートを変えるとプレビューも変わる

- `deliveries` の配列が自動で空になるのは `ActionMailer::TestCase` と `ActionDispatch::IntegrationTest` の中だけ。
  それ以外では自分で `clear` する
- 出典: [Rails Guides: Testing Mailers](https://guides.rubyonrails.org/testing.html#testing-mailers)、[Rails Guides: Previewing Emails](https://guides.rubyonrails.org/action_mailer_basics.html#previewing-emails)

### ローカルの SMTP サーバー（Mailpit）

- **役割**: SMTP サーバーとして受け、Web の画面で見せ、**API で読める**。
  単体のバイナリか Docker イメージで動く
- **最新のメールを取る**: `http://localhost:8025/view/latest.txt`（`.html` も）。
  `?query=<検索>` で条件に合う最新のメールを返す。
  **無ければ 404**
- **検索の条件**: `to:`・`from:`・`subject:` など
- **REST API**: メッセージの一覧・検索・削除、ヘッダーや添付ファイルの取得
- **Chaos（v1.20.0〜）**: SMTP のやり取りの段階ごとに、エラーを返す確率を設定できる。
  送信の失敗をアプリがどう扱うかを試せる
- **ほか**: リンクの確認、メールソフトごとの HTML・CSS の対応の確認、SpamAssassin・Rspamd による迷惑メールの度合いの確認

### Mailpit の設定と API

- **待ち受け**: SMTP は `1025`、Web の画面と API は `8025`。
  既定では SMTP に暗号化も認証も無い
- **設定の渡し方**: 起動のフラグか、`MP_` で始まる環境変数
- **画面と API の Basic 認証**: `MP_UI_AUTH_FILE`（または `MP_UI_AUTH`）。
  画面と API は同じ HTTP サーバーなので、**認証を付けると API も守られる**
- **Host ヘッダーの許可リスト**: `MP_ALLOWED_HOSTS`（v1.31.1〜）。
  DNS リバインディングを防ぐ。
  ループバック以外で待ち受けて、これと Basic 認証のどちらも無いと、起動時に警告を出す。
  信頼できないネットワークから届くなら、どちらか（または両方）を付けるよう勧めている
- **SMTP の認証**: `MP_SMTP_AUTH_FILE`（または `MP_SMTP_AUTH`）。
  既定では TLS（STARTTLS か SSL/TLS）の上でだけ受け付ける。
  テスト用に、平文で認証する `MP_SMTP_AUTH_ALLOW_INSECURE`、何でも通す `MP_SMTP_AUTH_ACCEPT_ANY` がある
- **受け取る宛先を絞る**: `MP_SMTP_ALLOWED_RECIPIENTS` に正規表現を書く（例: `@example.com$`）。
  合わない宛先は断る（`MP_SMTP_IGNORE_REJECTED_RECIPIENTS` で、断らずに捨てる）
- **保存**: 既定では最新の 500 通だけを残す（`MP_MAX_MESSAGES`）。
  `MP_MAX_AGE`（例: `1d`）で古いものを消せる。
  DB は既定で一時ファイルで、終わると消える（`MP_DATABASE` で残せる）
- **REST API**（OpenAPI 3.1 の定義を `/api/v1/openapi.json` で出す）
  - `GET /api/v1/search?query=…`: 検索
  - `GET /api/v1/message/{id}`: 1 通の要約（本文のテキストと HTML を含む）
  - `GET /api/v1/message/{id}/raw`: 生のメール
  - `GET /api/v1/message/{id}/link-check`: 本文のリンクを確かめる
  - `DELETE /api/v1/search?query=…`: 条件に合うメールを消す
  - `POST /api/v1/send`: HTTP でメールを入れる（専用の認証を別に付けられる、v1.26.0〜）
  - `GET /view/{id}.txt`・`.html`: `{id}` を `latest` にすると最新の 1 通
- **Webhook**: `MP_WEBHOOK_URL` に、受け取ったメールの要約を JSON で POST する。
  既定で 1 秒に 1 回までで、超えた分は捨てられ、失敗しても再送しない
- **リンクの確認**: 1 通につき 100 個までのリンクに HEAD を送る。
  既定では**内部のネットワーク（プライベートの IP）へのリクエストを止める**（SSRF を防ぐため）。
  `MP_ALLOW_INTERNAL_HTTP_REQUESTS=true` で外せる
- **SMTP の中継（release）**: 受けたメールを別の SMTP サーバーへ送り直せる。
  送ってよい宛先の許可リストを付けられる
- **版**: 最新は v1.35.1（2026-12-13）。
  v1.34.1 と v1.35.1 に、セキュリティの修正が入っている（CHANGELOG の Security の節）
- 出典
  - [Mailpit: Runtime options](https://mailpit.axllent.org/docs/configuration/runtime-options/)
  - [Mailpit: Web UI & API server](https://mailpit.axllent.org/docs/configuration/http/)
  - [Mailpit: SMTP server](https://mailpit.axllent.org/docs/configuration/smtp/)
  - [Mailpit: API (v1)](https://mailpit.axllent.org/docs/api-v1/)
  - [Mailpit: Webhook](https://mailpit.axllent.org/docs/integration/webhook/)
  - [Mailpit: Link check](https://mailpit.axllent.org/docs/usage/link-check/)
  - [Mailpit のリリース](https://github.com/axllent/mailpit/releases)
  - 文書のサイトはこの日に開けなかったので、同じ内容の[サイトのソース](https://github.com/axllent/mailpit-website)で確かめた

### ほかのローカルの SMTP

Mailpit の代わりになる、メールを受けて HTTP で読める道具。

| 道具 | 読む API | 最新の版 |
|---|---|---|
| smtp4dev | REST（OpenAPI） | v3.16.0（2026-11） |
| Inbucket | REST | v3.2.0（2026-10） |
| MailCatcher | REST 風の URL | v0.11.0（2026-09） |
| GreenMail | Java の API | 2.1.18 |

- **smtp4dev**: .NET 製。
  Web の画面・IMAP・POP3 もある（BSD-3-Clause）
- **Inbucket**: Go 製。
  SMTP は `2500`、Web は `9000`。
  README は「設計の上で、わざと安全にしていない」（認証が無い）と書いている（MIT）
- **MailCatcher**: Ruby 製。
  SMTP は `1025`、Web は `1080`。
  `/messages/:id.plain` などで本文を読める（MIT）
- **GreenMail**: Java のテストに埋め込むか、コンテナで動かす。
  SMTP・IMAP・POP3（Apache-2.0）
- 出典: [smtp4dev](https://github.com/rnwood/smtp4dev)、[Inbucket](https://github.com/inbucket/inbucket)、[MailCatcher](https://github.com/sj26/mailcatcher)、[GreenMail](https://github.com/greenmail-mail-test/greenmail)（各リポジトリの README とリリース）

- **MailHog**: Mailpit の README は、MailHog を「保守されておらず、数年間、活発な開発もセキュリティの更新もない」としている。
  MailHog の最後のリリースは v1.0.1（2020-08-11）
- 出典: [Mailpit](https://mailpit.axllent.org/)、[Mailpit: Integration testing](https://mailpit.axllent.org/docs/integration/)、[Mailpit: Search filters](https://mailpit.axllent.org/docs/usage/search-filters/)、[Mailpit: Chaos](https://mailpit.axllent.org/docs/integration/chaos/)、[Mailpit の README](https://github.com/axllent/mailpit)、[MailHog のリリース](https://github.com/mailhog/MailHog/releases)

### 疑似 AWS（LocalStack の SES）

- `/_aws/ses` のエンドポイントに GET すると、LocalStack が覚えている送信済みのメールを返す
- LocalStack の SES は**メールの受信はできない**
- LocalStack は 2026-03 から、使うのに認証トークンが要る（[テスト環境の選択肢](test-environments.md)）
- 出典: [LocalStack: Simple Email Service (SES)](https://docs.localstack.cloud/aws/services/ses/)

### 受信箱のサービス（API で読める）

- **Mailosaur**
  - アドレスの作り方: 受信箱ごとに `SERVER_ID.mailosaur.net` のドメインがあり、**`何でも@SERVER_ID.mailosaur.net`** に届く（前もって作らなくてよい）
  - Playwright との使い方: `messages.get(SERVER_ID, { sentTo })` で探す
- **MailSlurp**
  - アドレスの作り方: API で受信箱を作る（`createInboxWithOptions({ expiresIn })` で期限つき）
  - Playwright との使い方: `waitForLatestEmail` などで届くのを待つ
- **testmail.app**
  - アドレスの作り方: `{namespace}.{tag}@inbox.testmail.app`。
    tag は自由に決めてよい
  - Playwright との使い方: API で読む

- 出典: [Mailosaur: Playwright email testing](https://mailosaur.com/docs/automation/playwright/email-testing)、[MailSlurp: Playwright](https://www.mailslurp.com/docs/playwright/)、[testmail.app: Docs](https://testmail.app/docs/)

### 送信を横取りするサービス

Mailtrap Email Sandbox

- テスト用の SMTP サーバーとして受け、**本物の宛先には届けない**。
  ドメインの設定や検証は要らない
- 開発・QA・ステージング向け
- 出典: [Mailtrap: Email Sandbox](https://docs.mailtrap.io/email-sandbox/overview)

### 自分のドメインで受ける（Amazon SES の受信）

- SES でドメイン宛のメールを受け、**「S3 バケットに配信」アクション**で S3 に置ける。
  置かれるのは**加工しない生のメール**（多くは MIME 形式）
- 受信の SMTP のエンドポイントは、東京（`inbound-smtp.ap-northeast-1.amazonaws.com`）を含む 22 のリージョンにある（2026-12-10 時点の一覧）
- 受信の SMTP は IMAP のサーバーではない（メールソフトで読む用途ではない）
- 受信ルールは、宛先のドメインかアドレスで絞る。
  何も書かないと、検証済みのすべてのドメインに当てはまる
- 受けたメールへのアクションは、S3 のほかにもある

| アクション | 本文が渡るか | 大きさの上限 |
|---|---|---|
| S3 に置く | 置く（生のメール） | 40 MB |
| SNS に送る | 通知に全文が入る | 150 KB |
| Lambda を呼ぶ | 入らない | — |

- SNS のアクション以外の SNS の通知には、メールの中身は入らない。
  上限を超えたメールはバウンスになる
- 出典: [SES API: S3Action](https://docs.aws.amazon.com/ses/latest/APIReference/API_S3Action.html)、[SES API: SNSAction](https://docs.aws.amazon.com/ses/latest/APIReference/API_SNSAction.html)、[SES API: LambdaAction](https://docs.aws.amazon.com/ses/latest/APIReference/API_LambdaAction.html)、[SES API: ReceiptRule](https://docs.aws.amazon.com/ses/latest/APIReference/API_ReceiptRule.html)
- 出典: [SES: Deliver to S3 bucket action](https://docs.aws.amazon.com/ses/latest/dg/receiving-email-action-s3.html)、[SES endpoints and quotas](https://docs.aws.amazon.com/general/latest/gr/ses.html)、[Regions and Amazon SES](https://docs.aws.amazon.com/ses/latest/dg/regions.html)

### MIME を読む（Node.js）

- 生のメールは `mailparser` の `simpleParser` で、件名・宛先・本文（テキスト・HTML）に分けられる
- 出典: [nodemailer/mailparser](https://github.com/nodemailer/mailparser)

---

## 3. Amazon SES の制限とシミュレーター

### サンドボックス

- SES を初めて使うリージョンでは、アカウントがサンドボックスに入る
- サンドボックスの間の制限
  - **検証済みのアドレス・ドメインと、メールボックスシミュレーターにだけ送れる**
  - 24 時間に 200 通まで
  - 1 秒に 1 通まで
- 出典: [SES: Request production access](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html)

### メールボックスシミュレーター

| アドレス | 結果 |
|---|---|
| `success@simulator.amazonses.com` | 届いたことになる |
| `bounce@simulator.amazonses.com` | 「宛先がない」（SMTP 550 5.1.1）でバウンスする |
| `ooto@simulator.amazonses.com` | 不在の自動応答が返る |
| `complaint@simulator.amazonses.com` | 迷惑メールとして苦情が返る |
| `suppressionlist@simulator.amazonses.com` | 抑制リストに載っているときの動き |

- 送ったメールは**送信の上限（24 時間の通数）に数えない**。
  ただし**1 秒あたりの送信レートの上限は受ける**
- **バウンス率・苦情率・Virtual Deliverability Manager の指標に影響しない**
- **料金は普通のメールと同じ**
- サンドボックスの間でも使える
- `bounce+label1@simulator.amazonses.com` のようにラベルを付けて、どのメールのバウンスかを区別できる
- バウンスのアドレスは、SES の抑制リストには載らない
- 出典: [SES: Sending test emails with the simulator](https://docs.aws.amazon.com/ses/latest/dg/send-an-email-from-console.html)

### 送信の評価（バウンス率）

| 指標 | 見直し | 送信を止めることがある |
|---|---|---|
| バウンス率 | 5% 以上 | 10% 以上 |
| 苦情率 | 0.1% 以上 | 0.5% 以上 |

- バウンス率に数えるのは、**検証していないドメインへのハードバウンス**。
  決まった期間ではなく、ある程度の通数で計算する
- 勧めはバウンス率 2% 未満
- 評価と送信の停止は、アカウントの単位で書かれている
- 出典: [SES: Enforcement FAQ](https://docs.aws.amazon.com/ses/latest/dg/faqs-enforcement.html)、[Monitoring your sender reputation](https://docs.aws.amazon.com/ses/latest/dg/monitor-sender-reputation.html)

---

## 4. Amazon Cognito

### 会員登録と確認

```mermaid
sequenceDiagram
  participant U as 利用者（ブラウザ）
  participant C as Cognito
  participant M as メール
  U->>C: SignUp（メール・パスワード）
  C->>M: 確認コードを送る（24 時間有効）
  Note over U,C: 未確認の間はサインインできない
  M-->>U: コード
  U->>C: ConfirmSignUp（コード）
  C-->>U: 確認済み → サインインできる
```

- 出典: [Cognito: Signing up and confirming user accounts](https://docs.aws.amazon.com/cognito/latest/developerguide/signing-up-users-in-your-app.html)

### 確認コードを使わずに進める方法

- `AdminConfirmSignUp`: IAM の認証情報で、**コードなしで**確認済みにする
- `AdminCreateUser` ＋ `AdminSetUserPassword --permanent`: 管理者としてユーザーを作り、恒久のパスワードを設定する。
  `--message-action SUPPRESS` で招待メールを送らない（[認証・認可のある E2E](e2e-authentication.md)）
- **pre sign-up トリガー**: 応答で `autoConfirmUser`・`autoVerifyEmail`・`autoVerifyPhone` を `true` にすると、自動で確認済み・検証済みにできる。
  AWS のドキュメントに「登録済みのドメインのユーザーを自動で確認する」「全員を自動で確認する」例がある。
  `AdminCreateUser` から呼ばれたときは、この 3 つは無視される

- 出典: [AdminConfirmSignUp](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AdminConfirmSignUp.html)、[Pre sign-up Lambda trigger](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-pre-sign-up.html)

### 管理用 API とトリガー

確認後（post confirmation）のトリガーが動くかどうか。

| 作り方 | 確認後のトリガー |
|---|---|
| `SignUp` → `ConfirmSignUp` | 動く |
| `SignUp` → `AdminConfirmSignUp` | 動く |
| `AdminCreateUser`（＋ `AdminSetUserPassword`） | 動かない |

- 確認後のトリガーのページは、このトリガーを呼ぶ操作として `ConfirmSignUp`・`AdminConfirmSignUp`・`ConfirmForgotPassword` を挙げている
- 同じページ: このトリガーを呼ぶのは、利用者が自分でサインアップしたときだけで、管理者の資格情報で作ったアカウントでは呼ばない
- `AdminCreateUser` から呼ばれるのは、pre sign-up（`PreSignUp_AdminCreateUser`）やカスタムメッセージなど。
  `AdminSetUserPassword` は、トリガーの一覧に無い
- 出典: [Post confirmation Lambda trigger](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-post-confirmation.html)、[Lambda triggers](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools-working-with-lambda-triggers.html)

### 管理者が確認したときのメールアドレス

- 管理者か pre sign-up トリガーで確認したアカウントには、検証済みのメールアドレスや電話番号が無いことがある（開発者ガイド）
- `AdminUpdateUserAttributes` で `email_verified` を `true` にできる。
  このとき確認のメッセージは送られない
- メールアドレスを**エイリアス**にしたプールでは、検証済みでないとそのアドレスでサインインできない。
  **ユーザー名**にしたプールでは、サインインの前の検証は要らない（比較の表）
- 出典: [Signing up and confirming user accounts](https://docs.aws.amazon.com/cognito/latest/developerguide/signing-up-users-in-your-app.html)、[AdminUpdateUserAttributes](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AdminUpdateUserAttributes.html)、[User pool attributes](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-settings-attributes.html)

### メッセージのトリガー（コードが見えるか）

- **カスタムメッセージ**: 文面を変えられる。
  渡るのは**コードの値ではなくプレースホルダー**（`codeParameter`、多くは `{####}`）。
  Cognito が送る前に本物のコードに置き換える
- **カスタム送信者（カスタム E メール送信者）**: Cognito が**コードを KMS のカスタマー管理キーと AWS Encryption SDK で暗号化**して渡す。
  関数が復号して、**すべてのメールを自分で送る**。
  設定は CLI か SDK で行う（コンソールには無い）

- 出典: [Custom message Lambda trigger](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-message.html)、[Custom sender Lambda triggers](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-sender-triggers.html)

### カスタムメッセージとカスタム送信者

2 つとも Lambda のトリガーだが、役割が違う。

| | カスタムメッセージ | カスタム送信者 |
|---|---|---|
| 変えられるもの | 件名・本文 | 届け方すべて |
| 送るのは | Cognito | 自分の関数 |
| コード | プレースホルダー | KMS で暗号化した値 |
| 宛先を変える | できない | 関数が決める |

**カスタムメッセージ（`CustomMessage`）**

- API の説明: プールの**すべての SMS とメール**が関数に回り、関数は件名と本文を返す。
  それを**プールが利用者に届ける**
- 受け取る値: `codeParameter`（`{####}`）・`linkParameter`・`userAttributes`・`clientMetadata`。
  `usernameParameter` は `AdminCreateUser` のときだけ
- 返す値: `emailSubject`・`emailMessage`・`smsMessage` だけ。
  宛先や送り先のサーバーを返す項目は無い
- `triggerSource` は `CustomMessage_` に続けて次の 7 つ
  - `SignUp`・`ResendCode`・`ForgotPassword`・`AdminCreateUser`
  - `UpdateUserAttribute`・`VerifyUserAttribute`・`Authentication`

**カスタム送信者（`CustomEmailSender`）**

- API の説明: プールの**すべてのメールの通知**を関数に回し、関数が**自分の仕組みで届ける**
- 設定: ユーザープールの `LambdaConfig` に、`CustomEmailSender`（`LambdaArn` と `LambdaVersion`）と `KMSKeyID` を書く。
  `LambdaVersion` は `V1_0` にしなければならない
- `KMSKeyID` の鍵で、Cognito が**コードと一時パスワードを暗号化**して関数に渡す
- 受け取る値: `type`・`code`（暗号化された値か null）・`userAttributes`・`clientMetadata`
- `triggerSource` は `CustomEmailSender_` に続けて次の 8 つ
  - `SignUp`・`ResendCode`・`ForgotPassword`・`AdminCreateUser`
  - `UpdateUserAttribute`・`VerifyUserAttribute`
  - `Authentication`: メールの MFA とメールの OTP
  - `AccountTakeOverNotification`: 乗っ取りの通知
- SMS には別のトリガー（`CustomSMSSender`）がある。
  カスタムメッセージと一緒に付けたときの動き・番号の重複・SES の受信の料金は [会員登録の E2E に使う AWS の部品（事実）](aws-signup-e2e-services.md)

**`clientMetadata`**

- `SignUp`・`ConfirmSignUp` などの `ClientMetadata` は、その操作が呼ぶトリガーに `clientMetadata` として渡る
- Cognito は、この値を**保存も検証も暗号化もしない**。
  秘密を入れないよう API の説明に書かれている

- 出典
  - [Cognito API: LambdaConfigType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_LambdaConfigType.html)
  - [CustomEmailLambdaVersionConfigType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_CustomEmailLambdaVersionConfigType.html)
  - [SignUp](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_SignUp.html)
  - [Custom message Lambda trigger](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-message.html)
  - [Custom email sender Lambda trigger](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-email-sender.html)
- `triggerSource` と受け取る値は、開発者ガイドのページを指している型の定義（[DefinitelyTyped の aws-lambda](https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/aws-lambda/trigger/cognito-user-pool-trigger)）で確かめた

### 確認のメール（コードとリンク）

- `VerificationMessageTemplate` の `DefaultEmailOption` で、`CONFIRM_WITH_CODE` か `CONFIRM_WITH_LINK` を選ぶ
- コードなら本文に `{####}`、リンクなら `{##Click here##}` の形（「Click here」は好きな文字）を入れる
- 文面のテンプレート（`EmailMessage`・`EmailMessageByLink` など）を設定できるのは、`EmailSendingAccount` が `DEVELOPER`（自分の SES で送る）のときだけ
- 出典: [VerificationMessageTemplateType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_VerificationMessageTemplateType.html)、[EmailConfigurationType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_EmailConfigurationType.html)

### パスワードなしとメールの OTP

- 最初の要素（`AllowedFirstAuthFactors`）に選べるのは `PASSWORD`・`EMAIL_OTP`・`SMS_OTP`・`WEB_AUTHN`
- **メールの OTP**（サインインと MFA）を使うには、プールが **Essentials 以上**の機能プランであること
- **メールの OTP と MFA** のどちらにも、プールが**自分の SES** でメールを送る設定が要る（[Email settings](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-email.html)）
- **パスワードなしの登録**: メールか SMS の OTP でサインインできるプールなら、`SignUp` の `Password` を省ける
- **登録の後すぐサインイン**: `SignUp` の応答の `Session` を `ConfirmSignUp` に渡す。
  `ConfirmSignUp` の応答の `Session` を `InitiateAuth`（`USER_AUTH`）に渡すと、確認に使ったワンタイムのコードで、そのままサインインできる
- **パスワードのリセット**: `ForgotPassword` は、検証済みのメールか電話番号にコードを送る。
  送り先は `AccountRecoverySetting`（`verified_email`・`verified_phone_number`・`admin_only`）で決まる。
  どちらも検証済みでないとエラーになる
- パスキーの登録とサインインの条件は [認証・認可のある E2E](e2e-authentication.md#cognito-のパスキー)
- 出典: [SignInPolicyType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_SignInPolicyType.html)、[EmailMfaConfigType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_EmailMfaConfigType.html)、[SignUp](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_SignUp.html)、[ConfirmSignUp](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_ConfirmSignUp.html)、[SMS and email message MFA](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-settings-mfa-sms-email-message.html)、[ForgotPassword](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_ForgotPassword.html)

### この日に確かめられなかったこと

2026-12-20 は、AWS の文書のサイトをこの環境から開けなかった。
上の Cognito と SES の API の説明は、AWS の SDK（botocore）に入っている API リファレンスと同じ文で確かめた。
2026-12-23 に文書のサイトで確かめ直し、分かったことは下に移した。
次のことは、まだ確かめられていない。

- カスタム送信者を付けたとき、`CONFIRM_WITH_LINK` のリンクがどう扱われるか
- カスタム送信者を付けたプールでも、メールの OTP に自分の SES の設定が要るか
- VPC に置いた Lambda から、SES の API を VPC エンドポイントだけで呼べるか
- Mailtrap Email Sandbox の、メールを読む API

2026-12-23 に確かめたこと。

- **カスタム送信者の鍵の権限**: 関数の実行ロールに `kms:Decrypt`、プールを作る・変える人に `kms:CreateGrant` が要る。
  鍵のポリシーの例もあり、`kms:CreateGrant` は `kms:EncryptionContext:userpool-id` の条件でプールを絞っている（[Custom sender Lambda triggers](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-sender-triggers.html)）
- **VPC エンドポイント**: KMS（`kms`）と、SES の SMTP（`email-smtp`）にはある。
  SES の API のエンドポイントは一覧に見当たらない（[PrivateLink に対応するサービス](https://docs.aws.amazon.com/vpc/latest/privatelink/aws-services-privatelink-support.html)）
- SES の SMTP のエンドポイントは、使えないアベイラビリティーゾーンがある（[SES の VPC エンドポイント](https://docs.aws.amazon.com/ses/latest/dg/send-email-set-up-vpc-endpoints.html)）

2026-12-20 のレビューで、開発者ガイドの次の点は確かめた。

- メールの MFA には、Plus か Essentials の機能プランと、自分の SES で送る設定の両方が要る（[SMS and email message MFA](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-settings-mfa-sms-email-message.html)）
- VPC につないだ Lambda は、既定ではインターネットへ出られない。
  出るには、プライベートサブネットから NAT ゲートウェイへの経路が要る（[Lambda: Enable internet access for VPC-connected functions](https://docs.aws.amazon.com/lambda/latest/dg/configuration-vpc-internet.html)）
- カスタム送信者のページは、8 つの `triggerSource` を挙げ、KMS の鍵の ID と ARN を環境変数で渡す例を示す。
  鍵のポリシーと `CONFIRM_WITH_LINK` には触れていない（[Custom email sender Lambda trigger](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-email-sender.html)）

### メールの送り方と上限

- **既定（Cognito が送る）**: **AWS アカウントで 1 日 50 通まで**。
  本番の量には足りないとドキュメントにある
- **送信の上限にかかったとき**: `SignUp` が `LimitExceededException` を返すことがある。
  そのときもユーザーは作られ、未確認（UNCONFIRMED）になっている（[SignUp](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_SignUp.html)）
- **自分の SES を使う**: 上限は SES に従う。
  **SES のサンドボックスから出ないと、Cognito は利用者にメールを送れない**（サンドボックスでは検証済みのアドレスとシミュレーターだけ）

- 出典: [Cognito: Email settings](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-email.html)、[Quotas in Amazon Cognito](https://docs.aws.amazon.com/cognito/latest/developerguide/quotas.html)

### パスワードとメールアドレスの変更

- `ForgotPassword` → `ConfirmForgotPassword`: リセットのコードをメールか SMS で送り、コードと新しいパスワードで確定する。
  送り方はユーザープールの `AccountRecoverySetting` で決まる
- `AdminResetUserPassword`: `ForgotPassword` の管理者版。
  ユーザーを `RESET_REQUIRED` にし、リセットのコードを送る
- `AttributesRequireVerificationBeforeUpdate`: メールアドレス・電話番号を変えるとき、**新しい値を確認するまで元の値を有効のままにする**。
  確認のメッセージに応えると更新される（コンソールでは「Keep original attribute value active when an update is pending」）

- 出典: [ForgotPassword](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_ForgotPassword.html)、[AdminResetUserPassword](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AdminResetUserPassword.html)、[UpdateUserAttributes](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_UpdateUserAttributes.html)

### テストで作ったユーザーを探して消す

- `ListUsers` の `Filter` は、完全一致の `=` と**前方一致の `^=`** が使える（例: `email ^= "e2e-"`）
- 1 回で返すのは 60 件まで（`Limit` の最大）。
  続きは `PaginationToken` で読む
- `AdminDeleteUser` でユーザーを消す
- 出典: [ListUsers](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_ListUsers.html)、[AdminDeleteUser](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AdminDeleteUser.html)

---

## 5. Microsoft Entra External ID

- 利用者は、メールとパスワード、またはメールの OTP でローカルのアカウントを作れる
- **メールとパスワードで登録するときも、アドレスを OTP で確かめる**
- パスワードのリセット（SSPR）は、メールの OTP か SMS で本人を確かめる
- 出典: [Sign-in options for external tenants](https://learn.microsoft.com/en-us/entra/external-id/customers/concept-authentication-methods-customers)、[Enable self-service password reset](https://learn.microsoft.com/en-us/entra/external-id/customers/how-to-enable-password-reset-customers)

---

## 6. CAPTCHA のテスト用のキー

- **reCAPTCHA v2**: テスト用のサイトキーとシークレットキーがあり、**いつも CAPTCHA なしで検証が通る**。
  本番に使わないよう、ウィジェットに警告が出る
- **reCAPTCHA v3**: テスト環境用に**別のキーを作る**。
  実際の通信を見て判定するので、スコアは正確でないことがある
- **Cloudflare Turnstile**: ダミーのサイトキー（必ず通る・必ず落ちる・操作を求める、など）とダミーのシークレットキー（必ず通る・必ず落ちる・使用済み）がある。
  どのドメインでも、`localhost` でも使える

- 出典: [reCAPTCHA FAQ](https://developers.google.com/recaptcha/docs/faq)、[Cloudflare Turnstile: Testing](https://developers.cloudflare.com/turnstile/troubleshooting/testing/)

---

## 7. テスト用のメールアドレス

- **予約されたドメイン**: `example.com`・`example.net`・`example.org` は、テストや説明のために予約されている。
  トップレベルの `.test`・`.example`・`.invalid`・`.localhost` も同じ
- **サブアドレス**: `user+detail@example.com` の形。
  `+` の後ろで同じ受信箱の中を分ける。
  **使えるかどうかは受け取る側のメールサーバーによる**
- **ワイルドカードの受信箱**: Mailosaur・testmail.app は、決まったドメインの下の**どんなアドレスでも**受ける
- **SES のシミュレーター**: `success+label@simulator.amazonses.com` のようにラベルを付けられる。
  中身は読めない

- 出典: [RFC 2606](https://www.rfc-editor.org/rfc/rfc2606)、[RFC 5233](https://www.rfc-editor.org/rfc/rfc5233)

---

## 8. 初期設定で使える Playwright の機能

ここでの初期設定は、オンボーディングのこと。

- `storageState`: クッキーと localStorage を保存・復元する。
  「初回の案内を見た」などの印が localStorage にあるなら、その状態から始められる
- `browserContext.grantPermissions()`: 通知・位置情報などの許可を与える。
  **使える許可はブラウザや版によって違い、更新で動かなくなることがある**とドキュメントにある
- **並列のワーカーごとのアカウント**: 状態を変えるテスト（初期設定を済ませる、など）は、ほかのテストとアカウントを分ける

- 出典: [Playwright: Authentication](https://playwright.dev/docs/auth)、[Playwright: BrowserContext](https://playwright.dev/docs/api/class-browsercontext)
