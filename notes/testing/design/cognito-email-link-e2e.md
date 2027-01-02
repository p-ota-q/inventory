# Cognito のメールのリンクを E2E で読む

> - **結論**: E2E の環境だけ、カスタム送信者の送り先を VPC の Mailpit に切り替える。
> - **読むとき**: 宛先を `example.com` のままにして、Cognito の登録メールのリンクを E2E で読みたいとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

Cognito と Lambda が送る会員登録のメールを、Playwright の E2E でどう受け取り、登録用の URL をどう取り出すかの選択肢を比べる。
電話番号に届く SMS のコードは、[SMS の認証コードを E2E で受け取る](sms-code-e2e.md)に分けた。
宛先を `example.com` などの予約済みのドメインにしたまま、Runner に S3 を読む権限を付けないことを前提にする。
使えるサブドメインがあり、Runner に読む権限だけを渡せるなら、[会員登録の E2E を実際の AWS で通す](signup-e2e-on-aws.md) のほうが部品が少なく、本物の配送まで確かめられる。

> **考察（推測を含む）**。
> 根拠の事実: [会員登録・初期設定・メールのテスト（事実）](../facts/signup-and-email-testing.md)、[E2E の状態づくりと後片付け（事実）](../facts/test-state-and-cleanup.md)、[認証・認可のある E2E](../facts/e2e-authentication.md)
> 前提の構成: [トークンをメモリに置く SPA の E2E](memory-token-e2e.md)（Cognito・Playwright・GitLab CI。Runner は AWS の EC2）
> 書いた日: 2026-12-20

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
- **SMS も同じ形で受けられる**: `CustomSMSSender` から同じ Mailpit に送れる（[SMS を Mailpit に送る形](sms-code-e2e.md#5-mailpit-に送る形)）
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

### 2 つのトリガーの違い

| | カスタムメッセージ | カスタム送信者 |
|---|---|---|
| 変えられる | 件名・本文 | 届け方すべて |
| 送る人 | Cognito | 自分の関数 |
| 送り先を変える | できない | できる |
| コード | `{####}` のまま | 復号して使う |
| 追加の部品 | なし | KMS の鍵・暗号の SDK |
| 予約済みのドメイン | 読めない | 読める |

- **カスタムメッセージの使い方**: 本文に「アプリの URL ＋ `{####}`」を書いて、登録用の URL にする。
  宛先は、受けられるアドレスにする
- **カスタム送信者の使い方**: 環境変数で、本番は SES、E2E は Mailpit と切り替える
- **カスタム送信者の引き換え**: 確認のメールだけでなく、8 種類の `triggerSource` の文面と送信を全部持つ

受け取る値・鍵・権限などの仕様は [Cognito のメッセージのトリガー](../facts/aws-signup-e2e-services.md#1-cognito-のメッセージのトリガー) にある。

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
  持つのは Mailpit の Basic 認証のパスワードだけ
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
- 送る用と読む用で、パスワードを分けられる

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
  API キーで守る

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

**Runner の IAM**: 要らない（口のパスワードだけ）。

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
- **Mailpit のパスワードは CI の変数に**: マスクと保護を付ける。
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

- Basic 認証のパスワードは Secrets Manager などから、タスクに渡す
- SMTP の認証も付けるなら、TLS（STARTTLS）とセットにする。
  VPC の中でセキュリティグループで絞るなら、SMTP の認証は省いてもよい
- イメージは版を固定する。
  v1.34.1 と v1.35.1 にセキュリティの修正があるので、v1.35.1 以上にする

### 送信者の Lambda の切り替え

カスタム送信者の中で、最後に送るところだけを環境変数で切り替える。
下は形を示す例で、試していない。

```ts
// infra/custom-email-sender/handler.ts（例）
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

## 10. 試して確かめること

公式の文書で確かめられなかったことは、E2E のプールで 1 回試してから決める。

- カスタム送信者を付けたとき、`CONFIRM_WITH_LINK` の設定がどう扱われるか。
  リンクは自分で作る前提にしておくのが安全
- VPC につないだ Lambda から、KMS と SES へ VPC エンドポイントだけで出られるか（NAT ゲートウェイなら出られる）。
  KMS と SES の SMTP にはエンドポイントがあるが、SES の API は一覧に見当たらない
- メールの OTP と MFA には自分の SES の設定が要る。
  カスタム送信者を付けたプールで、その条件がどう扱われるか
- pre sign-up の自動確認（D2）で、確認のメールが送られるか

---

## 11. AI エージェントに任せるとき

- 受信箱の部品（`Inbox`）と、送信者の Lambda の切り替えは、人がレビューする。
  本番で SMTP に切り替わる・宛先の確かめを外す、という変更は危ない
- エージェントには「テストは `inbox.waitForMail` と `signupLinkFrom` だけを使う」と指示する。
  Mailpit の API を直接呼ぶテストを増やさない
- Mailpit のパスワードは、エージェントの手元の環境に置かない。
  手元では Compose の Mailpit（認証なし・手元だけ）を使う
