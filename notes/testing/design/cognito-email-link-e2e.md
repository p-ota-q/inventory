# Cognito のメールのリンクを E2E で読む

> - **結論**: E2E の環境だけ、カスタム送信者の送り先を VPC の Mailpit に切り替える。
> - **読むとき**: Cognito の登録メールのリンクや SMS のコードを、E2E で読みたいとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

Cognito と Lambda が送る会員登録のメールを、Playwright の E2E でどう受け取り、登録用の URL をどう取り出すかの選択肢を比べる。
電話番号に届く SMS の認証コードの受け取り方も、[10 章](#10-sms-の認証コード)で比べる。
宛先を `example.com` などの予約済みのドメインにしたまま、Runner に S3 を読む権限を付けないことを前提にする。
使えるサブドメインがあり、Runner に読む権限だけを渡せるなら、[会員登録の E2E を実際の AWS で通す](signup-e2e-on-aws.md) のほうが部品が少なく、本物の配送まで確かめられる。

> **考察（推測を含む）**。
> 根拠の事実: [会員登録・初期設定・メールのテスト（事実）](../facts/signup-and-email-testing.md)、[E2E の状態づくりと後片付け（事実）](../facts/test-state-and-cleanup.md)、[認証・認可のある E2E](../facts/e2e-authentication.md)
> 前提の構成: [トークンをメモリに置く SPA の E2E](memory-token-e2e.md)（Cognito・Playwright・GitLab CI。Runner は AWS の EC2）
> 書いた日: 2026-12-20（10 章の SMS は 2026-12-21）

## まとめ

- **予約済みのドメインのまま中身を読むには、Cognito が送る前に横取りするしかない**。
  Cognito が送ると、`example.com` は Null MX で届かず、誰も読めない。
  横取りできるのは**カスタム送信者**（`CustomEmailSender`）だけで、カスタムメッセージは文面しか変えられない
- **おすすめの本命**: E2E の環境だけ、カスタム送信者が環境変数で送り先を **VPC の中の Mailpit** に切り替える。
  Runner は Mailpit の API を Basic 認証で読むだけで、**AWS の権限は要らない**
- **取り出し方**: Mailpit の API で宛先を検索し、本文の HTML を Playwright の空のページに入れて、リンクの文字から `href` を取る。
  URL のオリジンが E2E のアプリと同じかを確かめてから開く
- **パスキーにしても、メールは残る**: 登録時のアドレスの確認・復旧・メールの OTP。
  カスタム送信者はこの 3 つも全部受けるので、受信箱の仕組みはそのまま使える。
  パスキー自体は Playwright の仮想認証器で試す
- **選択肢は 4 群・16 案**: 送り先を自分で決める（A）・Cognito に送らせて受ける（B）・ローカルの代わり（C）・メールを通さない（D）。
  比べた表は [5 章](#5-比べる)
- **SMS も同じ形で受ける**: E2E の環境だけ、`CustomSMSSender` が SMS の本文を Mailpit へ `sms+番号@example.com` 宛てのメールとして送る。
  テストのヘルパーはメールと共通で、番号は米国の架空の枠（555-01XX）を使う（[10 章](#10-sms-の認証コード)）
- **段階**: まず受信箱を読む部品をテストから隠す → カスタム送信者と Mailpit → 夜だけ本物の配送を 1 本 → パスキー。
  どの段階でも、テストは「受信箱からリンクを受け取る」関数しか知らない

関連:

- [会員登録・初期設定・メールのテスト設計](signup-onboarding-email-tests.md)（受信箱の選び方の全体・確認コードの通し方）
- [E2E の状態づくりと後片付け](test-state-and-cleanup.md)（Runner に管理用 API を持たせない案・予約済みのドメイン）
- [トークンをメモリに置く SPA の E2E](memory-token-e2e.md)（フィクスチャ・宛先・CI の権限・パスキー）

---

## 1. 前提と問い

### 前提

- **送る仕組み**: Cognito のユーザープールに Lambda のトリガーを付けて、会員登録のメールを送っている
- **登録用の URL**: メールの中のリンク。
  多くはアプリの画面の URL に、Cognito の確認コードとユーザー名を付けた形（例: `/signup/confirm?u=…&code=…`）
- **E2E**: Playwright。
  GitLab CI の Runner は AWS の EC2 の上にある
- **宛先**: `example.com` などの予約済みのドメインを使いたい（実際には配送できない）
- **権限**: Runner に S3 を読む IAM の権限を付けたくない
- **変わる前提**: 環境はまだ暫定で、ログインをパスキーにするかを検討している

### 2 つの問い

1. **どこで受けるか**: 配送できない宛先のメールを、テストが読める場所にどう置くか
2. **どう取り出すか**: 置かれたメールから、登録用の URL を壊れにくく取り出すにはどうするか

1 つ目は構成の問題で、2 つ目はテストのコードの問題。
2 つ目は 1 つ目の答えにあまり依らないので、[6 章](#6-url-の取り出し方)でまとめて書く。

---

## 2. 道具とトリガー

### Mailpit

- **何か**: SMTP で受けたメールを保存し、Web の画面と REST API で見せる、開発とテスト用のメールサーバー
- **外へは送らない**: 受けたメールは自分の中に置くだけ。
  中継（release）の設定をしない限り、本物の宛先には届かない
- **だから宛先は何でもよい**: `example.com` 宛てでも受け取って保存する。
  逆に、受け取る宛先を `MP_SMTP_ALLOWED_RECIPIENTS` で `example.com` だけに絞れる
- **読み方**: `GET /api/v1/search?query=to:"…"` で探し、`GET /api/v1/message/{ID}` で本文（`Text`・`HTML`）を取る
- **守り方**: 画面と API に Basic 認証（`MP_UI_AUTH_FILE`）。
  既定では認証が無いので、ネットワークに出すなら必ず付ける
- 詳しい事実は [Mailpit の設定と API](../facts/signup-and-email-testing.md#mailpit-の設定と-api)

### カスタムメッセージ

- **できること**: Cognito が送るメールの**件名と本文を差し替える**
- **送るのは Cognito のまま**: 関数は件名と本文を返すだけで、返す値に宛先や送り先のサーバーの項目は無い。
  だから**送り先は変えられない**
- **コードは見えない**: 関数に渡るのはプレースホルダー（`{####}`）。
  本文に置いておくと、Cognito が送る直前に本物のコードに置き換える
- **向いている使い方**: 本文に「アプリの URL ＋ `{####}`」を書いて、登録用の URL にする。
  宛先は Cognito がそのまま送れる、受けられるアドレスにする

### カスタム送信者

- **できること**: プールの**すべてのメール**が関数に回り、**関数が自分で届ける**
- **コードは暗号化されて渡る**: Cognito が KMS のカスタマー管理キーでコードを暗号化して渡す。
  関数が AWS Encryption SDK で復号する
- **送り先は関数が決める**: SES でも、SMTP でも、どこへでも送れる。
  環境変数で、本番は SES、E2E は Mailpit と切り替えられる
- **引き換え**: 全部のメールの文面と送信を自分で持つ。
  サインアップの確認だけでなく、パスワードのリセット・属性の確認・管理者の招待・メールの OTP・乗っ取りの通知まで、8 種類の `triggerSource` を扱う
- **設定**: `LambdaConfig` の `CustomEmailSender`（`LambdaVersion` は `V1_0`）と `KMSKeyID`。
  事実は [カスタムメッセージとカスタム送信者](../facts/signup-and-email-testing.md#カスタムメッセージとカスタム送信者)

### 違いを並べる

| | カスタムメッセージ | カスタム送信者 |
|---|---|---|
| 変えられる | 件名・本文 | 届け方すべて |
| 送る人 | Cognito | 自分の関数 |
| 送り先を変える | できない | できる |
| コード | `{####}` のまま | 復号して使う |
| 追加の部品 | なし | KMS の鍵・暗号の SDK |
| 予約済みのドメイン | 読めない | 読める |

```mermaid
flowchart TB
  subgraph CM["カスタムメッセージ"]
    direction TB
    C1["Cognito"] -->|"文面を<br/>問い合わせる"| C2["Lambda"]
    C2 -->|"件名と本文"| C1
    C1 -->|"Cognito が送る"| C3["宛先のアドレス<br/>（変えられない）"]
  end
  subgraph CS["カスタム送信者"]
    direction TB
    S1["Cognito"] -->|"暗号化した<br/>コード"| S2["Lambda"]
    S2 -->|"本番"| S3["SES"]
    S2 -->|"E2E"| S4["Mailpit"]
  end
  CM ~~~ CS
```

---

## 3. 予約済みのドメインで決まること

`example.com` に Cognito が送ると、どうなるか。

- `example.com` は Null MX を出しているので、配送はすぐに失敗する
- 既定のメールなら、AWS アカウント全体の 1 日 50 通を使う
- 自分の SES なら、バウンスとして数えられるおそれがある（公式には書かれていない）
- どちらにしても、**メールの中身はどこにも残らない**

詳しくは [予約済みのドメインと宛先](test-state-and-cleanup.md#5-予約済みのドメインと宛先)。

だから、選べる道は 3 つに分かれる。

```mermaid
flowchart TB
  Q{"宛先を<br/>example.com の<br/>ままにするか"}
  Q -->|"はい"| A["送る前に横取りする<br/>（A 群: カスタム送信者）"]
  Q -->|"はい"| D["メールを通さない<br/>（D 群）"]
  Q -->|"いいえ"| B["受けられる宛先にして<br/>Cognito に送らせる<br/>（B 群）"]
  A --> R["Runner は<br/>API で読む"]
  B --> R
  C["PR・手元だけ<br/>（C 群: ローカルの代わり）"] --> R
```

- **A 群**: 宛先は `example.com` のまま。
  Cognito ではなく自分の関数が送るので、送り先を Mailpit などに変えられる
- **B 群**: 宛先を自分で受けられるドメインか、受信箱のサービスにする。
  `example.com` の希望は諦めるが、Cognito の配送の設定まで確かめられる
- **C 群**: Cognito そのものを手元の代わりに替える。
  PR の E2E 向け
- **D 群**: 確認のメールを使わずに先へ進む。
  URL の取り出しは確かめられない

---

## 4. 選択肢

各案を同じ順で書く。

- **作るもの**: 足す部品と設定
- **結果**: テストから見て何が起きるか
- **長所・短所**
- **Runner の IAM**: Runner の EC2 のロールか、CI のジョブが借りるロールに要る権限
- **パスキーにしたら**: ログインをパスキーにしたときの影響

### A1. 送信者 → VPC の Mailpit

いちばんのおすすめ。

**作るもの**

- E2E 用のユーザープールに、カスタム送信者の Lambda と KMS の鍵を付ける
- Lambda に環境変数 `MAIL_TRANSPORT`（`ses` か `smtp`）と `SMTP_HOST` を持たせる
- Mailpit を、VPC のプライベートサブネットに置く（ECS の Fargate か、小さな EC2）
- Lambda を同じ VPC につなぎ、Mailpit の SMTP（`1025`）へ届くようにする
- Runner のセキュリティグループから、Mailpit の HTTP（`8025`）へ届くようにする

**結果**

- テストは `e2e-…@example.com` で登録する
- Lambda がコードを復号して登録用の URL を作り、Mailpit に SMTP で送る
- Playwright は Mailpit の API で宛先を検索し、URL を取り出して開く

```mermaid
sequenceDiagram
  participant P as Playwright（Runner）
  participant A as アプリ
  participant C as Cognito
  participant L as 送信者の Lambda
  participant M as Mailpit（VPC）
  P->>A: 画面で登録（e2e-…@example.com）
  A->>C: SignUp
  C->>L: CustomEmailSender_SignUp（暗号化したコード）
  L->>L: KMS で復号し、URL を作る
  L->>M: SMTP で送る
  P->>M: 宛先で検索（Basic 認証）
  M-->>P: 本文の HTML
  P->>A: 登録用の URL を開く
  A->>C: ConfirmSignUp（コード）
```

**長所**

- 宛先を `example.com` のままにでき、バウンスも送信の上限も気にしなくてよい
- Runner は AWS の権限を持たない。
  持つのは Mailpit の Basic 認証の合言葉だけ
- 本番と同じ関数・同じ文面のテンプレートを通る。
  違うのは最後の送り先だけ
- 人も Mailpit の画面で、届いたメールを目で見られる

**短所**

- **作る量が大きい**: KMS の鍵・暗号の SDK・8 種類の `triggerSource` の文面と送信を、本番の分まで自分で持つ
- 本番でも同じ関数で送ることになる。
  E2E のためだけに入れるなら、作る量に見合うかを考える
- Lambda を VPC につなぐと、インターネットへ出られなくなる（Lambda の文書）。
  SES や KMS へ出るには、NAT ゲートウェイか VPC エンドポイントが要る（エンドポイントで足りるかは試して確かめる）
- Mailpit を動かし続ける費用と、更新の手間がかかる
- 本物の配送（SES の送信元の検証・迷惑メールの判定）は確かめられない

**Runner の IAM**: 要らない。

**パスキーにしたら**: そのまま使える。
登録時の確認・復旧・メールの OTP も、全部この関数を通る（`_SignUp`・`_ForgotPassword`・`_Authentication`）。

### A2. 送信者 → Runner の上の Mailpit

**作るもの**

- A1 と同じ Lambda
- Mailpit を、Runner の EC2 の上でコンテナとして動かす（GitLab CI の `services:` か、常駐のコンテナ）
- Lambda のセキュリティグループから、Runner の EC2 の SMTP の口へ届くようにする

**結果**: Playwright は `localhost` か CI のサービス名で Mailpit を読む。

**長所**

- Mailpit のための別のサーバーが要らない
- ジョブごとに Mailpit を作り直せば、前の実行のメールが残らない

**短所**

- Lambda が「どの Runner に送るか」を知る必要がある。
  Runner が複数台・自動で増減するなら、送り先が決まらない
- `services:` のコンテナの口を EC2 の外へ出すのは、Runner の設定に依る。
  Runner をほかのジョブと共有しているなら、ほかのジョブからも読める
- Runner の EC2 に、外から届く口が増える

**Runner の IAM**: 要らない。

**パスキーにしたら**: A1 と同じ。

Runner が 1 台で固定のうちの、つなぎの案。

### A3. 送信者 → Mailpit の HTTP

**作るもの**

- A1 と同じだが、Lambda から SMTP ではなく Mailpit の `POST /api/v1/send` で入れる
- 送る API には、画面と別の認証を付けられる（`MP_SEND_API_AUTH_FILE`）

**結果**: テストから見ると A1 と同じ。

**長所**

- Lambda に SMTP のライブラリが要らない（HTTP だけ）
- 送る用と読む用で、合言葉を分けられる

**短所**

- 本番の送り方（SES）とも SMTP とも違う経路になり、MIME を組み立てる部分を確かめられない
- Mailpit の独自の API に依る

**Runner の IAM**: 要らない。

**パスキーにしたら**: A1 と同じ。

### A4. 送信者 → 表 ＋ 読み取り API

メールを作らず、URL だけを保存する。

**作るもの**

- カスタム送信者の Lambda が、E2E の環境ではメールを送らず、宛先と URL（または件名と本文）を DynamoDB の表に書く
- 表は TTL で 1 日で消す
- テスト専用の読み取り API（API Gateway ＋ Lambda）を作り、宛先で引けるようにする。
  API キーか、合言葉のヘッダーで守る

**結果**: Playwright は読み取り API に宛先を渡し、URL を受け取る。

**長所**

- メールサーバーを動かさなくてよい（サーバーレスだけで済む）
- Runner は API キーだけを持つ
- 並列のテストでも、宛先のキーで引くので混ざらない

**短所**

- **メールの形（MIME・HTML・文字コード）を確かめない**。
  本文を保存しても、メールソフトで読める形かは分からない
- テスト専用の API を、環境ごとに作って守る手間がある。
  本番に作らないことを確かめる
- 読み取り API の Lambda には表を読む権限が要る（権限は Runner からアプリの側へ移る）

**Runner の IAM**: 要らない（API キーだけ）。

**パスキーにしたら**: そのまま使える。
OTP のコードも同じ表に入れられる。

### A5. 送信者 → SES と Mailpit に両方

本物の送信と、読める写しを同時に作る。

**作るもの**

- カスタム送信者の Lambda が、E2E の環境では 2 つに送る
- 1 つは SES で、宛先を SES のメールボックスシミュレーター（`success+…@simulator.amazonses.com`）に書き換える
- もう 1 つは、元の宛先（`example.com`）のまま Mailpit へ

**結果**: テストは Mailpit から読む。
SES の送信が失敗すれば、Lambda のエラーとして見える。

**長所**

- SES の送信元の検証・権限・サンドボックスの設定まで、本番に近い経路を通る
- シミュレーターへの送信は、送信の上限にもバウンス率にも数えない（料金はかかる）

**短所**

- 送り先の書き換えという、本番に無い分岐が増える
- SES に送れたかは分かっても、届いた中身は SES 側では読めない（読むのは Mailpit の写し）
- A1 より作る量が増える

**Runner の IAM**: 要らない。

**パスキーにしたら**: A1 と同じ。

### A6. 送信者 → 外部の横取り SMTP

**作るもの**

- A1 の送り先を、Mailtrap Email Sandbox のような**送信を横取りするサービス**の SMTP にする
- Runner は、そのサービスの API でメールを読む

**結果**: テストから見ると A1 と同じで、Mailpit の代わりが外部にある。

**長所**

- Mailpit を自分で動かさなくてよい
- Lambda を VPC につながなくてよい（外の SMTP へ出る道は要る）

**短所**

- 契約と費用がかかる。
  テストのメール（コード・URL）が外部に出る
- 読む API の形は、サービスごとに違う（Mailtrap の API はこの日に確かめられなかった）

**Runner の IAM**: 要らない（サービスの API キーだけ）。

**パスキーにしたら**: A1 と同じ。

### B1. SES 受信 → S3 → 読み取り API

既存の「SES の受信 → S3」を、Runner に S3 の権限を付けずに使う形。

**作るもの**

- テスト用のサブドメイン（例: `e2e-mail.<自分のドメイン>`）の MX を SES の受信に向ける
- 受信ルールで S3 に置き、バケットはライフサイクルで 1 日で消す
- テスト専用の読み取り API（API Gateway ＋ Lambda）を作り、Lambda が S3 を読んで、宛先で探して本文を返す

**結果**: Cognito が本物のメールを送り、テストは読み取り API から本文を受け取る。

**長所**

- **本物の配送**を通る。
  Cognito のメールの設定・SES の送信元・迷惑メールの判定まで確かめられる
- カスタム送信者が要らない（カスタムメッセージのままでよい）
- Runner は API キーだけで、S3 の権限は読み取り API の Lambda が持つ

**短所**

- 宛先が `example.com` ではなくなる（前提の希望から外れる）
- ドメインの MX・受信ルール・バケット・API と、部品が多い
- 届くまで数秒〜かかり、遅い。
  Cognito の既定のメールなら 1 日 50 通の上限を使う
- SES の受信は、使えるリージョンが決まっている（東京は使える）

**Runner の IAM**: 要らない（API キーだけ）。

**パスキーにしたら**: そのまま使える。

### B2. SES 受信 → SNS → 表

S3 を使わない受け方。

**作るもの**

- B1 と同じく、テスト用のサブドメインで SES の受信を受ける
- 受信ルールのアクションを **SNS** にする。
  SNS の通知に、メールの全文が入る（150 KB まで）
- SNS から Lambda を呼び、宛先と本文を DynamoDB に書く。
  あとは A4 と同じ読み取り API

**結果**: テストから見ると B1 と同じ。

**長所**

- S3 のバケットが要らない
- 確認のメールは小さいので、150 KB の上限にまずかからない

**短所**

- 150 KB を超えたメールはバウンスになる（画像を埋め込んだ HTML のメールなど）
- B1 と同じく、宛先が `example.com` ではない・部品が多い・遅い

**Runner の IAM**: 要らない（API キーだけ）。

**パスキーにしたら**: そのまま使える。

### B3. SES 受信 → Mailpit に入れる

本物の配送と、Mailpit の読みやすさを両方取る。

**作るもの**

- B1 か B2 の受け方で受けたメールを、Lambda が VPC の Mailpit へ SMTP で送り直す
- テストは A1 と同じく Mailpit を読む

**結果**: テストのコードは A1 と同じまま、届く経路だけが本物になる。

**長所**

- A 群から B 群へ移っても、**テストのコードが変わらない**
- 本物の配送を確かめつつ、人も Mailpit の画面で見られる

**短所**

- 部品がいちばん多い（受信・Lambda・Mailpit）
- 宛先が `example.com` ではない

**Runner の IAM**: 要らない。

**パスキーにしたら**: そのまま使える。

### B4. 受信箱のサービス

**作るもの**

- 宛先を、Mailosaur・MailSlurp・testmail.app などの受信箱のアドレスにする
- Runner は、受信箱を 1 つに限った API キーで読む

**結果**: Cognito が本物のメールを送り、テストはサービスの API で読む。

**長所**

- **すぐ始められる**。
  自分で動かす部品が無い
- 本物の配送を通る
- 待つ関数や本文の解析が、サービスの SDK にそろっている

**短所**

- 宛先が `example.com` ではない
- 契約と費用がかかる（料金は [受信箱のサービスの API キー](../facts/test-state-and-cleanup.md#8-受信箱のサービスの-api-キー)）。
  テストのメールが外部に出る
- 送る側と受ける側の両方の上限にかかる

**Runner の IAM**: 要らない（サービスの API キーだけ）。

**パスキーにしたら**: そのまま使える。

### B5. 本物のメールボックス

**作るもの**: テスト用のメールアカウント（Gmail など）を作り、IMAP かそのサービスの API で読む。

**結果**: Cognito が本物のメールを送り、テストはメールボックスを読む。

**長所**: 契約が要らないことがある。

**短所**

- 多要素認証・サインインの制限・利用規約で、自動で読むのが壊れやすい
- 受信箱が 1 つなので、並列のテストのメールが混ざる。
  `+` のサブアドレスで分けられるかは、そのサービスに依る
- 個人のアカウントを CI に使うと、持ち主が抜けたときに止まる

**Runner の IAM**: 要らない（メールの資格情報を持つ）。

**パスキーにしたら**: そのまま使える。

おすすめしない。
挙げたのは、ほかが使えないときの最後の手として。

### C1. LocalStack

**作るもの**

- PR の E2E では、Compose の中で LocalStack を Cognito と SES の代わりに動かす
- 送ったメールは、LocalStack の `/_aws/ses` で読む

**結果**: AWS に触れずに、登録から URL を開くまでを通す。

**長所**

- 速く、AWS の上限にも料金にも数えない
- Runner は AWS の権限が要らない

**短所**

- LocalStack は、使うのに認証トークンが要る（2026-03〜）。
  Cognito は有料のプラン
- トリガーの再現は一部で、カスタム送信者まで本物どおりに動くかは試して確かめる必要がある
- 本物の Cognito の設定のずれは見つからない

**Runner の IAM**: 要らない。

**パスキーにしたら**: パスキー（WebAuthn）の Cognito の API を LocalStack がどこまで再現するかは、確かめていない。
パスキーの E2E は本物のプールで行うことになりそう。

### C2. cognito-local ＋ Mailpit

**作るもの**

- PR の E2E では、cognito-local を Cognito の代わりに、Mailpit をメールの受け手に置く
- cognito-local は確認コードを環境変数 `CODE` で固定できる

**結果**: コードが固定なので、URL をテストの側で組み立てることもできる。

**長所**

- 無料で、速い
- Runner は AWS の権限が要らない

**短所**

- cognito-local は `USER_PASSWORD_AUTH` だけで、SRP やパスキーは使えない
- 本物との差が大きい。
  main の後に本物のプールで通す前提

**Runner の IAM**: 要らない。

**パスキーにしたら**: パスキーのログインは試せない。
登録のメールの部分だけに使う。

### D1. 管理用 API で確認

**作るもの**: 画面で登録した後、`AdminConfirmSignUp` で確認済みにする。

**結果**: メールを読まずに、ログインの後の画面へ進む。

**長所**: 速く、安定する。

**短所**

- 登録用の URL を開く流れを確かめない
- Runner（か CI のジョブが借りるロール）に Cognito の管理用の権限が要る

**Runner の IAM**: **要る**（`cognito-idp:AdminConfirmSignUp`）。

**パスキーにしたら**: 確認の後、パスキーを登録する流れに変わるだけ。

### D2. pre sign-up で自動確認

**作るもの**: E2E のプールにだけ pre sign-up のトリガーを付け、決めた前置きの宛先を自動で確認済みにする。

**結果**: 登録の直後にログインできる。
コードの画面も、確認のメールも通らない。

**長所**

- Runner に権限が要らない
- 作るのは小さな Lambda だけ

**短所**

- 画面の流れが本番と変わる
- 確認のメールが送られないとは書かれていない（宛先は送っても困らないものにする）

**Runner の IAM**: 要らない。

**パスキーにしたら**: そのまま使える。
ほかの E2E の「ログイン済みのユーザー」を作る用途に向く。

詳しくは [テスト用のプールだけ自動確認](test-state-and-cleanup.md#c-テスト用のプールだけ自動確認)。

### D3. アプリのテスト用の口

**作るもの**: E2E の環境のアプリにだけ、「この宛先の最新の登録用 URL を返す」口を作る。
カスタム送信者か、アプリの側で URL を覚えておく。

**結果**: Playwright は口から URL を受け取る。

**長所**: アプリのモデルと一緒に、データの用意と片付けもまとめられる。

**短所**

- 本番に口が残る危険がある。
  本番で 404 になることをデプロイの後に確かめる
- A4 とほぼ同じで、置き場所がアプリの中に変わるだけ

**Runner の IAM**: 要らない（口の合言葉だけ）。

**パスキーにしたら**: そのまま使える。

### D4. ログに出して読む

**作るもの**: カスタム送信者が、E2E の環境では URL を CloudWatch Logs に書く。
Runner はログを検索して読む。

**結果**: 動くが、おすすめしない。

**短所**

- Runner に `logs:FilterLogEvents` などの権限が要る（S3 を避けた意味が薄れる）
- コードや URL がログに残り、ログを読める人がみな登録を乗っ取れる
- ログが届くまでの遅れで、テストが不安定になる

**Runner の IAM**: **要る**。

**パスキーにしたら**: そのまま使えるが、OTP までログに出ることになる。

---

## 5. 比べる

記号: ◎ とても良い、○ 良い、△ 気になる、× 合わない。

| 案 | 宛先 example | Runner IAM | 本物らしさ | 作る量 | 速さ |
|---|---|---|---|---|---|
| A1 VPC の Mailpit | ◎ | 不要 | ○ | 大 | ◎ |
| A2 Runner の Mailpit | ◎ | 不要 | ○ | 大 | ◎ |
| A3 Mailpit の HTTP | ◎ | 不要 | △ | 大 | ◎ |
| A4 表と API | ◎ | 不要 | △ | 大 | ◎ |
| A5 SES と Mailpit | ◎ | 不要 | ◎ | 特大 | ◎ |
| A6 外部の横取り | ◎ | 不要 | ○ | 大 | ○ |
| B1 受信と S3 | × | 不要 | ◎ | 大 | △ |
| B2 受信と SNS | × | 不要 | ◎ | 大 | △ |
| B3 受信と Mailpit | × | 不要 | ◎ | 特大 | △ |
| B4 受信箱のサービス | × | 不要 | ◎ | 小 | △ |
| B5 本物のメールボックス | × | 不要 | ◎ | 小 | × |
| C1 LocalStack | ◎ | 不要 | △ | 中 | ◎ |
| C2 cognito-local | ◎ | 不要 | × | 中 | ◎ |
| D1 管理用 API | ◎ | 要る | × | 小 | ◎ |
| D2 自動確認 | ◎ | 不要 | × | 小 | ◎ |
| D3 テスト用の口 | ◎ | 不要 | △ | 中 | ◎ |
| D4 ログ | ◎ | 要る | △ | 小 | △ |

- 「本物らしさ」は、本番の配送の経路にどれだけ近いか。
  A 群は「送るところまで本番と同じ関数」、B 群は「届くところまで本物」
- 「作る量」の大は、カスタム送信者を入れることでほぼ決まる。
  カスタム送信者を本番でも使うと決めたなら、A 群の追加はそれぞれ小〜中になる
- 外部のサービスにテストのメールが出るのは、A6 と B4（B5 も使うサービスによる）

### 本物らしさで見えるもの

| 見つけたいもの | A 群 | B 群 |
|---|---|---|
| 文面・URL の誤り | 見える | 見える |
| コードの扱いの誤り | 見える | 見える |
| SES の送信元・権限 | A5 だけ | 見える |
| 迷惑メールの判定 | 見えない | 一部 |
| Cognito のメール設定 | 見えない | 見える |

---

## 6. URL の取り出し方

### 受信箱を隠す

テストは「宛先を渡すと、登録用の URL が返る」関数だけを知る。
受信箱が Mailpit か、読み取り API か、受信箱のサービスかは、その関数の中に閉じ込める。
こうしておくと、A1 から B3 へ移っても、パスキーにしても、テストは変わらない。

```ts
// tests/e2e/support/inbox.ts
export interface Inbox {
  // 宛先に届いた、条件に合う最新のメールの本文を、届くまで待って返す
  waitForMail(to: string, opts?: { subject?: string; timeoutMs?: number }): Promise<Mail>;
  // テストの後片付け（宛先のメールを消す）
  clear(to: string): Promise<void>;
}

export type Mail = { subject: string; text: string; html: string };
```

### Mailpit から読む

```ts
// tests/e2e/support/mailpit-inbox.ts
import type { Inbox, Mail } from './inbox';

const BASE = process.env.MAILPIT_URL!; // 例: http://mailpit.e2e.internal:8025
const AUTH = 'Basic ' + Buffer.from(
  `${process.env.MAILPIT_USER}:${process.env.MAILPIT_PASSWORD}`,
).toString('base64');

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { Authorization: AUTH },
  });
  if (!res.ok) throw new Error(`Mailpit が ${res.status} を返した: ${path}`);
  return (await res.json()) as T;
}

export const mailpitInbox: Inbox = {
  async waitForMail(to, opts = {}) {
    const query = encodeURIComponent(
      `to:"${to}"` + (opts.subject ? ` subject:"${opts.subject}"` : ''),
    );
    const deadline = Date.now() + (opts.timeoutMs ?? 30_000);
    while (Date.now() < deadline) {
      const list = await api<{ messages: { ID: string }[] }>(
        `/api/v1/search?query=${query}&limit=1`,
      );
      if (list.messages.length > 0) {
        const m = await api<{ Subject: string; Text: string; HTML: string }>(
          `/api/v1/message/${list.messages[0].ID}`,
        );
        return { subject: m.Subject, text: m.Text, html: m.HTML } satisfies Mail;
      }
      await new Promise((r) => setTimeout(r, 1_000));
    }
    throw new Error(`メールが届かない: ${to}`);
  },
  async clear(to) {
    const query = encodeURIComponent(`to:"${to}"`);
    await fetch(`${BASE}/api/v1/search?query=${query}`, {
      method: 'DELETE',
      headers: { Authorization: AUTH },
    });
  },
};
```

- 検索の結果は新しい順に返る前提で、`limit=1` にしている。
  宛先はテストごとに違うので、ほかのテストのメールは混ざらない
- 「再送」を試すテストでは、件名か本文の違いで 2 通目を見分ける

### リンクを取り出す

正規表現で本文から URL を探すより、**HTML を空のページに入れて、リンクの文字で探す**ほうが壊れにくい。
利用者が見るリンクの文字（「登録を続ける」など）まで一緒に確かめられる。

```ts
// tests/e2e/support/signup-link.ts
import { expect, type BrowserContext } from '@playwright/test';
import type { Mail } from './inbox';

export async function signupLinkFrom(
  context: BrowserContext,
  mail: Mail,
  appBaseUrl: string,
): Promise<string> {
  const page = await context.newPage();
  try {
    // メールの HTML をそのまま表示する（外部の画像は読みに行かせない）
    await page.route('**/*', (route) => route.abort());
    await page.setContent(mail.html);
    const href = await page
      .getByRole('link', { name: '登録を続ける' })
      .getAttribute('href');
    expect(href, 'メールに登録のリンクが無い').toBeTruthy();

    // 別の環境の URL を開かないように、オリジンを確かめる
    const url = new URL(href!);
    expect(url.origin).toBe(new URL(appBaseUrl).origin);
    expect(url.searchParams.get('code')).toMatch(/^\d{6}$/);
    return url.toString();
  } finally {
    await page.close();
  }
}
```

- `page.route` で全部の通信を止めてから `setContent` する。
  メールの中の画像や追跡のリンクを、テストが読みに行かない
- **オリジンを確かめる**: ステージングの文面に本番の URL が入っている、という誤りをここで見つける
- テキストだけのメールなら、`mail.text` から `new URL()` で読める行を探し、同じ確かめをする
- コードの形（6 桁の数字）は、Cognito の既定の確認コードに合わせた例。
  リンクの形はアプリの作りに合わせる

### テストの中での使い方

```ts
// tests/e2e/signup.spec.ts（抜粋）
test('メールのリンクで会員登録を終える', async ({ page, context }) => {
  const email = `e2e-${process.env.CI_PIPELINE_ID}-${crypto.randomUUID()}@example.com`;
  await page.goto('/signup');
  // …画面で入力して送る…

  const mail = await inbox.waitForMail(email, { subject: '会員登録' });
  const url = await signupLinkFrom(context, mail, process.env.APP_BASE_URL!);
  await page.goto(url);
  await expect(page.getByRole('heading', { name: '登録が完了しました' })).toBeVisible();
});
```

### 気をつけること

- **トレースに URL が残る**: URL のコードは、期限内なら登録を進める鍵。
  トレースとレポートは短く消し、見る人を絞る（[トレースとレポート](memory-token-e2e.md#8-トレースとレポート)）
- **Mailpit の合言葉は CI の変数に**: マスクと保護を付ける。
  MR のジョブに渡すかは、Runner を分けるかと合わせて決める
- **待ち時間は上限を決める**: 30 秒を超えて届かないなら、遅いのではなく壊れていると考える
- **Mailpit のリンクの確認は E2E の URL には効かない**: 既定で内部のネットワークへのリクエストを止める。
  外すと SSRF の穴になるので、テストでは自分で URL を開いて確かめる

---

## 7. Mailpit を VPC に置く

A1・A3・A5・B3 で使う置き方の例。

```mermaid
flowchart TB
  subgraph VPC["VPC（プライベートサブネット）"]
    L["送信者の Lambda"]
    M["Mailpit<br/>（ECS の Fargate）"]
    R["GitLab Runner<br/>（EC2）"]
  end
  C["Cognito"] -->|"呼ぶ"| L
  L -->|"SMTP 1025"| M
  R -->|"HTTP 8025<br/>Basic 認証"| M
```

### 置き方

- **ECS の Fargate に 1 タスク**: 状態を持たない使い捨てでよい。
  再起動で消えても、テストのメールなので困らない
- **名前で引けるようにする**: タスクの IP は変わるので、Cloud Map（サービスディスカバリー）か内部の NLB で、決まった名前を付ける
- **セキュリティグループ**: SMTP は送信者の Lambda のグループからだけ、HTTP は Runner のグループからだけ
- **インターネットに出さない**: 公開のロードバランサーに付けない

### Mailpit の設定

```yaml
# Mailpit のタスクの環境変数（例）
MP_UI_AUTH_FILE: /run/secrets/mailpit-ui        # 画面と API の Basic 認証
MP_ALLOWED_HOSTS: mailpit.e2e.internal:8025     # Host ヘッダーを絞る
MP_SMTP_ALLOWED_RECIPIENTS: '@example\.com$'    # example.com 宛てだけ受ける
MP_MAX_AGE: 1d                                  # 1 日で消す
MP_MAX_MESSAGES: '2000'                         # 並列のテストで溢れない数
MP_DISABLE_VERSION_CHECK: 'true'                # 外へ確かめに行かない
```

- Basic 認証の合言葉は Secrets Manager などから、タスクに渡す
- SMTP の認証も付けるなら、TLS（STARTTLS）とセットにする。
  VPC の中でセキュリティグループで絞るなら、SMTP の認証は省いてもよい
- イメージは版を固定する。
  v1.34.1 と v1.35.1 にセキュリティの修正があるので、v1.35.1 以上にする

### 送信者の Lambda の切り替え

カスタム送信者の中で、最後に送るところだけを環境変数で切り替える。
下は形を示す下書きで、試していない。

```ts
// infra/custom-email-sender/handler.ts（下書き）
import { buildClient, CommitmentPolicy, KmsKeyringNode } from '@aws-crypto/client-node';
import type { CustomEmailSenderTriggerHandler } from 'aws-lambda';
import { sendWithSes, sendWithSmtp } from './transports';
import { render } from './templates';

const { decrypt } = buildClient(CommitmentPolicy.REQUIRE_ENCRYPT_ALLOW_DECRYPT);
const keyring = new KmsKeyringNode({ keyIds: [process.env.KEY_ARN!] });

const TRANSPORT = process.env.MAIL_TRANSPORT ?? 'ses';    // ses | smtp
const STAGE = process.env.STAGE!;                          // prod | stg | e2e
const TEST_DOMAINS = ['example.com'];

// 本番で SMTP に切り替わっていたら、起動の時点で止める
if (STAGE === 'prod' && TRANSPORT !== 'ses') {
  throw new Error('本番は SES でしか送らない');
}

export const handler: CustomEmailSenderTriggerHandler = async (event) => {
  const to = event.request.userAttributes.email;
  const code = event.request.code
    ? (await decrypt(keyring, Buffer.from(event.request.code, 'base64')))
        .plaintext.toString()
    : null;
  const mail = render(event.triggerSource, { to, code, user: event.userName });

  if (TRANSPORT === 'smtp') {
    // テストの宛先以外は、Mailpit にも送らない
    const domain = to.split('@')[1]?.toLowerCase();
    if (!domain || !TEST_DOMAINS.includes(domain)) {
      throw new Error(`テストの宛先ではない: ${domain}`);
    }
    await sendWithSmtp(process.env.SMTP_HOST!, mail);
  } else {
    await sendWithSes(mail);
  }
  // カスタム送信者は event を返すだけでよい（送るのは関数の仕事）
};
```

- **守りを 3 重にする**: 本番は起動時に止める・SMTP のときは宛先のドメインを確かめる・Mailpit の側でも宛先を絞る
- `render` は `triggerSource` ごとの文面を返す。
  知らない `triggerSource` が来たら、黙って捨てずにエラーにする（メールが届かない事故を隠さない）
- `ClientMetadata` で送り先を決めない。
  Cognito は値を検証しないので、誰でも本番で `smtp` を指定できてしまう

---

## 8. パスキーにしたら

### メールが残る場面

パスキーにしても、メールは次の 3 つで残る。

| 場面 | Cognito の動き | 送信者の種類 |
|---|---|---|
| 登録時の確認 | アドレスにコードを送る | `_SignUp` |
| 復旧 | リセットのコードを送る | `_ForgotPassword` |
| メールの OTP | サインインのコード | `_Authentication` |

- **登録時の確認**: パスキーは、サインインしてからアクセストークンで登録する。
  だから最初のサインインの手段（パスワードかメールの OTP）と、アドレスの確認は残る
- **パスワードなしの登録**: メールの OTP でサインインできるプールなら、`SignUp` でパスワードを省ける。
  `SignUp` の `Session` を `ConfirmSignUp` に渡し、その応答の `Session` で `InitiateAuth`（`USER_AUTH`）を呼ぶと、コードを入れ直さずにサインインできる。
  続けてパスキーを登録できる
- **復旧**: パスキーを入れた端末を失くしたとき、メールで戻れるようにするなら、復旧のメールのテストが要る。
  パスワードが無いユーザーの復旧をどう作るか（メールの OTP でサインインしてパスキーを登録し直す、など）は、設計で決める
- **メールの OTP**: Essentials 以上の機能プランで使える。
  サインインの OTP も MFA も、自分の SES で送る設定が要る（カスタム送信者だけで足りるかは試して確かめる）

```mermaid
flowchart TB
  S["画面で登録<br/>（パスワードなし）"] --> V["確認のメール<br/>受信箱から読む"]
  V --> I["確認と同時に<br/>サインイン"]
  I --> P["パスキーを登録<br/>（仮想認証器）"]
  P --> O["ログアウト"]
  O --> L["パスキーでログイン"]
  L --> H["ホーム"]
```

### パスキーの E2E

- **Playwright の仮想認証器**（`browserContext.credentials`、v1.61〜）で、実物の鍵なしに登録とログインを試せる。
  ページが WebAuthn に触れる前に `install()` を呼ぶ
- 登録したパスキーは取り出して別のテストに入れられ、v1.62 からは `storageState` に一緒に保存できる
- RP ID は、テストで開く URL のドメインに合わせる
- 事実は [パスキー（WebAuthn）](../facts/e2e-authentication.md#10-パスキーwebauthn)、フィクスチャの変え方は [パスキーにしたら](memory-token-e2e.md#11-パスキーにしたら)

### 案ごとの影響

- **A 群**: カスタム送信者は `_Authentication` も受けるので、OTP のメールも同じ受信箱に届く。
  `render` に OTP の文面を足すだけ
- **B 群**: Cognito が OTP のメールも送るので、受け方は変わらない
- **C 群**: パスキーの Cognito の API の再現は期待しにくい。
  パスキーの E2E は本物のプールで行う
- **D 群**: 確認を飛ばしても、パスキーの登録とログインは画面で試せる。
  ほかのテストの「ログイン済みのユーザー」を作る用途に向く

パスキーにするかどうかで、受信箱の選び方はほとんど変わらない。
変わるのは「メールの種類が増える」ことと「パスワードの入力がトレースに残らなくなる」こと。

---

## 9. 段階的な進め方

```mermaid
flowchart TB
  S0["0. 受信箱を<br/>関数に隠す"]
  S1["1. カスタム送信者<br/>＋ VPC の Mailpit"]
  S2["2. 夜だけ<br/>本物の配送 1 本"]
  S3["3. パスキーと<br/>メールの OTP"]
  S0 --> S1 --> S2 --> S3
```

### 0. 今すぐ

- テストのコードに `Inbox` と `signupLinkFrom` の形を入れる
- 中身は仮でよい。
  PR の E2E は今の方法（管理用 API か自動確認）のまま進める
- 登録用の URL の形（パス・パラメーター・リンクの文字）を決め、メールの文面のテストで確かめる

### 1. 環境が固まってきたら

- E2E のプールにカスタム送信者を付け、`MAIL_TRANSPORT=smtp` で VPC の Mailpit へ送る（A1）
- `Inbox` の中身を Mailpit にする。
  会員登録の E2E 1 本を、本物のリンクで通す
- カスタム送信者を本番でも使うかを、ここで決める。
  使わないなら、E2E のプールだけの部品になる（本番と違う部品を持つことになる）

### 2. 本番の配送も確かめたくなったら

- 夜だけ、本物の配送を 1 本流す
- 候補は A5（SES のシミュレーターに送り、写しを Mailpit に）か、B3・B4（受けられるドメインで受ける）
- B3 にすると、テストのコードは 1 のまま変わらない

### 3. パスキーにすると決めたら

- `render` に OTP とリセットの文面を足し、受信箱のテストを 1 本ずつ足す
- フィクスチャを「登録 → 確認 → パスキーの登録 → パスキーでログイン」に変える。
  テストの本体は変えない

### 決めずに置いておくこと

環境が暫定のうちは、次のことを先に決めない。

- カスタム送信者を本番で使うか（1 の時点で決める）
- 本物の配送を、自分のドメインで受けるか外部のサービスにするか（2 の時点で決める）
- パスワードを残すか、パスワードなしにするか（3 の時点で決める）
- SMS を本番で使うか（使うと決めるまで、SMS は E2E のプールの `CustomSMSSender` だけで試す）

---

## 10. SMS の認証コード

電話番号で登録・確認・サインインするなら、Cognito は SMS でコードを送る。
SMS もメールと同じく、**送る前に横取りする**のが軸になる。
2026-12-21 に公式の文書と API の定義で調べた。
出典は各節の終わりと [出典の一覧](#出典の一覧) にまとめた。

### SMS で増える前提

- **SMS を送る場面**: 電話番号での登録の確認・属性の確認・パスワードの再設定・管理者の招待・SMS の MFA・SMS の OTP でのサインイン
- **宛先は電話番号**: `example.com` に当たる「予約済みで、誰にも届かない」番号が要る
- **変わらない前提**: Runner に IAM を付けない。
  環境は暫定で、パスキーにするかを検討している

### Cognito が SMS を送る仕組み

事実（出典つき）。

- **経路は 2 つ**: SNS 経由（`Publish` が End User Messaging SMS へ渡す）と、End User Messaging SMS を直接呼ぶ（`SendTextMessage`）。
  プールが使うのは一度に 1 つで、新しいプールには直接の経路を勧めている
- **SNS の SMS は置き換わった**: 2024-11 に、SNS の SMS は AWS End User Messaging SMS に置き換わった
- **Cognito がロールを借りる**: プールの設定にあるロールを Cognito が引き受けて送る。
  権限は `sns:Publish` か `sms-voice:SendTextMessage`
- **外部 ID**: SMS の MFA を送るなら、ロールの信頼ポリシーに `sts:ExternalId` の条件が要る
- **料金**: SMS は 1 通ごとに課金される。
  プールに SMS の設定を足すと、Cognito が内部の番号へ試しの SMS を送り、それも課金される
- **文面の上限**: SMS の確認のメッセージは 140 字まで
- **AWS は SMS を勧めていない**: 番号の持ち主は変わるので、SMS での認証は安全の面でのベストプラクティスではない、と書いている。
  代わりに TOTP の MFA を勧める

出典:

- [SMS message settings for Amazon Cognito user pools](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-sms-settings.html)
- [SmsConfigurationType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_SmsConfigurationType.html)
- [EumsSmsConfigurationType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_EumsSmsConfigurationType.html)
- [Quotas in Amazon Cognito](https://docs.aws.amazon.com/cognito/latest/developerguide/quotas.html)

### サンドボックスの制約

事実（出典つき）。

- **リージョンごとに入る**: SMS を初めて設定したリージョンで、アカウントは SMS のサンドボックスに入る
- **宛先は確認済みだけ**: 確認済みの番号は 10 件まで。
  確認には、その番号の端末で受けたコードを入れる
- **月 1 ドル**: SMS の月の支出の上限は 1.00 USD
- **24 時間は消せない**: 足した宛先は、24 時間たつまで消せない
- **国ごとの決まりも効く**: サンドボックスでも、宛先の国の決まりはそのまま効く。
  たとえば米国の番号へ送るには、先に米国の番号（10DLC・フリーダイヤルなど）を取って登録する
- **抜けるには申請**: リージョンごとに、サポートへ本番のアクセスを申請する
- **状態はプールに出る**: プールの `SmsConfigurationFailure` に `SNSSandbox` と出ることがある
- **日本宛て**: End User Messaging SMS の国別の表では、日本はショートコードと送信者 ID が「Yes」、ロングコードが「No」

CI で使い捨ての番号を毎回作り、サンドボックスで確認する、という使い方はできない。
確認のたびに、本物の端末でコードを受ける必要があるため。

出典:

- [SMS/MMS and Voice sandbox](https://docs.aws.amazon.com/sms-voice/latest/userguide/sandbox.html)
- [Add a destination phone number while in the sandbox](https://docs.aws.amazon.com/sms-voice/latest/userguide/verify-destination-phone-number.html)
- [Using the Amazon SNS SMS sandbox](https://docs.aws.amazon.com/sns/latest/dg/sns-sms-sandbox.html)
- [Supported countries and regions for SMS](https://docs.aws.amazon.com/sms-voice/latest/userguide/phone-numbers-sms-by-country.html)
- [UserPoolType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_UserPoolType.html)

### CustomSMSSender

事実（出典つき）。
メールの[カスタム送信者](#カスタム送信者)と対になるトリガー。

- **すべての SMS が関数に回る**: Cognito は SMS を送らず、関数が自分の選んだ方法で届ける。
  Cognito は関数の返り値に何も期待しない
- **設定**: `LambdaConfig` の `CustomSMSSender`。
  `LambdaVersion` は `V1_0` しか無い
- **鍵はメールと共有**: `LambdaConfig` の `KMSKeyID` は 1 つの欄だけで、メールと SMS の両方の送信者がこの鍵を使う。
  文書の例も、1 つの鍵で両方の送信者を付けている
- **コンソールでは付けられない**: CLI か SDK の `UpdateUserPool` で付ける。
  `UpdateUserPool` は、渡さなかった設定を既定値に戻す
- **関数が受ける値**: `type`（`customSMSSenderRequestV1`）・暗号化した `code`・`clientMetadata`・`userAttributes`（`phone_number` を含む）
- **復号**: KMS の対称鍵と AWS Encryption SDK。
  関数の実行ロールに `kms:Decrypt`、プールを作る・変える人に `kms:CreateGrant` が要る
- **AWS のテスト用の例がある**: SMS を SNS のトピックへ回し、メールで受けるサンプルを AWS が出している。
  本番には使わないように、と書いてある

`triggerSource` は 7 種類。

| `triggerSource` の後半 | 場面 |
|---|---|
| `_SignUp` | 登録 |
| `_ResendCode` | 登録のコードの再送 |
| `_ForgotPassword` | パスワードの再設定 |
| `_VerifyUserAttribute` | 属性の確認 |
| `_UpdateUserAttribute` | 属性の変更 |
| `_Authentication` | SMS の OTP・MFA |
| `_AdminCreateUser` | 管理者の招待 |

メールの 8 種類との違いは、乗っ取りの通知（`_AccountTakeOverNotification`）が無いこと。

出典:

- [Custom SMS sender Lambda trigger](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-sms-sender.html)
- [Custom sender Lambda triggers](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-sender-triggers.html)
- [LambdaConfigType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_LambdaConfigType.html)
- [CustomSMSLambdaVersionConfigType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_CustomSMSLambdaVersionConfigType.html)
- [aws-samples の SMS をメールに回す例](https://github.com/aws-samples/amazon-cognito-user-pool-development-and-testing-with-sms-redirected-to-email)

### 予約された電話番号

事実（出典つき）。

| 国 | 架空用の枠 | 決めた所 |
|---|---|---|
| 米国・カナダ | 555-0100〜0199 | NANPA |
| 英国 | 07700 900000〜900999 ほか | Ofcom |
| 日本 | 見つからない | ― |

- **米国・カナダ**: 各市外局番の 555-0100〜0199 は、映画や広告で使う架空の番号として取ってある。
  555 のほかの番号は架空用ではない（555-1212 は実際の番号案内）
- **英国**: Ofcom が、テレビやラジオのドラマ向けに番号の枠を取っている。
  携帯は 07700 900000〜900999、ロンドンは 020 7946 0000〜0999 など
- **日本**: 総務省のサイトで、架空用やテスト用の枠の案内は見つからなかった。
  総務省は番号の指定状況を公表している（2026-12-01 時点）が、まだ指定されていない番号は、この先指定されうる
- **テスト用と書かれてはいない**: 米国と英国の枠は、ドラマや広告の架空の番号として取ってあるもの。
  ソフトウェアのテストのための枠とは書かれていない

NANPA は、555-0100〜0199 を「架空の、つながらない番号として、娯楽・広告のために取っておく」と書いている。
555-1212 は全国の番号案内として使われている、とも書いている。
NANPA と Ofcom のページは、2026-12-21 に開いて確かめた（NANPA は `nanpa.com` に移っている）。

出典:

- [NANPA: 555 Line Numbers](https://nanpa.com/numbering/555-line-numbers)
- [Wikipedia: 555 (telephone number)](https://en.wikipedia.org/wiki/555_(telephone_number))（補足）
- [Ofcom: Telephone numbers for use in TV and radio drama programmes](https://www.ofcom.org.uk/phones-and-broadband/phone-numbers/numbers-for-drama)
- [総務省: 電気通信番号指定状況](https://www.soumu.go.jp/main_sosiki/joho_tsusin/top/tel_number/number_shitei.html)

### シミュレーターの番号

事実（出典つき）。

- **キャリアに出ない**: シミュレーターの番号どうしの送信は、End User Messaging SMS の中にとどまる。
  成功・失敗の本物らしいイベントが出る
- **発信元は米国だけ**: 発信元のシミュレーター番号は、今は米国だけ。
  番号の種類を `SIMULATOR` にして取り、送る種類は `TRANSACTIONAL` にする
- **同じ国にだけ送れる**: 米国の発信元は、米国の宛先のシミュレーター番号にだけ送れる
- **宛先の番号は国ごとに 1〜3 個**: 成功・失敗（米国は結果がランダムな番号も）の決まった番号がある
- **日本の宛先は無い**: 一覧に日本は無い（台湾・香港・シンガポールなどはある）
- **宛先の確認には使えない**: サンドボックスで宛先を確認する番号にはできない
- **無料ではない**: シミュレーターの番号から送っても、普通の SMS の料金がかかる。
  シミュレーターの番号を借りるのも月 1 USD（料金のページ、2026-12-21 に確かめた）

テストでの見方（推測を含む）。

- **できること**: 送る側の設定（ロール・外部 ID・発信元）が壊れていないかを、キャリアに出さずに確かめる
- **できないこと**: コードを読むこと。
  シミュレーターは受信箱ではなく、分かるのは送れたかどうかのイベント
- **並列にも向かない**: 宛先が国ごとに数個しかないので、ユーザーごとに番号を分けられない
- **イベントを読むには権限が要る**: イベントの行き先（CloudWatch Logs など）を Runner が読むなら、IAM か読み取りの API が要る

出典:

- [Simulator phone numbers in AWS End User Messaging SMS](https://docs.aws.amazon.com/sms-voice/latest/userguide/test-phone-numbers.html)
- [RequestPhoneNumber の NumberType](https://docs.aws.amazon.com/pinpoint/latest/apireference_smsvoicev2/API_RequestPhoneNumber.html)
- [SMS message settings for Amazon Cognito user pools](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-sms-settings.html)
- [AWS End User Messaging の料金](https://aws.amazon.com/end-user-messaging/pricing/)

### 世の中のやり方

SMS のコードを E2E で通す方法を、広く並べる。
Cognito でそのまま使えないものも、考え方の比較のために入れた。

#### S1. 送信者 → Mailpit

- **何か**: SMS を送る部分を差し替え、E2E の環境だけ、本文をメールとして Mailpit に送る。
  メールの A1 に相乗りする
- **Cognito で**: CustomSMSSender で作れる。
  AWS のサンプルも同じ考え方（送り先は SNS のトピック経由のメール）
- **Runner の IAM**: 要らない

#### S2. 送信者 → 表 ＋ 読み取り API

- **何か**: 差し替えた送信者が、電話番号とコードを DynamoDB などに書く。
  テスト専用の読み取り API で引く
- **Cognito で**: メールの A4 と同じ形で作れる
- **Runner の IAM**: 要らない（API キーだけ）

#### S3. 送信者 → SNS トピック → メール

- **何か**: AWS のサンプルの形。
  全部の SMS が、トピックを購読した 1 つのアドレスに集まる
- **向くこと**: 人が文面を目で見る確認
- **向かないこと**: 並列の E2E。
  宛先が 1 つに集まるので、本文の中の番号で見分けることになる

#### S4. 固定番号と固定コード

認証のサービスが、テスト用の番号とコードを持っている形。

- **Firebase Authentication**: コンソールで架空の番号とコードを 10 個まで決める。
  SMS は送らず、決めたコードで通る。
  できた ID トークンは本物と同じ署名なので、番号とコードは秘密にして入れ替える
- **Clerk**: テストモードでは、`+1 (XXX) 555-0100`〜`0199` がテスト用の番号。
  SMS は送らず、コードはどれも `424242`
- **Supabase Auth**: 「番号=コード」の組を決める。
  有効な期限を付け、電話の MFA には効かない（本物の SMS を送る）
- **Cognito**: 同じ機能は文書で見つからなかった。
  コードは Cognito が作るので、テストの側で決められない

#### S5. エミュレーター

- **Firebase の Auth のエミュレーター**: SMS を送らず、コードをエミュレーターを動かした端末に出す。
  エミュレーター専用の REST API でもコードを取れる
- **Cognito で**: 手元の代わり（C1 の LocalStack・C2 の cognito-local）が SMS をどう扱うかは、確かめていない

#### S6. 受信用の実番号サービス

- **Mailosaur**: 番号を受信箱に結び付け、届いた SMS をメールと同じ API で読める。
  すぐ使えるのは英国・米国・カナダの番号で、ほかの国は相談（規制の手続きが要ることがある）。
  SMS を含むプランは年払いで月 87.50 USD、標準の番号は 15 個まで（料金のページ、2026-12-21）
- **Twilio**: 番号を買い、受けた SMS を API で読む。
  テスト用の資格情報で試せるのは、番号の購入と送信などだけで、受信は試せない。
  米国の番号は月 1.15 USD、受信は 1 通 0.0083 USD（米国の料金のページ、2026-11 時点の額）
- **送る側の料金も要る**: Cognito から本物の番号へ送るので、AWS の SMS の料金が 1 通ごとにかかる。
  米国の番号へ送るなら、米国の発信元（10DLC は月 1 USD と登録の月額、フリーダイヤルは月 2 USD）も借りる
- **日本の番号**: Twilio の日本向けの指針では、国内のロングコードは Twilio が扱っていない。
  日本の番号で受けられるかは、サービスごとに確かめる
- **Cognito で**: そのまま使える（本物の配送を通る）。
  ただし、サンドボックスを抜けるか、その番号を確認済みにする必要がある

#### S7. 本物の端末

- **何か**: SIM を入れた端末を用意し、届いた SMS を読む
- **評価**: おすすめしない。
  端末の管理・並列にできない・持ち主の都合で止まる、とメールの B5 より壊れやすい

#### S8. 確認を飛ばす

- **pre sign-up で自動確認**: 応答の `autoVerifyPhone` を `true` にすると、電話番号を確認済みにできる。
  Runner の権限は要らない（メールの D2 と同じ）
- **管理用 API**: `AdminUpdateUserAttributes` で `phone_number_verified` を `true` にする。
  Runner に IAM が要る（メールの D1 と同じ）
- **確かめないこと**: コードを受けて入れる画面の流れ

#### S9. SMS をやめる

- **何か**: SMS の MFA や OTP をやめ、TOTP やパスキーにする
- **評価**: AWS 自身が SMS を勧めていないので、設計の候補になる。
  パスキーにするなら、SMS のテストそのものが要らなくなるかもしれない

出典:

- [Firebase: Test with fictional phone numbers](https://firebase.google.com/docs/auth/web/phone-auth#test-with-fictional-phone-numbers)
- [Firebase: Connect your app to the Authentication Emulator](https://firebase.google.com/docs/emulator-suite/connect_auth)
- [Clerk: Test emails and phones](https://clerk.com/docs/guides/development/testing/test-emails-and-phones)
- [Supabase: Test auth flows](https://supabase.com/docs/guides/auth/testing-auth-flows)
- [Mailosaur: SMS testing](https://mailosaur.com/docs/sms-testing)
- [Mailosaur: Test phone numbers](https://mailosaur.com/docs/sms-testing/phone-numbers)
- [Twilio: Test credentials](https://www.twilio.com/docs/iam/test-credentials)
- [Twilio: Japan SMS guidelines](https://www.twilio.com/en-us/guidelines/jp/sms)
- [Mailosaur の料金](https://mailosaur.com/pricing)、[Twilio の米国の SMS の料金](https://www.twilio.com/en-us/sms/pricing/us)、[AWS End User Messaging の料金](https://aws.amazon.com/end-user-messaging/pricing/)
- [Pre sign-up Lambda trigger](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-pre-sign-up.html)

### SMS の案を比べる

記号: ◎ とても良い、○ 良い、△ 気になる、× 合わない。
「費用」は月にかかるお金の目安、「並列」はワーカーごとに番号を分けて同時に走らせやすいか。
「日本」は、日本の番号の形のままテストできるか。

| 案 | Runner IAM | 本物らしさ | 作る量 | 費用 | 並列 | 日本 |
|---|---|---|---|---|---|---|
| S1 Mailpit | 不要 | ○ | 中 | 小 | ◎ | ◎ |
| S2 表と API | 不要 | △ | 中 | 小 | ◎ | ◎ |
| S3 トピック | 不要 | ○ | 小 | 小 | △ | ◎ |
| S4 固定コード | 不要 | × | ― | ― | △ | ― |
| S5 エミュレーター | 不要 | × | ― | ― | ○ | ― |
| S6 実番号 | 不要 | ◎ | 小 | 大 | △ | △ |
| S7 本物の端末 | 不要 | ◎ | 大 | 中 | × | ○ |
| S8 確認を飛ばす | 一部要る | × | 小 | 小 | ◎ | ◎ |
| S9 SMS をやめる | 不要 | ― | 中 | 小 | ◎ | ― |

- S4・S5 は、Cognito には同じ機能が無い（「作る量」と「費用」は付けていない）。
  並列は他のサービスでの見え方で、Firebase の固定番号は 10 個まで、Clerk は 555-0100〜0199 ならいくつでも
- S1 の作る量が「中」なのは、メールの A1 の Mailpit と VPC を使い回せるから。
  メールのカスタム送信者を入れないなら「大」になる
- S1〜S3 は「日本」が ◎ だが、番号はどこにも届かないだけで、予約済みの番号ではない（[予約された電話番号](#予約された電話番号)）
- **費用の小**: SMS を送らないので、SMS の料金はかからない。
  S1 の Mailpit はメールの A1 と共有するので、SMS のために増える費用はほぼ Lambda だけ
- **費用の大（S6）**: 受信用のサービスの月額に、Cognito から本物の番号へ送る AWS の SMS の料金が足される。
  目安は Mailosaur の SMS を含むプランで年払いの月 87.50 USD、Twilio なら米国の番号が月 1.15 USD と受信 1 通 0.0083 USD（[S6](#s6-受信用の実番号サービス)）。
  米国の番号へ送るための発信元の月額も要る
- **費用の中（S7）**: 端末と回線の月額に、AWS の SMS の料金が足される
- **AWS の SMS の 1 通の料金**: 国ごとに違い、料金のページの表で引く。
  日本宛ては 1 パート 0.07451 USD（2026-12-31、[料金の事実](../facts/aws-signup-e2e-services.md#8-料金)）
- **並列の △・×**: S3 は全部の SMS が 1 つのアドレスに集まる。
  S6 は番号の数がプランで決まり（Mailosaur の標準は 15 個まで）、番号を足すと月額が増える。
  S7 は端末の数しか並べられない
- **S9 の行**: SMS のテストが要らなくなる代わりに、TOTP やパスキーの E2E を作る。
  TOTP は登録の時の秘密の値からテストの中でコードを計算でき、パスキーは Playwright の仮想認証器で試せる（[8 章](#8-パスキーにしたら)）

### Mailpit と組み合わせる

本命の案。
CustomSMSSender が、E2E の環境だけ SMS の本文を Mailpit へメールとして送る。

```mermaid
sequenceDiagram
  participant P as Playwright（Runner）
  participant C as Cognito
  participant L as SMS 送信者の Lambda
  participant M as Mailpit（VPC）
  P->>C: 画面で電話番号を登録
  C->>L: CustomSMSSender_SignUp
  L->>L: KMS で復号
  L->>M: sms+番号@example.com へ SMTP
  P->>M: 宛先で検索（Basic 認証）
  M-->>P: 本文（コード）
  P->>C: 画面でコードを入れる
```

#### 宛先の決め方

- **宛先**: `sms+<E.164 から + を除いた番号>@example.com`。
  例: `+12015550123` なら `sms+12015550123@example.com`
- **件名**: `triggerSource` をそのまま入れる。
  再送や MFA を見分けやすい
- **本文**: SMS の文面をそのまま `text/plain` で入れる
- **Mailpit の設定**: 7 章の `MP_SMTP_ALLOWED_RECIPIENTS`（`@example\.com$`）のままで受けられる

#### テストに使う番号

- **米国の架空の枠を使う**: `+1 201 555 0100`〜`0199` のように、555-01XX を使う。
  Clerk や Firebase の例とも同じ形
- **日本の番号にしたいとき**: 予約済みの枠が見つからないので、未指定の番号を固定値にするのは避ける。
  アプリの入力の検査が日本の番号しか通さないなら、米国の枠は使えない。
  検査を環境で変えるより、自分の組織が契約している番号を使うほうが安全（[使う番号](signup-e2e-on-aws.md#使う番号)）
- **守りの役**: Mailpit へ送る限り、番号はどこにも届かない。
  架空の枠にするのは、設定を誤って本物の送信に回ったときの保険

#### 送信者の Lambda

メールの送信者（7 章）と同じ形にする。
下は形を示す下書きで、試していない。

```ts
// infra/custom-sms-sender/handler.ts（下書き）
import {
  buildClient, CommitmentPolicy, KmsKeyringNode,
} from '@aws-crypto/client-node';
import type { CustomSMSSenderTriggerHandler } from 'aws-lambda';
import { sendWithEum, sendWithSmtp } from './transports';
import { renderSms } from './templates';

const { decrypt } = buildClient(
  CommitmentPolicy.REQUIRE_ENCRYPT_ALLOW_DECRYPT,
);
const keyring = new KmsKeyringNode({ keyIds: [process.env.KEY_ARN!] });

const TRANSPORT = process.env.SMS_TRANSPORT ?? 'eum'; // eum | smtp
const STAGE = process.env.STAGE!;                     // prod | stg | e2e
// テストで使ってよい番号（米国の架空の枠 555-01XX）
const TEST_NUMBER = /^\+1\d{3}55501\d{2}$/;

// 本番で SMTP に切り替わっていたら、起動の時点で止める
if (STAGE === 'prod' && TRANSPORT !== 'eum') {
  throw new Error('本番は End User Messaging でしか送らない');
}

export const handler: CustomSMSSenderTriggerHandler = async (event) => {
  const phone = event.request.userAttributes.phone_number;
  const code = event.request.code
    ? (await decrypt(keyring, Buffer.from(event.request.code, 'base64')))
        .plaintext.toString()
    : null;
  const text = renderSms(event.triggerSource, { code, user: event.userName });

  if (TRANSPORT === 'smtp') {
    // 架空の枠の番号でなければ、Mailpit にも送らない
    if (!TEST_NUMBER.test(phone)) {
      throw new Error('テストの番号ではない');
    }
    await sendWithSmtp(process.env.SMTP_HOST!, {
      to: `sms+${phone.slice(1)}@example.com`,
      subject: event.triggerSource,
      text,
    });
  } else {
    await sendWithEum({ to: phone, text });
  }
};
```

- **鍵は 1 つ**: `KMSKeyID` はメールと共有なので、鍵とその権限はメールの送信者と同じものを使う
- **本番の送信も自分で持つ**: 本番の `sendWithEum` は `SendTextMessage` を呼ぶ。
  関数のロールに `sms-voice:SendTextMessage` を付け、発信元・国ごとの規制も自分で扱う
- **ログに番号とコードを出さない**: AWS の例と同じく、出すなら伏せる

#### Playwright のヘルパー

6 章の `Inbox` をそのまま使い、SMS 用の薄い関数を足す。

```ts
// tests/e2e/support/sms.ts
import type { Inbox } from './inbox';

// E.164 の番号を、Mailpit で受ける宛先に変える
export function smsAddress(phone: string): string {
  if (!/^\+\d{8,15}$/.test(phone)) {
    throw new Error(`E.164 ではない: ${phone}`);
  }
  return `sms+${phone.slice(1)}@example.com`;
}

// 並列のワーカーごとに、架空の枠の中で番号を分ける
export function fictionalPhone(workerIndex: number): string {
  const tail = String(workerIndex % 100).padStart(2, '0');
  return `+120155501${tail}`;
}

// 届いた SMS から、6 桁のコードを取り出す
export async function waitForSmsCode(
  inbox: Inbox,
  phone: string,
  opts: { subject?: string; timeoutMs?: number } = {},
): Promise<string> {
  const mail = await inbox.waitForMail(smsAddress(phone), opts);
  const m = mail.text.match(/\b(\d{6})\b/);
  if (!m) throw new Error(`SMS にコードが無い: ${phone}`);
  return m[1];
}
```

```ts
// tests/e2e/signup-phone.spec.ts（抜粋）
test('SMS のコードで電話番号を確かめる', async ({ page }, testInfo) => {
  const phone = fictionalPhone(testInfo.workerIndex);
  await inbox.clear(smsAddress(phone)); // 前の実行の SMS を消す
  await page.goto('/signup');
  // …電話番号を入れて送る…

  const code = await waitForSmsCode(inbox, phone, {
    subject: 'CustomSMSSender_SignUp',
  });
  await page.getByLabel('確認コード').fill(code);
  await expect(page.getByText('電話番号を確認しました')).toBeVisible();
});
```

- **番号は 100 個しかない**: 架空の枠は市外局番ごとに 100 個。
  ワーカーごとに分け、テストの前に受信箱を消す
- **同じ番号を何度も使う**: 電話番号をサインインの別名にして pre sign-up で自動確認すると、同じ番号の別名は新しいユーザーへ移る（pre sign-up の文書）。
  別名にするなら、テストの後にユーザーを消す
- **コードの形**: 6 桁は例。
  文面のテンプレートに合わせる

#### この組み合わせの長所と短所

**長所**

- メールと同じ Mailpit・VPC・合言葉で済み、部品が増えない
- テストは `Inbox` だけを知る。
  メールでも SMS でも、待つ・消す・探すが同じ
- Runner は AWS の権限を持たない
- 本番の SMS の設定（サンドボックス・発信元）を待たずに、画面の流れを試せる

**短所**

- **SMS らしさは確かめない**: 文字数（140 字）・文字コード・届くまでの時間・国ごとの規制
- **Cognito の SMS の設定を通らない**: ロール・外部 ID・発信元の誤りは見つからない
- **本番も自分で送る**: CustomSMSSender を本番でも使うなら、SMS の送信を全部持つ

### 前提を踏まえた評価

推測を含む。

- **暫定の環境**: SMS を使うかが決まる前に、Cognito の SMS の設定（ロール・発信元・サンドボックスを抜ける申請）に手間をかけない。
  CustomSMSSender と Mailpit なら、E2E のプールだけに付けて試せる
- **パスキーにしたら**: SMS の MFA と OTP は要らなくなるかもしれない。
  残るのは、電話番号を属性として確かめるときと、復旧に SMS を使うとき
- **だから小さく持つ**: SMS のための部品は増やさず、メールの部品（送信者・Mailpit・`Inbox`）に乗せる
- **Runner の IAM**: S1〜S3・S6 は要らない。
  S8 の管理用 API と、シミュレーターのイベントを Runner が直接読む場合は要る
- **費用**: 暫定のうちは、SMS の料金がかからない案（S1・S2・S8）で足りる。
  S6 は月額の固定費が増えるので、SMS を本番で使うと決めてから入れる
- **並列**: ワーカーごとに番号を分けられるのは S1・S2・S8。
  S3 と S6 は、本文や番号の数で見分ける手間が増え、S7 は並べられない
- **本物の配送**: SMS を本番で使うと決めたら、夜に 1 本だけ確かめる。
  送る側の設定はシミュレーターで、届くところまでは受信用の実番号サービス（S6）で

```mermaid
flowchart TB
  Q{"SMS を<br/>本番で使うか"}
  Q -->|"未定"| A["PR は S8 で飛ばす<br/>E2E のプールは S1"]
  Q -->|"使う"| B["S1 に加えて<br/>夜だけ S6 か<br/>シミュレーター"]
  Q -->|"使わない"| C["SMS のテストは<br/>作らない"]
```

### SMS で試して確かめること

文書で確かめられなかったこと。
E2E のプールで 1 回試してから決める。

- Cognito の `phone_number` が、架空の枠の番号（`+1 XXX 555 01XX`・`+44 7700 900XXX`）を受け付けるか
- CustomSMSSender だけを付け、SMS の設定（ロール）を付けないプールで、SMS の確認・MFA・OTP が動くか。
  文書は「すべての SMS が関数に回る」とだけ書いている
- SMS の MFA や OTP を有効にするとき、SMS の設定を求められるか
- シミュレーターの番号を、Cognito の発信元（`EumsSms` の `OriginationIdentity`）にして送れるか
- シミュレーターへの送信のイベントに本文が入るか（料金は普通の SMS と同じくかかる）
- Mailpit の検索で、`+` を含む宛先（`to:"sms+…"`）が引けるか
- アプリの電話番号の検査（`libphonenumber` など）が、架空の枠の番号を通すか
- Cognito は短い間に同じ宛先へ送るのを止めることがある。
  再送のテストで、どの間隔なら止められないか
- 日本の番号で受けられる受信用の実番号サービスがあるか（Mailosaur の英米加以外の番号は相談）

### 出典の一覧

この章で引いた一次情報。
API の定義は、GitHub の AWS SDK のモデルでも確かめた。

- Cognito
  - [SMS message settings for Amazon Cognito user pools](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-sms-settings.html)
  - [Custom SMS sender Lambda trigger](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-sms-sender.html)
  - [Custom sender Lambda triggers](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-custom-sender-triggers.html)
  - [SMS and email message MFA](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-settings-mfa-sms-email-message.html)
  - [Pre sign-up Lambda trigger](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-pre-sign-up.html)
  - [Quotas in Amazon Cognito](https://docs.aws.amazon.com/cognito/latest/developerguide/quotas.html)
  - [LambdaConfigType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_LambdaConfigType.html)、[SmsConfigurationType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_SmsConfigurationType.html)、[EumsSmsConfigurationType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_EumsSmsConfigurationType.html)
  - [aws-samples: SMS をメールに回すテスト環境](https://github.com/aws-samples/amazon-cognito-user-pool-development-and-testing-with-sms-redirected-to-email)
  - [AWS SDK for JavaScript v3 の Cognito のモデル](https://github.com/aws/aws-sdk-js-v3/blob/main/codegen/sdk-codegen/aws-models/cognito-identity-provider.json)、[DefinitelyTyped の型](https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/aws-lambda/trigger/cognito-user-pool-trigger)
- SMS の送信
  - [SMS/MMS and Voice sandbox](https://docs.aws.amazon.com/sms-voice/latest/userguide/sandbox.html)
  - [Add a destination phone number while in the sandbox](https://docs.aws.amazon.com/sms-voice/latest/userguide/verify-destination-phone-number.html)
  - [Simulator phone numbers](https://docs.aws.amazon.com/sms-voice/latest/userguide/test-phone-numbers.html)
  - [Supported countries and regions for SMS](https://docs.aws.amazon.com/sms-voice/latest/userguide/phone-numbers-sms-by-country.html)
  - [Using the Amazon SNS SMS sandbox](https://docs.aws.amazon.com/sns/latest/dg/sns-sms-sandbox.html)
  - [AWS End User Messaging の料金](https://aws.amazon.com/end-user-messaging/pricing/)
- 予約された番号
  - [NANPA: 555 Line Numbers](https://nanpa.com/numbering/555-line-numbers)（補足に [Wikipedia: 555 (telephone number)](https://en.wikipedia.org/wiki/555_(telephone_number))）
  - [Ofcom: Telephone numbers for use in TV and radio drama programmes](https://www.ofcom.org.uk/phones-and-broadband/phone-numbers/numbers-for-drama)
  - [総務省: 電気通信番号指定状況](https://www.soumu.go.jp/main_sosiki/joho_tsusin/top/tel_number/number_shitei.html)
- ほかのサービス
  - [Firebase: Test with fictional phone numbers](https://firebase.google.com/docs/auth/web/phone-auth#test-with-fictional-phone-numbers)
  - [Firebase: Connect your app to the Authentication Emulator](https://firebase.google.com/docs/emulator-suite/connect_auth)
  - [Clerk: Test emails and phones](https://clerk.com/docs/guides/development/testing/test-emails-and-phones)
  - [Supabase: Test auth flows](https://supabase.com/docs/guides/auth/testing-auth-flows)
  - [Mailosaur: SMS testing](https://mailosaur.com/docs/sms-testing)、[Mailosaur: Test phone numbers](https://mailosaur.com/docs/sms-testing/phone-numbers)
  - [Twilio: Test credentials](https://www.twilio.com/docs/iam/test-credentials)、[Twilio: Japan SMS guidelines](https://www.twilio.com/en-us/guidelines/jp/sms)
  - [Mailosaur の料金](https://mailosaur.com/pricing)、[Twilio の米国の SMS の料金](https://www.twilio.com/en-us/sms/pricing/us)

---

## 11. 試して確かめること

公式の文書で確かめられなかったことは、E2E のプールで 1 回試してから決める。

- カスタム送信者を付けたとき、`CONFIRM_WITH_LINK` の設定がどう扱われるか。
  リンクは自分で作る前提にしておくのが安全
- VPC につないだ Lambda から、KMS と SES へ VPC エンドポイントだけで出られるか（NAT ゲートウェイなら出られる）。
  KMS と SES の SMTP にはエンドポイントがあるが、SES の API は一覧に見当たらない
- メールの OTP と MFA には自分の SES の設定が要る。
  カスタム送信者を付けたプールで、その条件がどう扱われるか
- pre sign-up の自動確認（D2）で、確認のメールが送られるか

---

## 12. AI エージェントに任せるとき

- 受信箱の部品（`Inbox`）と、送信者の Lambda の切り替えは、人がレビューする。
  本番で SMTP に切り替わる・宛先の確かめを外す、という変更は危ない
- エージェントには「テストは `inbox.waitForMail` と `signupLinkFrom` だけを使う」と指示する。
  Mailpit の API を直接呼ぶテストを増やさない
- Mailpit の合言葉は、エージェントの手元の環境に置かない。
  手元では Compose の Mailpit（認証なし・手元だけ）を使う
