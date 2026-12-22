# E2E の状態づくりと後片付け（事実）

> - **結論**: `DeleteUser` などは IAM を評価せず、`example.com` 宛てのメールは Null MX で届かない。
> - **読むとき**: E2E のユーザー・メール・DB の後片付けに関わる仕様を確かめるとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

> **事実（出典つき、推測を入れない）**。
> E2E のためにテストユーザー・確認メール・DB のデータを作り、消すときに関わる、クラウドとツールの仕様。
> どう組み合わせるかの考察は [E2E の状態づくりと後片付け](../design/test-state-and-cleanup.md)。
> 調べた日: 2026-12-18

ここに無い事実は、次のページにある（繰り返さない）。

- SES のシミュレーター・サンドボックス・バウンス率、Cognito の確認コード・トリガー・メールの上限・`ListUsers` の前方一致: [会員登録・初期設定・メールのテスト（事実）](signup-and-email-testing.md)
- Cognito の MAU・IAM でプールを絞る・ローカルの代わりの一覧・GitLab から AWS への OIDC・ランナーと秘密: [認証・認可のある E2E（事実）](e2e-authentication.md)
- Testcontainers・Compose・PR ごとのクラウド環境: [テスト環境の選択肢](test-environments.md)

## まとめ

- **予約済みのドメインに本当に送ると**
  - `example.com`・`.net`・`.org` は **Null MX**（`MX 0 .`）を出している（2026-12-18 に DNS で確認）。
    Null MX のドメインへの配送は「すぐに失敗する」（RFC 7505）
  - `.test` は DNS に無い（NXDOMAIN）。
    RFC 6761 は、DNS サーバーが `.test` の問い合わせに否定の応答をすぐ返すよう定めている
  - SES のバウンス率に数えるのは「**検証していないドメインへのハードバウンス**」。
    予約済みのドメインは自分では検証できない
  - **SES が Null MX や存在しないドメインへの送信をハードバウンスとして記録するかは、公式ドキュメントに書かれていなかった**
  - Cognito の既定のメールでは、ハードバウンスしたアドレスは AWS が管理する抑制リストに入り、自分では外せない
- **管理用 API を使わない操作**: `SignUp`・`ConfirmSignUp`・`InitiateAuth`・`DeleteUser` は IAM を評価しない。
  `DeleteUser` は、利用者が自分のアクセストークンで自分を消す
- **自動確認**: pre sign-up の `autoConfirmUser` で確認済みにでき、`SignUp` の応答の `UserConfirmed` で分かる。
  そのときに確認コードを送るか、確認後のトリガーが動くかは、書かれていなかった
- **タグで絞る**: Cognito の管理用の操作は、プールのタグ（`aws:ResourceTag`）を条件にできる。
  `CreateUserPool` は付けるタグ（`aws:RequestTag`）を条件にできる
- **Cognito の上限**: プールは Region に 1,000（引き上げ可）。
  プールを作る・消す操作は合わせて 1 秒に 15 回（引き上げ不可）
- **夜のジョブ**: EventBridge Scheduler は実行ロールで Lambda を呼ぶ（月 1,400 万回まで無料）。
  GitLab のスケジュールは、持ち主の権限で動く
- **使い捨ての環境**: GitLab の動的な環境は、ブランチを消すかマージすると自動で止まる
- **ローカルの代わり**: cognito-local は `USER_PASSWORD_AUTH` だけで、コードはコンソールに出る。
  LocalStack の Cognito は Base プランからで、SRP を使える
- **受信箱のサービス**: Mailosaur の受信箱を限った API キーは、受信箱を作る・消すことができない
- **DB**: Cypress は「**後片付けはテストの前に**」と勧める。
  Rails はテストをトランザクションで包んで戻す。
  アプリとテストが別の接続なら、トランザクションでは片付けにくい（DatabaseCleaner の README）

---

## 1. 予約済みのドメインに送ったとき

### 予約の決まり

| 名前 | 決まり | DNS の扱い（RFC 6761） |
|---|---|---|
| `example.com`・`.net`・`.org` | 説明用（RFC 2606） | 普通に引く（特別に扱わない） |
| `.test` | テスト用（RFC 2606） | DNS サーバーは否定の応答をすぐ返す |
| `.invalid` | 必ず無効な名前（RFC 2606） | NXDOMAIN をすぐ返す |

- RFC 6761 の `example` の節: アプリは「example の名前を特別に扱わず、ほかの名前と同じように使う」（SHOULD NOT recognize example names as special）
- RFC 6761 の `test` の節: キャッシュと権威の DNS サーバーは、既定で「すべての問い合わせに否定の応答をすぐ返す」
- IANA: example のドメインは説明のために置いていて、登録も移管もできない。
  メールについての記述は無い
- 出典: [RFC 2606](https://www.rfc-editor.org/rfc/rfc2606)、[RFC 6761](https://www.rfc-editor.org/rfc/rfc6761)（6.2・6.4・6.5 節）、[IANA: Example Domains](https://www.iana.org/help/example-domains)

### DNS の実際

2026-12-18 に、`nslookup` で公開の DNS リゾルバー（1.1.1.1）に問い合わせた結果。

| 名前 | MX | TXT |
|---|---|---|
| `example.com` | `0 .`（Null MX） | `v=spf1 -all` |
| `example.net` | `0 .`（Null MX） | `v=spf1 -all` |
| `example.org` | `0 .`（Null MX） | `v=spf1 -all` |
| `foo.test`・`example.test` | NXDOMAIN | — |

- `v=spf1 -all` は「このドメインから送るメールは無い」という SPF の宣言
- DNS の中身は持ち主（IANA）が変えうる。
  使う前にもう一度確かめる

### Null MX（RFC 7505）

- 形: 優先度 0 で、宛先が空のラベル（`.`）の MX が 1 つだけ。
  ほかの MX を並べてはいけない
- 意味: そのドメインへの配送の試みは「すぐに失敗する」。
  送る側は、最初の試みで届けられないと分かり、キューに積んで再送しなくて済む
- 中継する側が受け取りを断るときは、応答コード 556 と拡張コード 5.1.10（Permanent failure: Recipient address has null MX）を使う（SHOULD）
- MX が無いドメインでは、送る側は A・AAAA のアドレスに配送を試みる（RFC 5321 の動き）
- 出典: [RFC 7505](https://www.rfc-editor.org/rfc/rfc7505)

### SES の扱い

**バウンス率**

- 「バウンス率に数えるのは、**検証していないドメインへのハードバウンス**だけ」。
  ハードバウンスは「宛先が無い」などの恒久の失敗
- 「メールボックスがいっぱい」などの一時の失敗は数えない
- 5% 以上で見直し、10% 以上で送信を止めることがある（[既存の事実](signup-and-email-testing.md#送信の評価バウンス率)）
- 出典: [SES: Enforcement FAQ](https://docs.aws.amazon.com/ses/latest/dg/faqs-enforcement.html)

**シミュレーターを使う理由**

- 「架空のメールアドレスを作らずに、送信のアプリを試したいときに役立つ」とある
- `example.com` など予約済みのドメインへの言及は無い
- 出典: [Sending test emails with the simulator](https://docs.aws.amazon.com/ses/latest/dg/send-an-email-from-console.html)

**アカウントの抑制リスト**

- ハードバウンスしたアドレスだけが自動で入る。
  2019-11-25 より後に SES を使い始めたアカウントでは、既定で有効
- リストにあるアドレスへの送信は、SES が受け付けるが送らない
- その送信は、**バウンス率・苦情率に数えない**。
  **1 日の送信の上限には数える**
- 出典: [Using the account-level suppression list](https://docs.aws.amazon.com/ses/latest/dg/sending-email-suppression-list.html)

**自動の検証（Auto Validation）**

- 送る前に宛先を確かめ、選んだしきい値（SES に任せる・High・Medium）に合わない宛先には送らない
- 止めた送信は、`Permanent` の `EmailValidationSuppressed` のバウンスとして記録し、**バウンス率に数えない**
- 止めた送信も、1 日の送信の上限に数え、普通の送信の料金と検証の料金がかかる
- どんな宛先を止めるか（DNS や MX を見るか）は書かれていない
- 出典: [Auto Validation](https://docs.aws.amazon.com/ses/latest/dg/email-validation-auto.html)

**バウンスの種類**

- `Permanent` の細目は `General`・`NoEmail`・`Suppressed`・`OnAccountSuppressionList`・`EmailValidationSuppressed` など
- 「ドメインが無い」「MX が無い」に当たる細目は無い
- 出典: [Notification contents](https://docs.aws.amazon.com/ses/latest/dg/notification-contents.html)

### Cognito の既定のメール

- 既定の設定では、AWS が管理する SES の資源で送る
- **ハードバウンスしたアドレスは、アカウントの抑制リストか全体の抑制リストに入る**。
  既定の設定の間は、リストから外すことを自分で制御できない。
  「無期限に残ることがある」
- 自分の SES の設定にすると、自分のアカウントの抑制リストで管理できる。
  そのとき「バウンスは自分のアカウントの送信者の評価に影響する」
- 出典: [Cognito: Email settings](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-email.html)

### 確認できなかったこと

- SES が Null MX のドメイン（`example.com` など）や存在しないドメイン（`.test`）に送ったとき、ハードバウンスとして記録し、バウンス率に数えるか
- SES の自動の検証が、予約済みのドメインの宛先を止めるか
- Cognito の既定のメールで、バウンスした送信も 1 日 50 通に数えるか
- Cognito の既定のメールのバウンスが、自分のアカウントに何か影響するか（評価・停止）

---

## 2. 管理用 API を使わない操作

### IAM を評価しない操作

次の操作の API リファレンスには、どれも「IAM のポリシーを評価しない。IAM の資格情報で認可できず、IAM の権限も与えられない」とある。

| 操作 | 認可 |
|---|---|
| `SignUp` | アプリクライアントの ID |
| `ConfirmSignUp` | アプリクライアントの ID とコード |
| `InitiateAuth` | アプリクライアントの ID とパスワードなど |
| `DeleteUser` | 利用者のアクセストークン |

- 出典: [SignUp](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_SignUp.html)、[ConfirmSignUp](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_ConfirmSignUp.html)、[InitiateAuth](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_InitiateAuth.html)、[DeleteUser](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_DeleteUser.html)

### 自分を消す（DeleteUser）

- サインインしている利用者のプロフィールを消す。
  消したプロフィールではサインインできず、戻せない
- サインインした利用者のアクセストークンで認可する。
  トークンに `aws.cognito.signin.user.admin` のスコープが要る
- **Cognito の API でサインインしたトークンには、このスコープだけが入る**。
  トークンのエンドポイント（OAuth）のトークンには、アプリクライアントが許すスコープが入る
- 出典: [DeleteUser](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_DeleteUser.html)、[Access token](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-the-access-token.html)、[UserPoolClientType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_UserPoolClientType.html)

### パスワードのサインインのフロー

- `USER_PASSWORD_AUTH`: パスワードをそのまま要求に入れて送る。
  アプリクライアントの `ExplicitAuthFlows` に `ALLOW_USER_PASSWORD_AUTH` が要る
- `USER_SRP_AUTH`: SRP（Secure Remote Password）でパスワードを確かめる
- **Amplify JS は既定で `USER_SRP_AUTH`** を使い、これを勧めている。
  `USER_PASSWORD_AUTH` は、主に既存の利用者の移行（移行のトリガー）のためと書いている
- 出典: [InitiateAuth](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_InitiateAuth.html)、[UserPoolClientType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_UserPoolClientType.html)、[Amplify: Switching authentication flows](https://docs.amplify.aws/react/build-a-backend/auth/connect-your-frontend/switching-authentication-flows/)

### pre sign-up での自動確認

基本（`autoConfirmUser`・`autoVerifyEmail`、`AdminCreateUser` では無視される）は [既存の事実](signup-and-email-testing.md#確認コードを使わずに進める方法)にある。
ここでは足りない点だけを書く。

- `SignUp` の応答の `UserConfirmed` は「自動で確認されたか」を示す。
  pre sign-up のトリガーで自動で確認できる、とある
- AWS の例「登録済みのドメインの利用者を自動で確認する」: メールアドレスのドメインが決まったものなら確認し、それ以外は登録だけして確認しない
- **`autoConfirmUser` を `true` にしたとき、確認コードのメッセージを送るかどうかは、トリガーのページにも `SignUp` のページにも書かれていない**
- **自動で確認したときに、確認後（post confirmation）のトリガーが動くかも、明記されていない**。
  確認後のトリガーのページは、呼ぶ操作として `ConfirmSignUp`・`AdminConfirmSignUp`・`ConfirmForgotPassword` を挙げ、`SignUp` を挙げていない。
  一方で、このトリガーに `ClientMetadata` を渡せる操作には `SignUp` も挙げている
- 出典: [Pre sign-up Lambda trigger](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-pre-sign-up.html)、[SignUp](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_SignUp.html)、[Post confirmation Lambda trigger](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-post-confirmation.html)

---

## 3. IAM でプールをタグで絞る

サービス認可リファレンスの Cognito ユーザープールの表から。

| 操作 | リソース | 条件キー |
|---|---|---|
| `AdminConfirmSignUp` | `userpool` | `aws:ResourceTag` |
| `AdminCreateUser` | `userpool` | `aws:ResourceTag` |
| `AdminDeleteUser` | `userpool` | `aws:ResourceTag` |
| `ListUsers` | `userpool` | `aws:ResourceTag` |
| `DeleteUserPool` | `userpool` | `aws:ResourceTag` |
| `CreateUserPool` | なし | `aws:RequestTag`・`aws:TagKeys` |

- 管理用の操作は、プールの ARN だけでなく、**プールに付けたタグ**でも絞れる
- `CreateUserPool` は、**作るときに付けるタグ**を条件にできる
- 出典: [Actions, resources, and condition keys for Amazon Cognito User Pools](https://docs.aws.amazon.com/service-authorization/latest/reference/list_amazoncognitouserpools.html)

### CloudFormation のサービスロール

- サービスロールを指定すると、CloudFormation はスタックの操作にそのロールの資格情報を使う。
  指定する人には `iam:PassRole` が要る
- **そのスタックを操作できるほかの人も、`iam:PassRole` が無くてもそのロールを使える**。
  ロールに強い権限があると、意図せず権限を広げうる
- 出典: [CloudFormation service role](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-iam-servicerole.html)

---

## 4. Cognito の上限

| 項目 | 既定 | 引き上げ |
|---|---|---|
| ユーザープール（Region ごと） | 1,000 | 可（10,000 まで） |
| 作る・消す（`CreateUserPool`・`DeleteUserPool` など） | 1 秒に 15 回 | 不可 |
| 登録・確認（`SignUp`・`AdminConfirmSignUp` など） | 1 秒に 50 回 | 可 |
| 消す（`AdminDeleteUser`・`DeleteUser` など） | 1 秒に 25 回 | 不可 |
| 一覧（`ListUsers`） | 1 秒に 30 回 | 不可 |

- 回数の上限は、1 つのアカウントの 1 つの Region ごと
- **削除の保護**（`DeletionProtection`）: `ACTIVE` のプールは `DeleteUserPool` で消せない（`InvalidParameterException`）。
  先に `UpdateUserPool` で `INACTIVE` にする
- 出典: [Quotas in Amazon Cognito](https://docs.aws.amazon.com/cognito/latest/developerguide/quotas.html)、[CreateUserPool](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_CreateUserPool.html)

---

## 5. 夜のジョブ

### EventBridge Scheduler

- cron・rate の式で繰り返すか、1 回だけの予定を作り、Lambda などの対象を呼ぶ。
  対象には少なくとも 1 回届ける（at-least-once）
- cron は UTC か、指定したタイムゾーンで評価する
- **実行ロール**: Scheduler がほかのサービスを呼ぶために引き受ける IAM ロール。
  Lambda を呼ぶなら `lambda:InvokeFunction` を許す
- **料金**: 月 1,400 万回までの呼び出しは無料（GovCloud 以外の全 Region の合計）。
  料金のページの例では、超えた分が 100 万回あたり 1.00 ドル
- 出典: [What is EventBridge Scheduler](https://docs.aws.amazon.com/scheduler/latest/UserGuide/what-is-scheduler.html)、[Setting up](https://docs.aws.amazon.com/scheduler/latest/UserGuide/setting-up.html)、[Schedule types](https://docs.aws.amazon.com/scheduler/latest/UserGuide/schedule-types.html)、[EventBridge pricing](https://aws.amazon.com/eventbridge/pricing/)

### Lambda の実行ロール

- 関数に、AWS のサービスや資源を使う権限を与える IAM ロール。
  関数を呼ぶと Lambda が引き受ける
- 出典: [Lambda execution role](https://docs.aws.amazon.com/lambda/latest/dg/lambda-intro-execution-role.html)

### GitLab のパイプラインのスケジュール

- スケジュールを作った人が持ち主になり、**パイプラインは持ち主の権限で動く**
- 保護されたブランチを対象にするスケジュールは、そのブランチにマージする権限が要る
- 持ち主がプロジェクトから外れると、スケジュールは止まることがある。
  Maintainer 以上の人が持ち主を引き継げる
- 出典: [Scheduled pipelines](https://docs.gitlab.com/ci/pipelines/schedules/)

---

## 6. 使い捨ての環境（GitLab）

- **動的な環境**: パイプラインの中で作り、1 回のデプロイだけに使い、止めるか消す。
  名前は `review/$CI_COMMIT_REF_SLUG` のように CI/CD の変数から作る
- **止めるジョブ**: デプロイのジョブに `on_stop` で、`action: stop` のジョブを結び付ける
- **`auto_stop_in`**: 決めた時間（`1 day` など）が過ぎると、止めるジョブを自動で動かす。
  確かめる処理は 1 時間に 1 回なので、遅れることがある
- **ブランチを消すかマージすると、GitLab は結び付いた環境を自動で止める**。
  `on_stop` のジョブが無くても止まる
- 出典: [Environments](https://docs.gitlab.com/ci/environments/)

---

## 7. Cognito をローカルで代わりにする

一覧は [既存の事実](e2e-authentication.md#cognito-をローカルで代替する)にある。
ここでは、状態づくりと後片付けに関わる点を書く。

### cognito-local

| 項目 | 内容 |
|---|---|
| サインインのフロー | `USER_PASSWORD_AUTH` だけ（SRP は書かれていない） |
| 確認コード | メールを送らず、コンソールに出す |
| コードを固定 | 環境変数 `CODE` を決めると、いつもその値 |
| `AdminConfirmSignUp`・`AdminDeleteUser` | 対応 |
| `DeleteUser` | 対応（開発者の資格情報の確認はしない） |
| `ListUsers` | 対応。ただしページ分けと属性のフィルターは無い |
| トリガー | 一部。プールごとでなく全体で設定する |

- `PreSignUp` は `SignUp` からだけ。
  `PostConfirmation` は `ConfirmSignUp`・`ConfirmForgotPassword` から動く
- トークンの発行元は既定で `http://localhost:9229`（`TokenConfig.IssuerDomain` で変える）
- 最新の版は v5.3.0（2026-05-21）。
  README は自らを「十分に使える（Good Enough）オフラインのエミュレーター」と呼んでいる
- 出典: [cognito-local の README](https://github.com/jagregory/cognito-local)、[リリース](https://github.com/jagregory/cognito-local/releases)

### LocalStack の Cognito

| 項目 | 内容 |
|---|---|
| 使えるプラン | Base 以上（料金のページの表でも、Cognito のユーザープールは Base から） |
| サインインのフロー | `PASSWORD` と `PASSWORD_SRP`（SRP） |
| 確認コード | コンテナのログに出る。SMTP を設定すればメールでも送れる |
| トークンの発行元 | `http://localhost:4566/<プールの ID>` など |
| 管理用 API・`DeleteUser`・`ListUsers` | 実装済み |

- 既定では本物のメールを送らない
- 2026-03-23 からの商用の契約は Base・Ultimate・Enterprise。
  Hobby（無料）は商用に使えない
- 料金のページ（2026-12-18 に確認）: Base は 1 ライセンス月 39 ドル（年払い）・45 ドル（月払い）。
  CI での利用はどのプランにも含まれる
- 起動にトークンが要ること（2026-03〜）は [既存の事実](test-environments.md#aws)にある
- 出典: [LocalStack: Cognito](https://docs.localstack.cloud/aws/services/cognito/)、[LocalStack: Licensing](https://docs.localstack.cloud/aws/licensing/)、[LocalStack: Pricing](https://localstack.cloud/pricing)

---

## 8. 受信箱のサービスの API キー

Mailosaur の例（アドレスの形と Playwright での使い方は [既存の事実](signup-and-email-testing.md#受信箱のサービスapi-で読める)）。

### API キーの種類

| 種類 | 範囲 | できないこと |
|---|---|---|
| Standard | アカウント全体 | なし（受信箱を作る・消すこともできる） |
| Server-restricted | 1 つの受信箱 | 受信箱を作る・消す |

- 消したキーはすぐに無効になる。
  キーに期限は無く、ドキュメントは定期的に作り直すよう勧めている
- キーを作る・見る・消すのは、アカウントの管理者だけ
- 出典: [Mailosaur: API keys](https://mailosaur.com/docs/managing-your-account/api-keys)、[Mailosaur: API](https://mailosaur.com/docs/api)

### 料金と保存

2026-12-18 に料金のページで確認（税抜き）。

| プラン | 月額（年払い） | 受信の上限 | 保存 |
|---|---|---|---|
| Personal | 20 ドルから | 1 日 500 通 | 3 日 |
| Core | 50 ドル | 1 日 2,500 通 | 14 日 |
| Enterprise | 相談 | 相談 | 相談 |

- Personal は 1 つの受信箱。
  Core は 5 席・受信箱 5 つから
- 14 日の試用がある。
  ずっと無料のプランは書かれていない
- IP アドレスの許可リストは Enterprise だけ
- メッセージは保存の期間が過ぎると自動で消える。
  API で 1 通ずつ、または受信箱の全部を消せる（`DELETE /api/messages?server=...`）
- 出典: [Mailosaur: Pricing](https://mailosaur.com/pricing)、[Mailosaur: API](https://mailosaur.com/docs/api)

---

## 9. テストの独立と DB の片付け

### Cypress: 後片付けはテストの前に

- アンチパターン: `after`・`afterEach` のフックで状態を片付ける。
  ベストプラクティス: **テストの前に**片付ける
- 理由 1: 「**このコードが動く保証は無い**」。
  テストの途中で Cypress を再読み込みすると、DB に途中の状態が残り、`after` の片付けは呼ばれない
- 理由 2: テストの終わりの状態が残っていると、そこからアプリを触って調べられる
- `before`・`beforeEach` のコードは、途中で再読み込みしても、必ずテストの前に動く
- 出典: [Cypress: Best Practices（Using after Or afterEach Hooks）](https://docs.cypress.io/app/core-concepts/best-practices)

### Cypress: データの入れ方

- `cy.task()` で Node のコードを動かすか、`cy.request()` で HTTP を送る
- サーバーが「テストの環境のときだけ」ルートを公開する方法を挙げている
- 出典: [Cypress: Testing Your App（Seeding data）](https://docs.cypress.io/app/end-to-end-testing/testing-your-app)

### Playwright: テストを独立させる

- 「各テストは、ほかのテストから完全に独立し、自分のローカルストレージ・セッションストレージ・データ・クッキーなどで動くべき」
- DB を使うなら「データを自分で制御する」
- 出典: [Playwright: Best Practices](https://playwright.dev/docs/best-practices)

### Rails: トランザクションで戻す

- 既定で、各テストを DB のトランザクションで包み、終わったら戻す。
  テストどうしが独立し、変更はそのテストの中でだけ見える
- スレッドで並列のトランザクションを動かすコードは、テストのトランザクションの中に入れ子になるので、互いに止まりうる。
  `use_transactional_tests = false` で外すと、作ったデータは自分で片付ける
- トランザクションで戻るのは DB だけ。
  テストで添付したファイル（Active Storage）は自動では消えない
- 出典: [Rails ガイドの原稿 testing.md](https://github.com/rails/rails/blob/main/guides/source/testing.md)（2026-12-18 の main）。
  Transactions・Testing Parallel Transactions・Discarding Files Created During Tests の節

### DatabaseCleaner の README

- 片付け方は `:transaction`・`:deletion`・`:truncation` の 3 つ。
  一番速いのは `:transaction`（戻すだけ）。
  `:deletion` と `:truncation` は遅いが簡単
- テストとアプリが別のプロセスや別の DB 接続で動くと、`:transaction` は難しくなる。
  Capybara で `:rack_test` 以外のドライバーを使うと、アプリとテストは接続を共有せず、確定していないデータはアプリから見えない
- 出典: [DatabaseCleaner の README](https://github.com/DatabaseCleaner/database_cleaner)

### PostgreSQL: テンプレートから DB を複製する

- `CREATE DATABASE` は、既にある DB（既定は `template1`）を複製して作る。
  `TEMPLATE` で元を選べる
- **複製の間、元の DB にほかのセッションがつながっていてはいけない**。
  始めるときに接続があると失敗する
- `CREATE DATABASE` はトランザクションの中では実行できない
- DB の単位の権限（`GRANT`）と設定（`ALTER DATABASE ... SET`）は複製されない
- 出典: [PostgreSQL: Template Databases](https://www.postgresql.org/docs/current/manage-ag-templatedbs.html)、[CREATE DATABASE](https://www.postgresql.org/docs/current/sql-createdatabase.html)

---

## 確認できなかったこと

- SES が予約済みのドメインへの送信をどう記録するか（[1 章](#確認できなかったこと)を参照）
- pre sign-up で自動で確認したとき、Cognito が確認コードのメッセージを送るか
- pre sign-up で自動で確認したとき、確認後（post confirmation）のトリガーが動くか
- cognito-local が SRP に対応しているか（README に書かれていない）
- EventBridge Scheduler の 100 万回あたりの料金は、料金のページの例（米国西部）から読んだもので、表の値ではない
