# E2E の状態づくりと後片付け

> - **結論**: 自分のトークンでの削除と夜の片付けを使えば、Runner に Cognito の管理用の権限は要らない。
> - **読むとき**: E2E のユーザーと DB のデータを、作って消す仕組みを決めるとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

E2E のテストユーザー・確認メール・DB のデータを、どう作ってどう消すか。
とくに、**CI の runner に Cognito の管理用 API の権限を持たせない**ための選択肢を、コストと権限で比べる。

> **考察（推測を含む）**。
> 根拠の事実: [E2E の状態づくりと後片付け（事実）](../facts/test-state-and-cleanup.md)、[会員登録・初期設定・メールのテスト（事実）](../facts/signup-and-email-testing.md)、[認証・認可のある E2E](../facts/e2e-authentication.md)
> 前提の構成: [トークンをメモリに置く SPA の E2E](memory-token-e2e.md)（Cognito のメール＋パスワード・Playwright・GitLab CI・自前のランナー）。
> そこでは、runner が OIDC でロールを借りて `AdminConfirmSignUp`・`AdminDeleteUser` を呼んでいる。
> 書いた日: 2026-12-18

## まとめ

- **仕事は 2 つ**: 「確認済みにする（状態づくり）」と「消す（後片付け）」。
  管理用 API を runner から外すには、両方に代わりが要る
- **消すほうは、管理用 API が無くても回る**
  - テストの終わりに、そのユーザー自身のトークンで `DeleteUser` を呼ぶ（IAM を評価しない操作）
  - 取りこぼしは、**AWS の中の夜のジョブ**（EventBridge Scheduler → Lambda の専用ロール）で消す
- **確認済みにするほうは、案ごとに引き換えがある**

  | 案 | runner が持つもの | 引き換え |
  |---|---|---|
  | テスト用のプールだけ自動確認 | なし | コードの画面を通らない |
  | 受信箱のサービス | 受信箱の API キー | 遅い・送信の上限・料金 |
  | アプリのテスト用の口 | 口の合言葉 | 権限がアプリに移る・本番に残る危険 |
  | PR はローカルの代わり | なし | 本番との差が大きい |
  | 実行ごとの使い捨て環境 | タグで絞った権限 | 作る手間と時間 |

- **おすすめ**: 小さいうちは「**シミュレーターの `success+e2e-auto-` の宛先だけ自動確認**＋**自分で `DeleteUser`**＋**夜の Lambda**」。
  会員登録の E2E 1 本だけ、夜に受信箱で本物のコードを読む。
  増えたら PR をローカルの代わりに、さらに増えたら MR ごとの環境に
- **DB は、トランザクションで戻せない**。
  アプリが別のプロセスでコミットし、Cognito やメールは DB の外にあるため。
  「持ち主（使い捨てのユーザー・テナント）で区切る」「名前の前置きで消す」「PR は使い捨ての DB」を組み合わせ、**テストの前**と夜に消す
- **予約済みのドメイン**（`example.com`・`.test`）は、DNS の上では届かない（Null MX・NXDOMAIN）。
  SES がバウンス率に数えるかは公式に書かれていないので、**数える前提で、メールを送る環境では使わない**

関連: [トークンをメモリに置く SPA の E2E](memory-token-e2e.md)、[Rails と Aurora の片付けを ECS で回す例](signup-e2e-on-aws.md#6-片付け)、[会員登録・初期設定・メールのテスト](signup-onboarding-email-tests.md)、[認証のテスト設計](auth-test-design.md#7-ランナーを分ける)、[CI の設計（テストデータ）](ci-pipeline.md#4-テストデータ)

---

## 1. 何を解くか

### 今の形と、外したい理由

今の形では、runner のジョブが GitLab の OIDC で E2E 用のロールを借り、管理用 API を呼ぶ（[CI の権限](memory-token-e2e.md#7-ci-の権限)）。
届く範囲は E2E 専用のプールだけに絞ってある。
それでも外したくなる理由は、次のようなもの。

- MR のジョブも使うので、**MR を出せる人なら誰でも使える**（[ランナーを分ける](auth-test-design.md#7-ランナーを分ける)）
- 依存パッケージのスクリプトも、同じジョブの権限で動く
- 自前の GitLab では、AWS の条件に使えるのが `sub` と `aud` だけ
- GitLab が外から見えないと、OIDC の設定に手間がかかる
- 会社の決まりで、CI に AWS の権限を持たせる申請が重い

今の形のままでも、漏れたときの範囲は E2E のプールに収まっている。
外すかどうかは、上の理由がどれだけ重いかで決める。

### 2 つの仕事と、代わり

| 仕事 | 今 | 管理用 API なしの代わり |
|---|---|---|
| 確認済みにする | `AdminConfirmSignUp` | 自動確認・受信箱・テスト用の口・ローカルの代わり |
| テストの後に消す | `AdminDeleteUser` | `DeleteUser`（自分のトークン）・アプリの退会 |
| 取りこぼしを消す | `ListUsers` ＋ `AdminDeleteUser` | 夜のジョブを runner の外へ・環境ごと消す |

- `SignUp`・`ConfirmSignUp`・`InitiateAuth`・`DeleteUser` は、IAM を評価しない（[事実](../facts/test-state-and-cleanup.md#iam-を評価しない操作)）。
  runner は AWS の資格情報なしで呼べる
- runner の操作のうち、管理用 API でしかできないのは「コードなしで確認する」と「他人を探して消す」の 2 つ

---

## 2. 選択肢

### A. 夜の片付け（専用ロール）

**仕組み**

- AWS の中で、EventBridge Scheduler が毎晩 Lambda を呼ぶ
- Lambda の実行ロールだけが、E2E のプールの `ListUsers`・`AdminDeleteUser` を持つ
- 中身は [後片付け](memory-token-e2e.md#後片付け) の `cleanup.ts` と同じ。
  前方一致で探し、作って 1 日以上たったものを消す。
  置き場所を runner から Lambda に移すだけ
- テストの後の片付けは、runner がそのユーザーのトークンで `DeleteUser` を呼ぶ（[下の例](#自分のトークンで消す)）

**runner の権限**: Cognito の権限は要らない。

**良いところ**

- 作る手間が小さい（Lambda 1 つ・スケジュール 1 つ・ロール 2 つ）
- お金はほぼかからない（Scheduler は月 1,400 万回まで無料）
- テストの速さに影響しない

**注意**

- 片付けしか代われない。
  確認済みにする方法は、ほかの案から選ぶ
- GitLab のスケジュールで動かす手もあるが、スケジュールは**持ち主の権限**で、同じランナーの上で動く。
  runner に持たせたくないなら、AWS の中に置く
- Lambda のコードとロールは IaC に置き、保護されたブランチからだけデプロイする
- 夜までユーザーが残る。
  `DeleteUser` が失敗した分だけなので、数は少ない

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["cognito-idp:ListUsers", "cognito-idp:AdminDeleteUser"],
      "Resource": "arn:aws:cognito-idp:ap-northeast-1:111122223333:userpool/ap-northeast-1_EXAMPLE"
    }
  ]
}
```

- 上は Lambda の実行ロールのポリシー。
  ほかに要るのは、ログを書く権限（`AWSLambdaBasicExecutionRole`）だけ
- Scheduler の実行ロールには、この関数への `lambda:InvokeFunction` だけを許す
- Scheduler は「少なくとも 1 回」届けるので、同じ晩に 2 回動くことがある。
  もう消えたユーザーの `UserNotFoundException` は、失敗にせず飛ばす
- DB の片付けも夜に行うなら、同じ時刻にアプリの片付けのタスクを動かす（[6 章](#6-db-の片付け)）

#### 自分のトークンで消す

```ts
// e2e/support/delete-self.ts — 管理用 API を使わずに、テストのユーザー自身が消える
import {
  CognitoIdentityProviderClient,
  DeleteUserCommand,
  InitiateAuthCommand,
} from '@aws-sdk/client-cognito-identity-provider';

// SignUp・InitiateAuth・DeleteUser は IAM を評価しないので、AWS の資格情報は要らない
const cognito = new CognitoIdentityProviderClient({});

export async function deleteSelf(email: string, password: string): Promise<void> {
  const auth = await cognito.send(new InitiateAuthCommand({
    ClientId: process.env.E2E_CLIENT_ID!,
    AuthFlow: 'USER_PASSWORD_AUTH', // E2E のプールのアプリクライアントだけで許す
    AuthParameters: { USERNAME: email, PASSWORD: password },
  }));
  await cognito.send(new DeleteUserCommand({
    AccessToken: auth.AuthenticationResult!.AccessToken!,
  }));
}
```

- API でサインインしたトークンには、`DeleteUser` に要るスコープ（`aws.cognito.signin.user.admin`）が入る
- `USER_PASSWORD_AUTH` は、アプリクライアントで `ALLOW_USER_PASSWORD_AUTH` を許したときだけ使える。
  **E2E のプールのクライアントだけ**で許し、本番のクライアントは変えない
- アプリに退会の機能があるなら、それを画面か API で呼ぶほうがよい。
  退会の処理がアプリの DB の行も消すなら一緒に片付き、退会のコードもテストを通る
- `DeleteUser` は Cognito のユーザーだけを消す。
  アプリの DB の行は別に消す
- `DeleteUser` は、E2E のために新しく開く口ではない。
  Cognito の API でサインインしたトークン（Amplify の SRP も）は、もともとこのスコープを持つ（[事実](../facts/test-state-and-cleanup.md#自分を消すdeleteuser)）。
  E2E のために足すのは、E2E のクライアントの `USER_PASSWORD_AUTH` だけ
- 逆に言うと、アクセストークンが漏れると、その利用者を消せる。
  `auth` の中身をログやエラーの文に出さない。
  パスワードは CI 変数（隠す・保護する）か、テストの中で作った使い捨てのものにする（[CI 変数とログ](memory-token-e2e.md#ci-変数とログ)）

### B. CI 実行ごとの使い捨て環境

**仕組み**

- MR か実行ごとに、ユーザープール（とアプリの環境）を IaC で作り、終わったらスタックごと消す
- GitLab の動的な環境（`review/$CI_COMMIT_REF_SLUG`）に `on_stop` と `auto_stop_in` を付ける。
  ブランチを消すかマージすれば、GitLab が自動で止める
- プールは使い捨てなので、確認には自動確認（C）をそのプールに付けるのが自然

**runner の権限**: **無くならない**。
プールを作る・消す権限が要る。
代わりに、**届く範囲を使い捨てのプールに縮める**。

- `CreateUserPool` を「`e2e-ephemeral` のタグを付けるときだけ」に絞る（`aws:RequestTag`）
- 管理用 API と `DeleteUserPool` を「そのタグのプールだけ」に絞る（`aws:ResourceTag`）
- 作る・消すジョブと E2E のジョブを分ける。
  E2E のジョブ自体は、自動確認のプールなら権限なしで済む
- **作るジョブは MR のコード（IaC）を動かす**。
  MR を出せる人は IaC を書き換えて、ロールの範囲で何でもできる。
  だから、タグで絞ることが守りの中心になる

**良いところ**

- 後片付けは、プールごと消すだけ
- MR どうし・テストどうしがぶつからない
- 本番と同じ IaC を通るので、設定のずれが見つかる

**注意**

- 作る手間が一番大きい。
  アプリと DB まで作るなら、1 回に数分〜十数分かかる（推測）
- プールを作る・消す操作は、アカウントの Region で合わせて 1 秒に 15 回で、引き上げられない。
  プールの数は Region に既定で 1,000 まで（引き上げ可）
- 削除の保護を `INACTIVE` にしておかないと、スタックを消せない
- JWT の発行元がプールごとに変わる。
  アプリの検証の設定を環境ごとに渡す作りが要る
- CloudFormation のサービスロールを使うと、そのスタックを操作できる人は誰でもそのロールを使える。
  ロールの権限を、タグのプールに絞っておく
- 消し忘れに備え、A の夜のジョブで古い環境のスタックも探して消す

### C. テスト用のプールだけ自動確認

**仕組み**

- **E2E 用のプールにだけ**、pre sign-up のトリガーを付ける
- 宛先が `success+e2e-auto-` で始まり、**シミュレーターのドメイン**で終わるときだけ、`autoConfirmUser` と `autoVerifyEmail` を `true` にする
- 前置きだけで決めると、`success+e2e-auto-x@` に続けて**どのドメインでも**確認済み・検証済みになる。
  ドメインも必ず確かめる
- 会員登録の E2E（`e2e-signup-` など）は、自動確認から外し、本番と同じ流れのまま残す
- AWS の例「登録済みのドメインの利用者を自動で確認する」（メールのドメインで決める）に、前置きの条件を足した形

```ts
// infra/e2e-pre-sign-up.ts — E2E のプールにだけ付ける
import type { PreSignUpTriggerHandler } from 'aws-lambda';

const PREFIX = 'success+e2e-auto-';
const DOMAIN = '@simulator.amazonses.com';

export const handler: PreSignUpTriggerHandler = async (event) => {
  const email = (event.request.userAttributes.email ?? '').toLowerCase();
  const isE2eAuto = email.startsWith(PREFIX) && email.endsWith(DOMAIN);
  if (event.triggerSource === 'PreSignUp_SignUp' && isE2eAuto) {
    event.response.autoConfirmUser = true;
    event.response.autoVerifyEmail = true;
  }
  return event;
};
```

**runner の権限**: Cognito の権限は要らない（`SignUp`・`InitiateAuth`・`DeleteUser` だけ）。

**良いところ**

- 作る手間が小さい（Lambda 1 つ）
- 速い。
  確認の待ちも API の往復も無い

**注意**

- **画面の流れが本番と変わる**。
  `SignUp` の応答が `UserConfirmed: true` になり、コードの画面が出ない（出し方はアプリの実装による）。
  フィクスチャは「登録 → ログイン」になる
- **確認後のトリガーが動くかは、公式に書かれていない**（[事実](../facts/test-state-and-cleanup.md#pre-sign-up-での自動確認)）。
  確認後のトリガーでアプリの DB に会員を作っているなら、採る前に E2E のプールで 1 回試し、行ができるかを確かめる
- 確認コードのメールを送らなくなるかも書かれていない。
  宛先はシミュレーターのままにする（[5 章](#5-予約済みのドメインと宛先)）
- 本番のプールに付けない。
  IaC の E2E の環境にだけ置き、本番の設定に無いことを CI で確かめる
- E2E のプールの画面を外に出すと、誰でも確認済みのアカウントを作れる。
  前置きで絞り、ステージングの URL を公開しない

### D. 受信箱のサービス（API キーだけ）

**仕組み**

- 宛先を `e2e-<実行 ID>-<乱数>@<受信箱の ID>.mailosaur.net` にする
- Cognito が送った本物の確認コードを、受信箱の API で読み、画面に入れる
- 確認は画面の `ConfirmSignUp`（IAM なし）で済む

**runner の権限**: 受信箱を 1 つに限った API キー（Mailosaur の Server-restricted）だけ。
漏れても読めるのはテストのメールで、受信箱を作る・消すことはできない。

**良いところ**

- **一番本番に近い**。
  メールの設定・テンプレート・送信の上限の誤りまで見つかる
- 管理用 API も自動確認も要らない

**注意**

- **送る量の上限**: Cognito の既定のメールは、AWS アカウント全体で 1 日 50 通。
  自分の SES で送るなら、サンドボックスを出る必要がある（[事実](../facts/signup-and-email-testing.md#メールの送り方と上限)）
- **受ける量の上限**: Mailosaur の Personal は 1 日 500 通
- **遅い**: 1 通ごとに数秒〜待つ。
  テストごとに使うと、全体が遅くなる
- **料金**: 月 20〜50 ドル（年払い）に、SES の送信料が足される
- 外部のサービスを使えない会社なら、SES の受信 → S3 で同じことができる（[受信箱の選び方](signup-onboarding-email-tests.md#3-テスト用の受信箱の選び方)）。
  そのときは runner に S3 の読み取りが要る（Cognito ではない）。
  S3 を読むのをテスト専用の API に任せれば、runner の権限は要らない（[SES 受信 → S3 → 読み取り API](cognito-email-link-e2e.md#b1-ses-受信--s3--読み取り-api)）
- 全部のテストではなく、**会員登録・パスワードのリセットの 1〜3 本**に使う

### E. アプリのテスト用の口

**仕組み**

- E2E とステージングのアプリにだけ、テスト用の口（例: `POST /test-support/users/confirm`）を作る
- アプリが**自分のロール**で `AdminConfirmSignUp` を呼ぶ。
  runner は口の合言葉（秘密）だけを持つ
- 同じ口で、DB のデータの用意と片付けもまとめられる。
  Cypress も、テストの環境だけで公開するルートを、データの入れ方の 1 つに挙げている

**runner の権限**: Cognito の権限は無い。
ただし**合言葉で同じことができるので、権限は消えず、アプリに移る**。

**良いところ**

- DB とユーザーを、アプリのモデルを通して一緒に片付けられる
- runner に AWS の資格情報が要らない

**注意**

- **本番に残る危険**: 同じイメージを本番にも使うなら、口を開くかは起動の設定で決まる。
  本番で口が 404 になることを、本番のデプロイの後の確認で確かめる
- **アプリのロールに管理用 API が付く**: 本番と同じロールを使うと、本番のアプリにも付く。
  環境ごとにロールを分ける
- **口の範囲を絞る**: `e2e-` の宛先だけ、作って 1 日以内のユーザーだけ、社内のネットワークからだけ
- [会員登録のテスト](signup-onboarding-email-tests.md#5-初期設定オンボーディングのテスト)と同じく、テスト専用の口は最後の手段にする

### F. PR はローカルの代わり

**仕組み**

- PR の E2E は、Compose の中で cognito-local か LocalStack を Cognito の代わりに動かす
- アプリの設定（Cognito のエンドポイント・JWT の発行元・JWKS）を、E2E の環境で差し替える
- 確認コードは、cognito-local なら環境変数 `CODE` で固定でき、LocalStack ならログから読む。
  管理用 API もローカルの中なので、自由に呼べる
- 片付けは、Compose ごと捨てるだけ

**runner の権限**: AWS の権限は要らない（AWS に触れない）。

**良いところ**

- 速く、安定する
- MAU にも、メールの上限にも数えない
- cognito-local は無料。
  LocalStack は Base で 1 ライセンス月 39〜45 ドル

**注意**

- **本番との差**
  - cognito-local は `USER_PASSWORD_AUTH` だけ。
    Amplify の既定は SRP なので、E2E のビルドだけ認証のフローを変えることになる
  - LocalStack は SRP を使えるが、商用は有料で、起動にトークンが要る
  - トリガーの対応は一部（cognito-local はプールごとに設定できない）
- 本物の Cognito の設定（パスワードの規則・属性・アプリクライアント）のずれは見つからない。
  **main の後に、ステージングで本物を通す**
- cognito-local は「十分に使える」程度の道具と自ら書いている。
  保守の様子を見て使う

---

## 3. 比べる

### コストと権限

| 案 | 作る手間 | 維持費 | 本番との近さ | runner の権限 | 速さ |
|---|---|---|---|---|---|
| 今の形（OIDC で借りる） | 中 | ほぼ 0 | ○ | 管理用 API | ○ |
| A. 夜の片付け | 小 | ほぼ 0 | ―（消すだけ） | なし | ◎ |
| B. 実行ごとの環境 | 大 | 環境の時間 | ○ | タグのプール | △（数分） |
| C. 自動確認 | 小 | ほぼ 0 | △（コードなし） | なし | ◎ |
| D. 受信箱 | 中 | 月 20〜50 ドル | ◎ | 受信箱のキー | △（数秒/通） |
| E. テスト用の口 | 中 | ほぼ 0 | ○ | 口の合言葉 | ○ |
| F. ローカルの代わり | 中 | 0〜月 45 ドル/人 | △ | なし | ◎ |

- **作る手間**: 最初に作る量。
  B はアプリと DB の環境まで作るなら「大」
- **維持費**: お金。
  人の手間（保守）は下の「弱いところ」で見る
- **本番との近さ**: ◎ は本物のメールとコードまで、○ は本物の Cognito、△ は流れか Cognito そのものが本番と違う
- **速さ**: 1 本のテストへの影響。
  B の数分は実行ごと（テストごとではない）
- 金額は 2026-12-18 の料金のページによる（[事実](../facts/test-state-and-cleanup.md)）

### どの仕事を代われるか

| 案 | 確認済みにする | 消す |
|---|---|---|
| A. 夜の片付け | ✕ | ○（取りこぼしも） |
| B. 実行ごとの環境 | ○（プールに C） | ◎（環境ごと） |
| C. 自動確認 | ○ | ✕ |
| D. 受信箱 | ○ | ✕ |
| E. テスト用の口 | ○ | ○ |
| F. ローカルの代わり | ○ | ◎（Compose ごと） |

- 「自分のトークンで `DeleteUser`」は、どの案とも組み合わせられる
- 確認だけ・消すだけの案は、組み合わせて使う

### 弱いところ（人の手間）

- **A**: Lambda のコードを、テストのコードと別の場所で保つ
- **B**: IaC・環境の数・消し忘れを見続ける
- **C**: 本番と違う流れを、チームが覚えておく
- **D**: 外部のサービスの契約・キーの作り直し・遅さによる flaky
- **E**: 本番に口が無いことを、デプロイのたびに確かめる
- **F**: 本物とのずれを、main の後のテストで拾い続ける

---

## 4. 規模ごとのおすすめ

規模の目安は推測で、チームの事情で読み替える。

### 小さいうち

E2E が数十本まで・MR が 1 日に数本・共有のステージングが 1 つ。

- **確認**: C。
  `success+e2e-auto-…@simulator.amazonses.com` の宛先だけ自動で確認する
- **テストの後**: 自分のトークンで `DeleteUser`（アプリに退会があればそれ）
- **取りこぼし**: A の夜の Lambda
- **会員登録の 1 本**: 夜に、D か SES の受信で本物のコードを読む。
  宛先は自動確認から外す
- **runner**: Cognito の権限なし。
  受信箱のキーは、夜のジョブだけが使える保護された変数にする

```mermaid
flowchart TB
  subgraph RUN["MR・main の E2E（runner に AWS の権限なし）"]
    direction LR
    R1["画面で登録<br/>e2e-auto- の宛先"] --> R2["自動確認<br/>pre sign-up"] --> R3["画面でログイン<br/>テスト"] --> R4["DeleteUser<br/>自分のトークン"]
  end
  subgraph NIGHT["夜（AWS の中）"]
    direction LR
    N1["EventBridge<br/>Scheduler"] --> N2["Lambda<br/>専用ロール"] --> N3["e2e- の取りこぼしと<br/>DB の行を消す"]
  end
  subgraph SIGNUP["夜の会員登録の 1 本"]
    direction LR
    S1["画面で登録<br/>受信箱の宛先"] --> S2["本物のコードを<br/>受信箱から読む"] --> S3["確認 → ログイン"]
  end
  RUN ~~~ NIGHT ~~~ SIGNUP
```

- 採る前に、C で**確認後のトリガーが動くか**を E2E のプールで確かめる。
  動かないなら、確認は今の形（`AdminConfirmSignUp`）のままか E にし、片付けだけ A に移す

### 中くらい

E2E が百本ほど・MR が 1 日に 10 本以上・PR の E2E の待ちが目立つ。

- **PR**: F。
  Compose の中で Cognito の代わりを動かし、AWS に触れない。
  SRP の差を避けたいなら LocalStack、費用を避けたいなら cognito-local と E2E のビルドだけの `USER_PASSWORD_AUTH`
- **main の後**: 小さいうちと同じ（ステージングで C ＋ `DeleteUser` ＋ A）
- **夜**: D で 1〜3 本

### 大きくなったら

MR ごとに環境を IaC で作る仕組みがある・並列の MR がステージングでぶつかる。

- **MR**: B。
  作る・消すのは E2E と別のジョブにし、タグで絞ったロールを使う。
  プールには C を付け、E2E のジョブは権限なしにする
- **夜**: D で 1〜3 本。
  A で古い環境とユーザーを掃除する

### 選ばないほうがよい形

- E を、範囲を絞らずに共有のステージングに置く（合言葉が漏れると、全部のユーザーに届く）
- C のトリガーを、本番と同じ IaC のモジュールに条件付きで入れる（条件の誤りで本番に入る）
- D を全部のテストに使う（上限・遅さ・料金がすぐ効く）
- F だけで済ませ、本物の Cognito を一度も通さない

---

## 5. 予約済みのドメインと宛先

### 分かったこと

[事実](../facts/test-state-and-cleanup.md#1-予約済みのドメインに送ったとき)の要約。

- `example.com`・`.net`・`.org` は Null MX を出している。
  配送は「すぐに失敗する」
- `.test` は DNS に無い（NXDOMAIN）
- SES のバウンス率は「検証していないドメインへのハードバウンス」を数える
- Cognito の既定のメールでは、ハードバウンスしたアドレスは AWS が管理する抑制リストに入る

### 確かめられなかったこと

- SES が Null MX や存在しないドメインへの送信を、ハードバウンスとして記録するか
- それがバウンス率に数えられるか
- Cognito の既定のメールで、バウンスが 1 日 50 通や、自分のアカウントに効くか

### 考え（推測）

- 送る側から見ると、Null MX も NXDOMAIN も恒久の失敗なので、SES はハードバウンスとして扱う可能性が高い。
  予約済みのドメインは自分で検証できないので、数えられる側に入る
- 抑制リストでは防げない。
  テストは毎回違うアドレスを使うので、最初の 1 通は毎回バウンスする
- SES の自動の検証で止めれば、バウンス率には数えない。
  ただし予約済みのドメインを止めるかは書かれておらず、料金も足される。
  これに頼らない
- だから、**メールを送る環境では予約済みのドメインを宛先にしない**

| 宛先 | メールを送らない作り方のとき | メールを送る環境 |
|---|---|---|
| `example.com`・`.test` | 使ってよい | 使わない |
| SES のシミュレーター | 使ってよい | **おすすめ**（自分の SES） |
| 受信箱のドメイン | 使ってよい | 中身を読むときだけ |

- 「メールを送らない作り方」は、`AdminCreateUser` の `SUPPRESS` など、送らないことが書かれている方法だけ。
  C の自動確認は、送らないと書かれていないので「送る」側に数える
- 選び方の詳しい話は [宛先](memory-token-e2e.md#宛先)
- 予約済みのドメインのまま中身を読む案は [Cognito のメールのリンクを E2E で読む](cognito-email-link-e2e.md)

---

## 6. DB の片付け

### トランザクションで戻せない理由

ユニットテストや統合テストは、テストをトランザクションで包み、終わったら戻せる（Rails の既定）。
E2E では次の理由で使えない。

- **アプリが別のプロセスで、自分の接続でコミットする**。
  テスト（Playwright）は、アプリの DB の接続を持たない。
  DatabaseCleaner の README も、アプリとテストが接続を共有しないときはトランザクションが使えないとしている
- **画面の操作は、いくつものリクエストにまたがる**。
  次の画面は、前のリクエストがコミットしたデータを読む
- **Cognito・S3・メール・キューは DB の外にある**。
  Rails のガイドも、トランザクションで戻るのは DB だけで、添付したファイルは消えないと書いている
- **ステージングは共有している**。
  ほかのテストや人と同じ DB を使う

テストがアプリを自分のプロセスの中で動かす作り（Rails の system test など）なら、話は別になる（推測）。
ただし、ブラウザから外のサービスまで通す E2E では、その作りにはならない。

### 4 つの片付け方

| 片付け方 | 合う環境 | 弱いところ |
|---|---|---|
| 持ち主で区切る | どこでも | アプリの作りに左右される |
| 名前の前置きで消す | 共有のステージング | 消す順・ほかの保存先 |
| 使い捨ての DB | PR（Compose） | 作る時間・データ量が本番と違う |
| トランザクション | ユニット・統合 | E2E では使えない |

**持ち主で区切る**（おすすめの土台）

- テストで作るデータを、全部**使い捨てのユーザー**にぶら下げる。
  ユーザーを消せば、データも消える（外部キーの `ON DELETE CASCADE` か、アプリの退会の処理）
- マルチテナントのアプリなら、**実行かワーカーごとにテナント**を作り、テナントごと消す
- 並列で動かしても、ほかのテストのデータが見えない。
  一覧の件数を確かめるテストも安定する
- 退会の処理で消すなら、本番の退会のコードもテストを通る

**名前の前置きで消す**

- ユーザー・テナントの名前を `e2e-<実行 ID>-...` にし、夜に前方一致で探して消す
- 消すのは、**前置きが合い、作って 1 日以上たち、ステージングの DB である**ものだけ。
  動いている実行と、本物の利用者を消さない
- 外部キーの順に消す。
  論理削除のテーブルは、本当に消すかを決める
- DB の外（S3 のファイル・検索の索引・キャッシュ・外部のサービス）も一緒に消す

**使い捨ての DB**

- PR は、Compose か Testcontainers の DB をジョブごとに作って捨てる。
  片付けが要らない
- 共有の DB サーバーで実行ごとに DB を作るなら、PostgreSQL の `CREATE DATABASE ... TEMPLATE` で、シード済みの DB を複製できる。
  複製の間は元の DB にほかの接続があってはいけない。
  DB の単位の権限は複製されない
- 本番と同じデータ量では動かないので、遅さの問題は見つからない（[性能のテスト](nonfunctional-tests.md)で別に見る）

### いつ消すか

- **テストの前に**、そのテストが使う名前のデータを消してから作る。
  Cypress の勧めのとおり、テストの後の片付けは「動く保証が無い」
- **夜に**、取りこぼしをまとめて消す
- テストの後の片付け（`DeleteUser` など）は、あってよいが頼らない
- 夜の片付けで消した数をログに出す。
  急に増えたら、どこかでテストの後の片付けが壊れている（推測）

### 例: 夜に DB の行を消す

```sql
-- 夜の片付け（ステージングの DB だけで動かす）
-- users から外部キーで ON DELETE CASCADE にしてある前提
DELETE FROM users
WHERE email LIKE 'success+e2e-%@simulator.amazonses.com'
  AND created_at < now() - interval '1 day';
```

- `LIKE` の `_` は 1 文字に当たるので、前置きに `_` を使わない（使うなら `\_` で逃がす）
- 受信箱の宛先（D）で作ったユーザーも消すなら、その宛先の形の条件を足す
- アプリに退会の処理があるなら、SQL ではなくアプリのタスク（Rails の rake タスクなど）で、退会と同じ道を通して消す
- A の Lambda と同じ時刻に動かし、Cognito と DB の両方から消す

---

## 7. AI エージェントに任せるとき

- エージェントに書かせてよいもの: フィクスチャの `deleteSelf`、pre sign-up のトリガー、夜の片付けの Lambda と SQL
- 人が決めるもの: どの案を採るか（権限と本番との近さの引き換え）、消す条件（前置き・日数・環境）
- エージェントに渡さないもの: 夜の片付けのロール、テスト用の口の合言葉、受信箱の Standard のキー（[エージェントへの指示](agent-instructions.md)）
- 消す処理のレビューでは、**条件が本番やほかの環境に当たらないか**を人が見る
