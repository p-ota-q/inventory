# 会員登録・初期設定・メールのテスト設計

> - **結論**: 会員登録の E2E は流れごとに 1 本だけにし、メールは送信・中身・到着の 3 つに分けて確かめる。
> - **読むとき**: 会員登録・初期設定・パスワードの再設定など、メールが絡む流れをテストするとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

> **考察（推測を含む）**。
> 会員登録・初期設定（オンボーディング）・パスワードの変更とリセットなど、**メールが絡む流れ**を、どの層でどう確かめるかの案。
> 根拠の事実: [会員登録・初期設定・メールのテスト（事実）](../facts/signup-and-email-testing.md)、[認証・認可のある E2E](../facts/e2e-authentication.md)
> 書いた日: 2026-12-10（ユーザーの作り方と使い捨てのユーザーは 2026-12-16 に追記）

## まとめ

- **会員登録と初期設定は E2E にする**。
  動かないと新しい利用者がゼロになる「入口」だから（[E2E の範囲](e2e-scope.md)の 5 つの条件の 1 つ目）
- **ただし通すのは流れごとに 1 本だけ**
  - 入力の規則・分岐（スキップ・戻る・エラー）は、UI 部品と API のテストへ
  - **テストが増えたら、ほかの E2E は API で作った「登録済み・設定済み」のユーザーから始める**。
    全部のテストが会員登録の画面を通ると、遅く、壊れやすくなる
  - 画面とテストが少ないうちは、画面から登録するフィクスチャ 1 本に全部を通してよい。
    ユーザーの作り方を二重に持たない（[1 本のフィクスチャ](memory-token-e2e.md#5-1-本のフィクスチャ)）
- **メールは 3 つに分けて確かめる**

  | 確かめること | 層 |
  |---|---|
  | ① 送るべきときに、送るべき相手へ送るか | API・統合テスト |
  | ② 中身が正しいか（文言・リンク・コード） | メーラーのテストとプレビュー。プレビューは人が見る |
  | ③ 本当に届いて、リンクやコードが使えるか | E2E で 1 本。テスト用の受信箱から読む |

- **テスト用の受信箱は「誰がメールを送るか」で選ぶ**
  - **自分のアプリ**（Rails・Lambda）が送る → Compose に **Mailpit** を置いて受ける。
    PR でも速く安定して動く
  - **認証基盤**（Cognito・Entra）が送る確認コードやリセットのコード → Compose では受けられない。
    PR では**管理 API で確認を省く**。
    main の後か夜間に、ステージングで**本物の受信箱から読む 1 本**を流す
- **ユーザーは使い捨てにする**: 実行のたびにランダムなパスワードで作って消す。
  **状態を変えるテスト**（パスワードの変更・メールアドレスの変更・退会）は、必ずテストごとのユーザーで行う。
  共有のテストユーザーで行うと、ほかのテストが壊れる
- **気をつけること**
  - Cognito の既定のメールは **AWS アカウント全体で 1 日 50 通**
  - SES の**サンドボックス**では、検証済みのアドレスにしか送れない
  - 存在しないアドレスへの送信は**バウンス率**を上げる
  - 画面から登録するフィクスチャは、テストごとに確認コードのメールを送る。
    上の 2 つにすぐかかるので、宛先を SES のシミュレーターにする（[宛先の選び方](test-state-and-cleanup.md#宛先の選び方)）
  - 自動で確認済みにする仕組みや、テスト用のエンドポイント・CAPTCHA のテスト用キーを、**本番に入れない**

関連: [E2E の範囲](e2e-scope.md)、[認証のテスト設計](auth-test-design.md)、[CI の設計](ci-pipeline.md)

---

## 1. E2E でやるのか

**「E2E でやらない」のではなく、「1 本だけ通し、残りは下の層」**。
流れごとの置き場所の案は次のとおり。

| 流れ | 重要な流れの条件 | E2E | 下の層 |
|---|---|---|---|
| 会員登録（確認コードまで） | 入口・同意（利用規約） | 正常 1。夜間は受信箱からコードを読む。PR でも流すなら、確認を管理 API で省く | 入力の規則（API）、コードの画面の状態（UI 部品） |
| 初期設定（オンボーディング） | 入口（済ませないと使えないなら） | 正常 1（PR） | スキップ・戻る・入力エラー（UI 部品）、「1 回だけ出る」（API） |
| ログイン中のパスワードの変更 | アカウントの安全 | 正常 1（main の後、使い捨てのユーザー） | 規則に合わないときの表示（UI 部品）、通知メールの予約（統合） |
| パスワードを忘れたとき（リセット） | 戻ってきた人の入口 | 正常 1（夜間、受信箱から読む） | コードの画面の状態（UI 部品） |
| メールアドレスの変更 | 個人情報 | 正常 1（夜間、受信箱から読む）か、なし | 確認するまで元のアドレスが有効か（API） |
| 退会 | 戻せない・個人情報 | 正常 1（使い捨てのユーザー） | 退会後にデータが見えない（API） |
| お知らせ・通知のメール | 当てはまらないことが多い | **なし** | ①予約（統合）、②中身（メーラーのテスト） |

- 迷ったら PO に聞く: 「**会員登録が本番で壊れていたら、その日のうちにリリースを止めるか？**」。
  普通は「はい」。
  初期設定・パスワードのリセットも同じ問いで決める
- E2E で受信箱を使う本数は、**全部で 2〜3 本まで**にする。
  メールの到着は数秒から数十秒かかり、外部の都合で遅れることもあるため

---

## 2. メールの 3 つの確かめ方

```mermaid
flowchart TB
  subgraph L1["① 送るか（統合）"]
    direction LR
    A1["操作（API を呼ぶ）"] --> A2["予約されたメールの<br/>宛先・種類・引数"]
  end
  subgraph L2["② 中身（メーラー）"]
    direction LR
    B1["件名・宛先・文言"] ~~~ B2["リンク・コードの形"] ~~~ B3["プレビューを人が見る"]
  end
  subgraph L3["③ 届くか（E2E 1 本）"]
    direction LR
    C1["受信箱から読む"] --> C2["コードを入れる<br/>リンクを開く"] --> C3["次の画面に進める"]
  end
  L1 --> L2 --> L3
```

- **① 予約**
  - 例（Rails）: `assert_enqueued_email_with`・`assert_emails`
  - 誰が期待値を決めるか: 「いつ・誰に送るか」は PO と決めたルール
- **② 中身**
  - 例（Rails）: `ActionMailer::TestCase` で件名・宛先・本文を確かめる。
    **プレビュー**（`/rails/mailers/...`）を用意する
  - 誰が期待値を決めるか: 文言は PO・デザイナー。
    **プレビューをスプリントレビューで見せる**
- **③ 到着**
  - 例（Rails）: Playwright で受信箱から読み、コードやリンクで先へ進む
  - 誰が期待値を決めるか: 重要な流れの一覧から

### ② の例（メーラーのテストとプレビュー）

```ruby
# test/mailers/user_mailer_test.rb — 宛先・件名・本文を確かめる
class UserMailerTest < ActionMailer::TestCase
  test "パスワードの変更のお知らせ" do
    user = users(:alice)
    mail = UserMailer.with(user: user).password_changed

    assert_equal [user.email], mail.to
    assert_equal "パスワードを変更しました", mail.subject
    assert_match "心当たりがない場合", mail.text_part.body.to_s
  end
end
```

```ruby
# test/mailers/previews/user_mailer_preview.rb
# /rails/mailers/user_mailer/password_changed で描画したメールを見られる
class UserMailerPreview < ActionMailer::Preview
  def password_changed
    UserMailer.with(user: User.first).password_changed
  end
end
```

- 期待する文言は PO が決めた例から取る。
  AI に書かせるなら「実装の文言を写さない」と指示する（[AI が書いたテストのレビュー](reviewing-ai-tests.md)）
- 送信の失敗（SMTP のエラー）をどう扱うかは、Mailpit の **Chaos** でエラーを返させて確かめられる

---

## 3. テスト用の受信箱の選び方

```mermaid
flowchart TB
  Q{"誰がメールを送るか"}
  Q -->|"自分のアプリ<br/>Rails・Lambda"| APP["SMTP の送り先を<br/>環境ごとに変えられるようにする"]
  Q -->|"認証基盤<br/>Cognito・Entra"| IDP["そのままでは<br/>送り先を変えられない"]
  APP --> LOCAL["ローカル・Compose・PR<br/>Mailpit で受ける"]
  IDP --> PR["PR<br/>管理 API で確認を省く<br/>コードの画面は UI 部品のテスト"]
  LOCAL --> STG
  PR --> STG["main の後・夜間（ステージング）<br/>本物の送信 → テスト用の受信箱から読む 1 本"]
```

Cognito だけは、カスタム送信者のトリガーを付ければ、送り先を自分で変えられる（[Cognito のメールのリンクを E2E で読む](cognito-email-link-e2e.md)）。

### 選択肢の比較

- **アプリの中で捕まえる（Rails の `:test`）**
  - 本物らしさ: 低（送信しない）
  - 速さ・安定: ◎
  - 準備: なし
  - 向いている場面: ①②の自動テスト
- **Mailpit（ローカルの SMTP）**
  - 本物らしさ: 中（SMTP まで本物）
  - 速さ・安定: ◎
  - 準備: Compose に 1 つ足す
  - 向いている場面: **自分のアプリが送るメールの E2E**。
    ローカル・PR
- **LocalStack の SES**
  - 本物らしさ: 中
  - 速さ・安定: ○
  - 準備: 認証トークン（2026-03〜）
  - 向いている場面: SES の API で送るコードを、差し替えずに試したいとき
- **受信箱のサービス（Mailosaur など）**
  - 本物らしさ: 高（インターネット経由で届く）
  - 速さ・安定: △（数秒〜）
  - 準備: 契約・API キー
  - 向いている場面: 認証基盤が送るメールの E2E。
    手早く始めたいとき
- **自分のドメインで受ける（SES の受信 → S3）**
  - 本物らしさ: 高
  - 速さ・安定: △（数秒〜）
  - 準備: ドメイン・MX・受信ルール・バケット
  - 向いている場面: 同上。
    外部のサービスを足したくない企業
- **送信を横取りするサービス（Mailtrap Email Sandbox）**
  - 本物らしさ: 中
  - 速さ・安定: ○
  - 準備: 契約
  - 向いている場面: ステージングの全部のメールを外に出したくないとき
- **SES のメールボックスシミュレーター**
  - 本物らしさ: — （中身は読めない）
  - 速さ・安定: ◎
  - 準備: なし
  - 向いている場面: バウンス・苦情の扱いの確認、負荷のテスト

- **おすすめ**: **Mailpit**（ローカル・PR）＋**自分のドメインの受信か受信箱のサービス**（夜間に 1〜3 本）
- Cognito のメールを、宛先を `example.com` のままクラウドの E2E で読む案は [Cognito のメールのリンクを E2E で読む](cognito-email-link-e2e.md)。
  カスタム送信者で VPC の Mailpit へ送る形や、S3 の権限なしで読む形を比べている
- 企業で外部のサービスを使いにくいなら、自分のドメインの受信にする。
  SES の受信は東京リージョンでも使える
- **SMS の認証コード**の受け取り方は [SMS の認証コードを E2E で受け取る](sms-code-e2e.md)で選ぶ。
  開発環境で登録を最後まで通す作り方は [会員登録の E2E を実際の AWS で通す](signup-e2e-on-aws.md)。
  受信ルール・権限・片付け・費用もそこにまとめた

### Compose に Mailpit を足す

```yaml
# compose.e2e.yml（抜粋）
services:
  mailpit:
    image: axllent/mailpit  # 実際はタグで版を固定する
    ports:
      - "8025:8025"  # Web の画面と API（ローカルで見るとき）
  api:
    environment:
      SMTP_ADDRESS: mailpit
      SMTP_PORT: "1025"  # Mailpit の SMTP
```

- Lambda が SES の API で送っているなら、E2E の環境だけ SMTP で送れるように、**送る部品を差し替え可能にしておく**（または LocalStack の SES を使う）
- 開発者もエージェントも、`http://localhost:8025` で届いたメールを目で確かめられる

### Mailpit から読む（Playwright）

```ts
// tests/e2e/support/mailpit.ts
const MAILPIT = process.env.MAILPIT_URL ?? 'http://mailpit:8025';

// 宛先に合う最新のメールの本文（テキスト）を、届くまで待って返す
export async function waitForMailText(to: string, timeoutMs = 30_000): Promise<string> {
  const query = encodeURIComponent(`to:"${to}"`);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await fetch(`${MAILPIT}/view/latest.txt?query=${query}`);
    if (res.ok) return await res.text();
    if (res.status !== 404) throw new Error(`Mailpit が ${res.status} を返した`);
    await new Promise((r) => setTimeout(r, 1_000));  // 404 はまだ届いていない
  }
  throw new Error(`メールが届かない: ${to}`);
}
```

### SES の受信（S3）から読む（Playwright）

```ts
// tests/e2e/support/s3-inbox.ts — 受信ルールで S3 に置かれた生のメールから読む
import { S3Client, ListObjectsV2Command, GetObjectCommand } from '@aws-sdk/client-s3';
import { simpleParser } from 'mailparser';

const s3 = new S3Client({});
const BUCKET = process.env.E2E_INBOX_BUCKET!;
const PREFIX = process.env.E2E_INBOX_PREFIX ?? 'inbox/';

// contains: 同じ宛先に何通も届くとき、本文に含まれる文字で選ぶ
export async function waitForMailTextInS3(
  to: string, since: Date, contains = '', timeoutMs = 90_000,
): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const list = await s3.send(new ListObjectsV2Command({ Bucket: BUCKET, Prefix: PREFIX }));
    const recent = (list.Contents ?? [])
      .filter((o) => o.LastModified !== undefined && o.LastModified >= since)
      .sort((a, b) => b.LastModified!.getTime() - a.LastModified!.getTime());
    for (const obj of recent) {
      const res = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: obj.Key! }));
      const mail = await simpleParser(await res.Body!.transformToString());
      const recipients = [mail.to].flat().map((a) => a?.text ?? '');
      const text = mail.text ?? '';
      if (recipients.some((t) => t.includes(to)) && text.includes(contains)) return text;
    }
    await new Promise((r) => setTimeout(r, 3_000));
  }
  throw new Error(`メールが届かない: ${to}`);
}

// Cognito の確認コードは 6 桁の数字
export const extractCode = (text: string): string => {
  const m = text.match(/\b(\d{6})\b/);
  if (!m) throw new Error('コードが見つからない');
  return m[1];
};
```

- バケットは**ライフサイクルで 1 日で消す**。
  コードやリンクは秘密と同じ扱い
- 受信ルールは**テスト用のサブドメイン**（例: `e2e-mail.<自社のドメイン>`）だけに付ける。
  本物の利用者のメールと混ぜない

---

## 4. 会員登録のテスト

### 確認コードをどう通すか

| 方法 | 内容 | 良いところ | 注意 |
|---|---|---|---|
| A. **受信箱から読む** | 本物の送信で届いたコードを入れる | 本番と同じ流れ。メールの設定ミス（送信元・テンプレート・SES の制限）も見つかる | 遅い。外部の都合で落ちる。送信の上限を使う |
| B. **管理 API で確認する** | `AdminConfirmSignUp` で確認済みにして先へ進む | 速く安定。メールを送らない設定のプールでも動く | コードの画面と、メールの設定は確かめられない |
| C. pre sign-up トリガーで自動確認 | テスト用のプールだけ、登録と同時に確認済みにする | テストユーザーを大量に作るのに便利 | **画面の流れが本番と変わる**（コードの画面が出ない）。登録の E2E には使わない |
| D. カスタム送信者のトリガー | テスト用のプールだけ、コードを Mailpit などへ送る | PR でもコードの画面まで通せる | KMS・暗号化の作り込みが大きい。本番と違う部品になる |
| E. テスト用のエンドポイント | サーバーに「送ったメール・コード」を返す口を作る（Cypress の勧めの 1 つ） | 自分のアプリが送るメールなら手軽 | 認証基盤のコードは取れない。**本番で無効になっていることをテストで確かめる** |

### おすすめの組み合わせ

| いつ | どこで | 流れ |
|---|---|---|
| PR（スモークに入れるなら） | Compose ＋ E2E 専用のユーザープール | 画面で登録 → **コードの画面が出る**まで → B で確認 → ログイン → 初期設定 → ホーム |
| main の後か夜間 | ステージング | 画面で登録 → **A で受信箱からコードを読んで入れる** → ログイン → 初期設定 → ホーム |
| 本番 | — | **会員登録の合成監視はしない**。本物のアカウントが増え、集計に混ざる。代わりに登録数の急な減少を監視する |

- **main の後か夜間か**は、送信の上限と回数で決める。
  実際の AWS だけで回すなら main の後（[費用の試算](e2e-playbook.md#8-費用)）、上限が心配なら夜間にする
- コードの画面の状態（間違い・期限切れ・再送）は、**UI 部品のテスト**で認証のライブラリの呼び出し（Amplify なら `confirmSignUp` など）をモックにして確かめる
- 利用規約の同意は「同意」の条件に当たるので、E2E でチェックを入れて進むことを確かめる。
  **同意の記録が残ること**は API のテストで確かめる

### 例（夜間の 1 本）

```ts
// tests/e2e/signup.spec.ts
import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { waitForMailTextInS3, extractCode } from './support/s3-inbox';

test('S-01 会員登録 → 確認コード → 初期設定 → ホーム', { tag: '@critical' }, async ({ page }) => {
  const email = `e2e-signup-${randomUUID().slice(0, 8)}@${process.env.E2E_MAIL_DOMAIN}`;
  const since = new Date();

  await page.goto('/signup');
  await page.getByLabel('メールアドレス').fill(email);
  await page.getByLabel('パスワード').fill(process.env.E2E_SIGNUP_PASSWORD!);
  await page.getByRole('checkbox', { name: '利用規約に同意する' }).check();
  await page.getByRole('button', { name: '登録する' }).click();

  const code = extractCode(await waitForMailTextInS3(email, since));
  await page.getByLabel('確認コード').fill(code);
  await page.getByRole('button', { name: '確認する' }).click();

  await expect(page).toHaveURL(/\/onboarding/);
  // 初期設定の流れは onboarding.spec.ts と同じ（ここでは最後まで進めてホームを確かめる）
});
```

- 作ったユーザーは、テストの最後か夜間の掃除で消す（[7. 使い捨てのユーザーと後片付け](#7-使い捨てのユーザーと後片付け)）

---

## 5. 初期設定（オンボーディング）のテスト

### 状態から始める

- 初期設定の E2E は、**「登録済み・初期設定はまだ」のユーザーを API で作って**から始める。
  会員登録の画面は通らない
- **ほかの E2E は「初期設定済み」のユーザー**から始める。
  初回の案内（ツアー・吹き出し）が出ると、ほかのテストの邪魔になる
- 「案内を見た」などの印がブラウザ（localStorage）にあるなら、`storageState` に入れておく

| 状態の作り方 | 良いところ | 注意 |
|---|---|---|
| アプリの普通の API で作る | 本番と同じ道を通る。テスト専用のコードが要らない | API が無い状態は作れない |
| テスト用のエンドポイント・シード | どんな状態でも作れる | 本番で無効なことをテストで確かめる |
| DB に直接入れる | 速い | テーブルの形に縛られ、変更で壊れやすい |

- おすすめは上から順。
  **テスト専用の口は、最後の手段**

### 何をどこで確かめるか

- **新しい利用者が、必須の項目を入れてホームに着く。再読み込みしても初期設定に戻らない**: **E2E 1 本**
- **スキップ・戻る・途中でやめて再開**: UI 部品のテスト（状態ごと）
- **入力の規則**: API の受け入れテスト ＋ 画面の検証関数のユニットテスト
- **2 回目のログインでは出ない**: API・統合テスト（初期設定済みの印）
- **通知・位置情報・カメラの許可**: 事前の説明の画面は UI 部品のテスト。
  E2E では `grantPermissions` で**先に許可して**進める。
  **ブラウザや OS の許可のダイアログそのもの**は自動で確かめにくいので、**実機でスプリントレビューのときに見る**
- **A/B テストやフラグで中身が変わる**: テストでは版を固定する

---

## 6. パスワード・メールアドレスの変更と退会

- **使い捨てのユーザーで行う**。
  共有のテストユーザーのパスワードを変えると、ほかのテストがログインできなくなる
- **認証基盤そのものの動きはテストしない**。
  確かめるのは、自分たちの設定と、画面と認証基盤のつなぎ目

- **ログイン中のパスワードの変更**
  - E2E で確かめること: 変更 → ログアウト → **新しいパスワードでログインできる**
  - E2E でやらないこと（置き場所）: 古いパスワードで入れないこと（認証基盤の責任）、規則に合わないときの表示（UI 部品）、通知メール（①②）
- **パスワードを忘れたとき**
  - E2E で確かめること: 夜間に 1 本: リセットを頼む → **受信箱のコード**で新しいパスワードにする → ログインできる
  - E2E でやらないこと（置き場所）: 何度も試したときの制限（認証基盤の回数の制限にかかり、テストユーザーが止まる）
- **メールアドレスの変更**
  - E2E で確かめること: 夜間に 1 本、または API のテストだけ: 新しいアドレスに届いたコードで確定する
  - E2E でやらないこと（置き場所）: 確定するまで元のアドレスが有効なこと（API。Cognito なら `AttributesRequireVerificationBeforeUpdate` の設定）
- **退会**
  - E2E で確かめること: 退会 → ログインできない、またはデータが見えない
  - E2E でやらないこと（置き場所）: 消すデータの範囲（API・統合）

### 使い捨てのユーザーを作るフィクスチャ（Cognito）

```ts
// tests/e2e/fixtures/fresh-user.ts — テストごとに作って、終わったら消す
// ユーザープールがメールアドレスをユーザー名にしている前提
import { test as base } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  CognitoIdentityProviderClient,
  AdminCreateUserCommand,
  AdminSetUserPasswordCommand,
  AdminDeleteUserCommand,
} from '@aws-sdk/client-cognito-identity-provider';

const cognito = new CognitoIdentityProviderClient({});
const POOL_ID = process.env.E2E_POOL_ID!;

export const test = base.extend<{ freshUser: { email: string; password: string } }>({
  freshUser: async ({}, use, testInfo) => {
    const email = `e2e-${process.env.RUN_ID ?? 'local'}-${testInfo.workerIndex}-${randomUUID().slice(0, 8)}@example.com`;
    const password = `Pw-${randomUUID()}`;
    await cognito.send(new AdminCreateUserCommand({
      UserPoolId: POOL_ID,
      Username: email,
      MessageAction: 'SUPPRESS',  // 招待メールを送らない
      UserAttributes: [
        { Name: 'email', Value: email },
        { Name: 'email_verified', Value: 'true' },
      ],
    }));
    await cognito.send(new AdminSetUserPasswordCommand({
      UserPoolId: POOL_ID, Username: email, Password: password, Permanent: true,
    }));

    await use({ email, password });

    await cognito.send(new AdminDeleteUserCommand({ UserPoolId: POOL_ID, Username: email }));
  },
});
```

- メールを送らないプール（PR 用）なら、宛先は `example.com` でよい。
  **メールを送る環境では、自分たちが受け取れるドメイン**にする（[8. 落とし穴](#8-落とし穴とセキュリティ)）
- アプリの DB にもユーザーの行ができるなら、そちらも消す
- **`AdminCreateUser` で作ると、確認後（post confirmation）のトリガーが動かない**。
  トリガーでアプリの DB に会員を作っているなら、`SignUp` ＋ `AdminConfirmSignUp` で作る（[確認後のトリガー](memory-token-e2e.md#6-確認後のトリガー)）

---

## 7. 使い捨てのユーザーと後片付け

- **名前に印**: `e2e-<実行 ID>-<ワーカー>-<乱数>@...` のように、**決まった前置き**を付ける。
  SES のシミュレーターに送るなら `success+e2e-<実行 ID>-<乱数>@simulator.amazonses.com` にする
- **テストの最後に消す**: フィクスチャの後片付けで `AdminDeleteUser`。
  アプリの DB の行も消す
- **夜間に掃除する**: テストが途中で落ちると消えない。
  `ListUsers` の前方一致（`email ^= "e2e-"`、シミュレーターなら `"success+e2e-"`）で探し、古いものを消すジョブを毎晩動かす。
  テストの最後に消さず、夜にまとめて消すだけでもよい
- **集計から外す**: ステージングでも、分析・お知らせの配信・ポイントの対象から外す印を付ける
- CI の runner に管理用 API を持たせずに作る・消す方法と、DB の片付けは [E2E の状態づくりと後片付け](test-state-and-cleanup.md)

---

## 8. 落とし穴とセキュリティ

- **Cognito の既定のメールは、AWS アカウント全体で 1 日 50 通**: 夜間のテストと手での確認で、すぐ使い切る。
  メールを送る環境のプールは**自分の SES の設定**にする
- **SES のサンドボックス**: 検証済みのアドレス・ドメインとシミュレーターにしか送れない。
  テスト用の受信ドメインを SES で検証しておく
- **存在しないアドレスへの送信**: `example.com` などに本当に送ると、SES の**バウンス率**が上がるおそれがある。
  届けたくないだけなら**メールボックスシミュレーター**に送る（[宛先の選び方](test-state-and-cleanup.md#宛先の選び方)）
- 本番に**テスト用の仕組み**が残る: 自動で確認済みにするトリガー・テスト用のエンドポイント・CAPTCHA のテスト用キーは、**テスト用の環境の設定だけ**に置く。
  本番の設定に無いことを CI で確かめる
- **CAPTCHA でテストが止まる**: テスト用の環境は reCAPTCHA・Turnstile の**テスト用のキー**にする。
  CAPTCHA そのものは確かめない
- **「最新のメール」を読んで、別のテストのメールを拾う**: **宛先で絞る**。
  テストごとに違うアドレスを使う
- **到着を固定の時間だけ待つ**: 届くまで繰り返し確かめ、上限で失敗にする。
  失敗のメッセージで「届かない」と「中身が違う」を分ける
- **受信箱の中身が漏れる**: コードやリンクはパスワードと同じ重さ。
  受信箱の API キーやバケットは権限を絞り、すぐ消す
- **本物の個人情報**: 名前・電話番号などは架空のものにする

---

## 9. AI エージェントに任せるとき

- エージェントの**確認のループ**: 手元の Compose の Mailpit（`http://localhost:8025`）を、ブラウザの操作（Playwright MCP など）で開かせ、届いたメールを確かめさせる。
  使い捨ての確認なので、E2E の本数には入れない
- エージェントに書かせてよいもの: ①②のテスト、メールのプレビュー、受信箱のヘルパー、後片付けのジョブ
- 人が決めるもの: **いつ・誰に・どの文言で送るか**（PO の例）、重要な流れの一覧
- エージェントに渡さないもの: 本物の受信箱の API キー、ステージングの管理 API の権限、本番の認証基盤（[エージェントへの指示](agent-instructions.md)）
