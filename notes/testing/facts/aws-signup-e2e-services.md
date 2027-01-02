# 会員登録の E2E に使う AWS の部品（事実）

> - **結論**: Custom message を残したまま SMS だけを関数に渡せて、渡した後は文面も送信も関数の仕事になる。
> - **読むとき**: Cognito のメッセージのトリガー・番号の重複・SES の受信・AWS Emulator の仕様と料金を確かめるとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

> **事実のまとめ**。
> AWS の公式の文書と価格表にある内容を並べる。
> 使い方の考察は [会員登録の E2E を実際の AWS で通す](../design/signup-e2e-on-aws.md) に分ける。
> 調べた日: 2026-12-31（料金は東京リージョン、USD）。
> 1 章のトリガー・3 章の SES の受信・AWS Emulator の仕様は、2027-01-02 に公式の文書で見直した

## まとめ

- **2 つのトリガーは一緒に付けられる**: 設定の欄が別で、同時に付けることを禁じる記述は無い。
  SMS は Custom SMS sender に渡り、Cognito は送らない
- **SMS の文面は渡ってこない**: 関数が受けるのは暗号化したコードと利用者の属性だけ
- **KMS**: 対称鍵が 1 つ要る。
  鍵はメールの送信者と共通で、月 1 USD
- **SES の受信**: 東京で使える。
  1,000 通で 0.10 USD
- **番号の重複**: 電話番号をサインインに使うかどうかで、動きが変わる
- **AWS Emulator**: 2026-11-11 に AWS が出した、手元で動く代わり。
  IAM のポリシーは AWS と同じには評価しない

関連: [SMS の認証コードをテストする仕組み（事実）](sms-code-testing.md)、[会員登録・初期設定・メールのテスト（事実）](signup-and-email-testing.md)、[テスト環境の選択肢](test-environments.md)

---

## 1. Cognito のメッセージのトリガー

### それぞれの役割

| トリガー | 関数がすること | 送るのは |
|---|---|---|
| Custom message | 文面と件名を返す | Cognito |
| Custom SMS sender | コードを復号して届ける | 関数 |
| Custom email sender | コードを復号して届ける | 関数 |

- Custom message は、メールと SMS の両方の文面が対象になる
- Custom sender を付けると、Cognito は「メッセージを送るいつもの動きの代わりに」属性とコードを関数へ渡す
- Custom SMS sender だけを付けても、メールの送り方は変わらない

出典: [Custom message](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-message.html)、[Custom sender](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-sender-triggers.html)、[Custom SMS sender](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-sms-sender.html)

### Custom message の値

- **受け取る**: `codeParameter`（コードの置き場所。`{####}`）・`linkParameter`・`userAttributes`・`clientMetadata`。
  コードの値そのものは渡らない
- **招待だけ**: `usernameParameter` も渡る
- **返す**: `emailSubject`・`emailMessage`・`smsMessage`。
  宛先や送り先のサーバーを返す項目は無い
- 本文の `{####}` は、Cognito が送る前に本物のコードに置き換える

### Custom sender の値

- **受け取る**: `type`・暗号化した `code`・`userAttributes`・`clientMetadata`
- **返す**: 何も要らない。
  届けるところまで関数がする
- **`type`**: メールは `customEmailSenderRequestV1`、SMS は `customSMSSenderRequestV1`
- **一時パスワード**: `<` と `>` は HTML の形（`&lt;`・`&gt;`）で渡る。
  復号した後に戻してから送る。
  確認コードには出てこない
- `clientMetadata` は、操作に渡した `ClientMetadata` の値。
  Cognito は保存も検証も暗号化もしないので、秘密を入れない

### 呼ばれる場面

`triggerSource` は、`CustomMessage_`・`CustomEmailSender_`・`CustomSMSSender_` に次を続けた形。

| 後半 | 場面 |
|---|---|
| `SignUp` | 登録 |
| `ResendCode` | 登録のコードの再送 |
| `ForgotPassword` | パスワードの再設定 |
| `VerifyUserAttribute` | 属性の確認 |
| `UpdateUserAttribute` | 属性の変更 |
| `Authentication` | MFA とワンタイムのコード |
| `AdminCreateUser` | 管理者の招待 |
| `AccountTakeOverNotification` | 乗っ取りの通知（メールの送信者だけ） |

出典: [Custom message](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-message.html)、[Custom email sender](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-email-sender.html)、[Custom SMS sender](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-sms-sender.html)、[Custom sender](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-sender-triggers.html)、[SignUp](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_SignUp.html)

### 一緒に付けたとき

文書で分かること。

- `LambdaConfig` の `CustomMessage` と `CustomSMSSender` は別の欄で、両方に値を入れられる
- `AdminCreateUser` などの操作ごとの表には、`CustomMessage_AdminCreateUser` と `CustomSMSSender_AdminCreateUser` の両方が並ぶ
- Custom SMS sender が受けるイベントに、Custom message が作った文面の欄は無い

文書に書かれていないこと。

- **SMS のときに Custom message も呼ばれるか**。
  書かれているのは「すべての SMS を関数に回す」ことだけで、Custom message を飛ばすとは書かれていない
- AWS Emulator で試すと、SMS のときは Custom SMS sender だけが呼ばれた（[5 章](#試した結果)）。
  本物の AWS では確かめていない

出典: [LambdaConfigType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_LambdaConfigType.html)、[トリガーの一覧](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools-working-with-lambda-triggers.html)

### 呼ばれ方の違い

- Custom sender **以外**のトリガーは、同期で呼ばれ、5 秒以内に応答が要る
- Custom sender は同期で呼ばれるトリガーから外されている。
  関数が失敗しても、画面にはすぐ出ないと考える
- Lambda の非同期の呼び出しは、関数がエラーを返すと、既定でさらに 2 回試す
- トリガーを変えてから全部のリクエストに効くまで、最大 70 秒かかる

出典: [トリガーの一覧](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools-working-with-lambda-triggers.html)、[非同期の呼び出しとエラー](https://docs.aws.amazon.com/lambda/latest/dg/invocation-async-error-handling.html)

### 設定と KMS の要件

- 対称の KMS 鍵を作り、`LambdaConfig` の `KMSKeyID` に ARN を入れる。
  欄は 1 つだけで、メールと SMS の送信者が同じ鍵を使う
- `CustomEmailSender` と `CustomSMSSender` には、`LambdaArn` と `LambdaVersion`（`V1_0`）を書く
- プールを作る・変えるロールに、その鍵への `kms:CreateGrant` を許す。
  条件に `kms:EncryptionContext:userpool-id` を付けて、対象のプールに絞れる
- 関数の実行ロールに `kms:Decrypt` を許す。
  復号には AWS Encryption SDK を使う
- `cognito-idp.amazonaws.com` に、関数を呼ぶ許可（`lambda:InvokeFunction`）を付ける
- コンソールからは付けられない。
  CloudFormation・CLI・SDK で付ける
- `UpdateUserPool` は、渡さなかった設定を既定値に戻す
- 外すときは、`CustomSMSSender` を除き、ほかの設定を全部渡して `UpdateUserPool` を呼ぶ

出典: [Custom sender](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-sender-triggers.html)、[CloudFormation の LambdaConfig](https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-properties-cognito-userpool-lambdaconfig.html)

### VPC につないだ関数

- VPC につないだ Lambda は、既定ではインターネットへ出られない。
  出るには、プライベートサブネットから NAT ゲートウェイへの経路が要る
- VPC エンドポイントは、KMS（`kms`）と SES の SMTP（`email-smtp`）にある。
  SES の API のものは一覧に見当たらない
- SES の SMTP のエンドポイントは、使えないアベイラビリティーゾーンがある

出典: [VPC の関数のインターネットの経路](https://docs.aws.amazon.com/lambda/latest/dg/configuration-vpc-internet.html)、[PrivateLink に対応するサービス](https://docs.aws.amazon.com/vpc/latest/privatelink/aws-services-privatelink-support.html)、[SES の VPC エンドポイント](https://docs.aws.amazon.com/ses/latest/dg/send-email-set-up-vpc-endpoints.html)

### 文書に書かれていないこと

- カスタム送信者を付けたとき、`CONFIRM_WITH_LINK` のリンクがどう扱われるか
- カスタム送信者を付けたプールでも、メールの OTP に自分の SES の設定が要るか

---

## 2. AdminCreateUser と番号の重複

### 招待の送り先

- `DesiredDeliveryMediums` の既定値は **SMS**。
  案内をメールで送るなら、`EMAIL` を明示する
- `MessageAction` を `SUPPRESS` にすると送らず、`RESEND` にすると送り直す
- Custom message で招待の文面を作るなら、**ユーザー名とコードの両方**の置き場所を入れる。
  値は `usernameParameter` と `codeParameter` で渡ってくる

出典: [AdminCreateUser](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AdminCreateUser.html)、[Custom message](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-message.html)

### 電話番号が重なったとき

| 電話番号の使い方 | 同じ番号の 2 人目 | 出るエラー |
|---|---|---|
| ただの属性 | 作れる | なし |
| ユーザー名として使う | 作れない | `UsernameExistsException` |
| 別名（alias）として使う | 確認の状態による | 下を参照 |

別名のときの動き。

- 確認済みの状態を持てるのは、1 つの番号につき 1 人だけ
- `AdminCreateUser` で `phone_number_verified` を `true` にして作ると、使用中なら `AliasExistsException` になる
- `ForceAliasCreation` を `true` にすると、エラーにならず、別名が新しい人へ移る
- 確認前の番号で作ると、その時点ではエラーにならない
- 後から `VerifyUserAttribute` で確認すると、別名は新しい人へ移り、前の人の番号は未確認に戻る

サインインの設定は、プールを作った後では変えられない。

出典: [ユーザープールの属性](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-settings-attributes.html)、[AdminCreateUser](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AdminCreateUser.html)

### MAU の数え方

- 月のうちに 1 回でも操作があった利用者を、1 人と数える。
  管理者による作成も操作に入る
- Lite と Essentials は、月 10,000 人までが無料。
  枠はアカウントか AWS Organizations の全体で 1 つ

出典: [Cognito の料金](https://aws.amazon.com/cognito/pricing/)

---

## 3. SES のメール受信

### 設定

- 受信の口は 22 のリージョンにある（2027-01-02 時点の一覧）。
  東京は `inbound-smtp.ap-northeast-1.amazonaws.com`
- メールソフトで読む口（IMAP）は無い
- ドメインを SES で確認し、MX レコードをこの口に向け、受信ルールで S3 に置く
- 宛先の条件は、ヘッダーの To ではなく SMTP の封筒の宛先で判定する
- どの条件にも合わないメールは受け取らない。
  条件に何も書かないと、検証済みのすべてのドメインに当てはまる
- **有効にできるルールセットは、リージョンに 1 つだけ**。
  有効にする操作は `SetActiveReceiptRuleSet`
- バケットのポリシーで `ses.amazonaws.com` に `s3:PutObject` を許し、`AWS:SourceAccount` と `AWS:SourceArn` で絞る
- SNS に送る形のほかは、SNS の通知にメールの中身は入らない
- SNS に送る形で上限を超えると、メールはバウンスになる

| アクション | 本文が渡るか | 大きさの上限 |
|---|---|---|
| S3 に置く | 手を加えていない MIME 形式 | 40 MB |
| SNS に送る | 通知に全文が入る | 150 KB |
| Lambda を呼ぶ | 入らない | — |

出典: [エンドポイント](https://docs.aws.amazon.com/general/latest/gr/ses.html)、[MX レコード](https://docs.aws.amazon.com/ses/latest/dg/receiving-email-mx-record.html)、[考え方](https://docs.aws.amazon.com/ses/latest/dg/receiving-email-concepts.html)、[権限](https://docs.aws.amazon.com/ses/latest/dg/receiving-email-permissions.html)、[S3 に置く](https://docs.aws.amazon.com/ses/latest/dg/receiving-email-action-s3.html)、[SNS に送る](https://docs.aws.amazon.com/ses/latest/dg/receiving-email-action-sns.html)、[LambdaAction](https://docs.aws.amazon.com/ses/latest/APIReference/API_LambdaAction.html)、[ReceiptRule](https://docs.aws.amazon.com/ses/latest/APIReference/API_ReceiptRule.html)、[SetActiveReceiptRuleSet](https://docs.aws.amazon.com/ses/latest/APIReference/API_SetActiveReceiptRuleSet.html)

### サンドボックスとの関係

- サンドボックスの制限は [SES の制限とシミュレーター](signup-and-email-testing.md#3-amazon-ses-の制限とシミュレーター) にある
- 受信用のサブドメインを確認済みにしておけば、サンドボックスのままでも自分宛てに送れる

出典: [サンドボックス](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html)

---

## 4. 消えるまでの時間

| 仕組み | 消える時 |
|---|---|
| DynamoDB の TTL | 期限のあと、ふつう数日のうち |
| S3 のライフサイクル | 日数を足し、次の UTC の 0 時に丸めた後 |

- どちらも、期限ちょうどには消えない。
  TTL の期限を過ぎた項目は、読む側で除く
- Aurora のクラスターは、止めても 7 日で自動で起動する
- EventBridge Scheduler は、ECS の `RunTask` を直接呼べる

出典: [DynamoDB の TTL](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html)、[S3 のライフサイクル](https://docs.aws.amazon.com/AmazonS3/latest/userguide/intro-lifecycle-rules.html)、[Aurora の停止と起動](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-cluster-stop-start.html)、[Scheduler の対象](https://docs.aws.amazon.com/scheduler/latest/UserGuide/managing-targets-templated.html)

---

## 5. AWS Emulator

### どんなものか

- AWS が 2026-11-11 に出した、手元や CI で動く AWS の API の代わり。
  利用料は無い
- Linux は RPM か Debian のパッケージ、macOS と Windows は Docker で動かす。
  できあがったイメージは配られていないので、公式の Dockerfile から作る
- 接続先の環境変数を変えるだけで、アプリのコードは変えない
- AWS のアカウントは要らない。
  状態はメモリに置き、止めると消える

### できないこと

- **IAM・バケットポリシー・KMS の鍵のポリシーは、AWS と同じには評価しない**。
  公式が「安全のテストに使わないで」と書いている
- アカウントとリージョンをまたぐ動きは無い
- まだ作られていない操作は、HTTP 501（`NotImplemented`）を返す
- AWS との一致の度合い（fidelity）は、サービスごとに違う。
  点数は GitHub のリリースのページに出る
- 確かめているのは、おもにオレゴンのリージョンの動き
- 既定で利用状況（操作の回数や結果。リクエストの中身は含まない）を AWS に送る。
  `EMULATOR_TELEMETRY=off` で止められる

### 試した結果

版 1.0.1526 を Linux で動かし、2 つのトリガーを一緒に付けたプールで試した（2026-12-31）。
関数をわざと失敗させ、操作にエラーが返るかで、どれが呼ばれたかを見た。

| 操作 | Custom message | Custom SMS sender |
|---|---|---|
| 招待（`EMAIL` を指定） | 呼ばれた | 呼ばれない |
| 招待（`SMS` を指定） | 呼ばれない | 呼ばれた |
| 招待（指定なし） | 呼ばれない | 呼ばれない |
| 電話番号の確認コード | 呼ばれない | 呼ばれた |
| メールの確認コード | 呼ばれた | 呼ばれない |

- Custom SMS sender が受けた欄は `type`・`code`・`userAttributes` で、文面の欄は無かった
- 電話番号の確認コードの種類は `CustomSMSSender_VerifyUserAttribute`
- ただの属性なら、同じ番号の 2 人目を作れた

**公式の文書と違った所**もある。

- **指定なしの招待**: 文書では既定が SMS だが、どちらの関数も呼ばれなかった
- **別名の重複**: 文書では `AliasExistsException` だが、`UsernameExistsException` が返った
- **SMS の関数の失敗**: 文書では同期のトリガーから外されているが、操作の側にエラーが返った

### 登録のコードを通した結果

版 1.0.1538 を Linux で動かし、電話番号を自動で確認するプールで `SignUp` を試した（2027-01-02）。
関数は Node.js 22 の指定で作った。

| 試したこと | 結果 |
|---|---|
| トリガーも SMS の設定も無い | プールを作れない |
| SMS の設定だけ | 登録できるが、コードが見えない |
| トリガーだけ | プールを作れ、関数が呼ばれる |
| 関数の中で復号 | SDK の読み込みで失敗 |
| 関数の外で復号 | コードで登録が終わる |

- 復号に使った SDK は `@aws-crypto/client-node`。
  同じコードは、手元の Node.js 22 では読み込めた
- 間違ったコードは `CodeMismatchException` になった
- `ConfirmSignUp` の後は、`phone_number_verified` が `true` になった
- `AdminConfirmSignUp` の後は、`CONFIRMED` になるが、`phone_number_verified` は `false` のままだった
- 関数のロールに `dynamodb:PutItem` が無いと、`AccessDeniedException` になった。
  権限をまったく見ないわけではない
- 実際の AWS で同じ結果になるかは、確かめていない

出典: [発表](https://aws.amazon.com/blogs/aws/test-your-applications-against-aws-locally-with-aws-emulator/)、[ガイド](https://docs.aws.amazon.com/emulator/latest/userguide/what-is-service.html)、[一致の度合い](https://docs.aws.amazon.com/emulator/latest/userguide/fidelity.html)、[安全](https://docs.aws.amazon.com/emulator/latest/userguide/security.html)、[テレメトリー](https://docs.aws.amazon.com/emulator/latest/userguide/telemetry.html)

---

## 6. サーバーレスのテストの指針

Lambda の開発者ガイドのテストの章の内容。

- **クラウドでのテストを優先する**。
  業務のロジックだけでなく、権限・設定・上限まで確かめられる
- **結合テストに力を入れる**。
  E2E は、アプリ全体の振る舞いを確かめる特別な結合テスト、としている
- 単体テストは、関数の中の業務ロジックを確かめる
- モックは、サービスの障害のように起こしにくい失敗に向く
- エミュレーターは速く試すのに向くが、手元で通ってもクラウドで失敗することがある
- 環境は人やブランチごとに分け、名前に前置きを付ける

出典: [How to test serverless functions and applications](https://docs.aws.amazon.com/lambda/latest/dg/testing-guide.html)

---

## 7. 料金

東京リージョンの、無料の枠を引く前の単価。

| もの | 単価（USD） | 単位 |
|---|---|---|
| SES の送信 | 0.10 | 1,000 通 |
| SES の受信 | 0.10 | 1,000 通 |
| SES の受信の量 | 0.09 | 1,000 チャンク（256 KB） |
| 日本宛ての SMS | 0.07451 | 1 パート |
| KMS の鍵 | 1.00 | 1 本・月 |
| KMS のリクエスト | 0.03 | 1 万回 |
| DynamoDB の書き込み | 0.715 | 100 万回 |
| DynamoDB の読み取り | 0.1425 | 100 万回 |
| S3 の PUT・LIST | 0.0047 | 1,000 回 |
| Lambda | 0.20 | 100 万回 |
| Lambda の実行時間 | 0.0000166667 | GB・秒 |
| Scheduler | 0 | 月 1,400 万回まで |
| Fargate の vCPU | 0.05056 | 1 時間 |
| Fargate のメモリ | 0.00553 | GB・時間 |
| Aurora Serverless v2 | 0.15 | ACU・時間 |
| Cognito Essentials | 0.015 | 枠を超えた 1 人 |

- SMS の単価は、料金のページが読み込む価格のデータから取った。
  価格は変わるので、使う前に料金のページで見る

出典: [SES](https://aws.amazon.com/ses/pricing/)、[End User Messaging](https://aws.amazon.com/end-user-messaging/pricing/)（[SMS の価格のデータ](https://s3.amazonaws.com/aws-messaging-pricing-information/TextMessageOutbound/prices.json)）、[AWS Price List（東京の KMS の例）](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/awskms/current/ap-northeast-1/index.json)
