# SMS の認証コードをテストする仕組み（事実）

> - **結論**: 日本にはテスト用の番号が見つからず、AWS のシミュレーターでもコードは読めない。
> - **読むとき**: Cognito の SMS の送り方・サンドボックス・番号・外部のサービスの仕様を確かめるとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

> **事実のまとめ**。
> AWS・番号を管理する機関・各サービスの公式の文書にある内容を並べる。
> どの案を選ぶかは [SMS の認証コードを E2E で受け取る](../design/sms-code-e2e.md) に分ける。
> 調べた日: 2026-12-21（2027-01-02 に、AWS・Firebase・Clerk・Supabase・Mailosaur・Twilio のページを見直した）

## まとめ

- **送る経路は 2 つ**: SNS 経由と、End User Messaging SMS を直接呼ぶ形。
  プールが使うのは一度に 1 つ
- **サンドボックス**: 宛先は確認済みの番号 10 件まで、月 1 USD まで。
  リージョンごとに入る
- **架空用の番号**: 米国・カナダと英国にはある。
  日本には見つからない
- **シミュレーター**: 送信のイベントは出るが、受信箱は無い。
  宛先の一覧に日本は無い
- **固定の番号とコード**: Firebase・Clerk・Supabase にはある。
  Cognito では見つからなかった

SMS を Lambda に渡すトリガー（Custom SMS sender）の仕様は、[Cognito のメッセージのトリガー](aws-signup-e2e-services.md#1-cognito-のメッセージのトリガー) にまとめている。

---

## 1. Cognito が SMS を送る仕組み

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

---

## 2. サンドボックスの制約

- **リージョンごとに入る**: SMS を初めて設定したリージョンで、アカウントは SMS のサンドボックスに入る
- **宛先は確認済みだけ**: 確認済みの番号は 10 件まで。
  確認には、その番号の端末で受けたコードを入れる
- **月 1 ドル**: SMS の月の支出の上限は 1.00 USD
- **24 時間は消せない**: 足した宛先は、24 時間たつまで消せない
- **国ごとの決まりも効く**: サンドボックスでも、宛先の国の決まりはそのまま効く。
  たとえば米国の番号へ送るには、先に米国の番号（10DLC・フリーダイヤルなど）を取って登録する
- **抜けるには申請**: リージョンごとに、サポートへ本番のアクセスを申請する
- **状態はプールに出る**: プールの `SmsConfigurationFailure` に `SNSSandbox` と出ることがある

出典:

- [SMS/MMS and Voice sandbox](https://docs.aws.amazon.com/sms-voice/latest/userguide/sandbox.html)
- [Add a destination phone number while in the sandbox](https://docs.aws.amazon.com/sms-voice/latest/userguide/verify-destination-phone-number.html)
- [Using the Amazon SNS SMS sandbox](https://docs.aws.amazon.com/sns/latest/dg/sns-sms-sandbox.html)
- [Supported countries and regions for SMS](https://docs.aws.amazon.com/sms-voice/latest/userguide/phone-numbers-sms-by-country.html)
- [UserPoolType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_UserPoolType.html)

---

## 3. 日本宛ての SMS

- 日本では送信者 ID とショートコードを使え、ロングコードは使えない。
  送信者 ID の登録が要るとは書かれていない（国別の表）
- 日本語の SMS は 70 字で 1 パート。
  超えると 1 パート 67 字に分かれ、パートの数だけ課金される
- **Protect の設定**で、国ごとに送信を止められる。
  番号ごとの例外（通す・止める）も持てる
- `SendTextMessage` の `DryRun` は、送らずに確かめる指定で、課金されない
- 1 パートの単価は [料金](aws-signup-e2e-services.md#7-料金) にある

出典: [国別の表](https://docs.aws.amazon.com/sms-voice/latest/userguide/phone-numbers-sms-by-country.html)、[文字数](https://docs.aws.amazon.com/sms-voice/latest/userguide/sms-limitations-character.html)、[Protect](https://docs.aws.amazon.com/sms-voice/latest/userguide/protect.html)、[SendTextMessage](https://docs.aws.amazon.com/pinpoint/latest/apireference_smsvoicev2/API_SendTextMessage.html)

---

## 4. 予約された電話番号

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
2027-01-02 は、この 2 つのページを開けず、確かめ直していない。

出典:

- [NANPA: 555 Line Numbers](https://nanpa.com/numbering/555-line-numbers)
- [Wikipedia: 555 (telephone number)](https://en.wikipedia.org/wiki/555_(telephone_number))（補足）
- [Ofcom: Telephone numbers for use in TV and radio drama programmes](https://www.ofcom.org.uk/phones-and-broadband/phone-numbers/numbers-for-drama)
- [総務省: 電気通信番号指定状況](https://www.soumu.go.jp/main_sosiki/joho_tsusin/top/tel_number/number_shitei.html)

---

## 5. シミュレーターの番号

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
- **受信箱ではない**: 出るのは送信のイベントで、届いた本文を読む API は文書に無い

出典:

- [Simulator phone numbers in AWS End User Messaging SMS](https://docs.aws.amazon.com/sms-voice/latest/userguide/test-phone-numbers.html)
- [RequestPhoneNumber の NumberType](https://docs.aws.amazon.com/pinpoint/latest/apireference_smsvoicev2/API_RequestPhoneNumber.html)
- [SMS message settings for Amazon Cognito user pools](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-sms-settings.html)
- [AWS End User Messaging の料金](https://aws.amazon.com/end-user-messaging/pricing/)

---

## 6. ほかのサービスのテスト用の番号

認証のサービスには、テスト用の番号とコードを持つものがある。

- **Firebase Authentication**: コンソールで、架空の番号とコードを 10 個まで決める。
  SMS は送らず、決めたコードで通る。
  できた ID トークンは本物と同じ署名なので、番号とコードは秘密にして入れ替える
- **Firebase の Auth のエミュレーター**: SMS を送らず、コードをエミュレーターを動かした端末に出す。
  エミュレーター専用の REST API でもコードを取れる
- **Clerk**: テストモードでは、`+1 (XXX) 555-0100`〜`0199` がテスト用の番号。
  SMS は送らず、コードはどれも `424242`
- **Supabase Auth**: 「番号=コード」の組を決める。
  有効な期限を付ける。
  電話の MFA には効かず、本物の SMS を送る
- **Cognito**: 同じ機能は文書で見つからなかった

出典:

- [Firebase: Test with fictional phone numbers](https://firebase.google.com/docs/auth/web/phone-auth#test-with-fictional-phone-numbers)
- [Firebase: Connect your app to the Authentication Emulator](https://firebase.google.com/docs/emulator-suite/connect_auth)
- [Clerk: Test emails and phones](https://clerk.com/docs/guides/development/testing/test-emails-and-phones)
- [Supabase: Test auth flows](https://supabase.com/docs/guides/auth/testing-auth-flows)

---

## 7. 受信用の実番号サービス

- **Mailosaur**: 番号を受信箱に結び付け、届いた SMS をメールと同じ API で読める。
  すぐ使えるのは英国・米国・カナダの番号で、ほかの国は相談（規制の手続きが要ることがある）。
  SMS を含むプランは年払いで月 87.50 USD から、標準の番号は 15 個まで
- **Twilio**: 番号を買い、受けた SMS を API で読む。
  テスト用の資格情報で試せるのは、番号の購入と送信などだけで、受信は試せない。
  米国の番号は月 1.15 USD、受信は 1 通 0.0093 USD（2026-12 時点の額）
- **Twilio の日本向け**: 国内のロングコードは「Not Supported」。
  国内の経路（Domestic gateway）は、営業への問い合わせが要る
- **送る側の料金も要る**: Cognito から本物の番号へ送るので、AWS の SMS の料金が 1 通ごとにかかる。
  米国の番号へ送るなら、米国の発信元（10DLC は月 1 USD と登録の月額、フリーダイヤルは月 2 USD）も借りる

出典:

- [Mailosaur: SMS testing](https://mailosaur.com/docs/sms-testing)、[Test phone numbers](https://mailosaur.com/docs/sms-testing/phone-numbers)、[料金](https://mailosaur.com/pricing)
- [Twilio: Test credentials](https://www.twilio.com/docs/iam/test-credentials)、[Japan SMS guidelines](https://www.twilio.com/en-us/guidelines/jp/sms)、[米国の SMS の料金](https://www.twilio.com/en-us/sms/pricing/us)
- [AWS End User Messaging の料金](https://aws.amazon.com/end-user-messaging/pricing/)
