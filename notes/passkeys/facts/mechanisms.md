# 事実: ログイン方式の仕組み

> - **結論**: パスキーは秘密をサーバーに送らないのでフィッシングに強く、パスワードとワンタイムコードは耐性がない。
> - **読むとき**: ログイン方式の仕組みと、NIST の要件の根拠を確かめるとき。
> - **判断ガイド**: [認証・ログイン](../../../guides/auth.md)

パスワード・ワンタイムコード・パスキー、それと端末の PIN・生体認証が、それぞれ何をしているか。
公式のドキュメントと NIST の基準に書かれていることだけを書く（推測は [design/](../design/pin-and-choices.md) に書く）。

## まとめ

| 方式 | 何を照合するか | 秘密はどこにあるか | フィッシング耐性（NIST） |
|---|---|---|---|
| パスワード | 入力した文字列をサーバーで照合 | 利用者の頭とサーバーの両方（共有） | なし |
| ワンタイムコード（SMS・認証アプリ） | 入力したコードをサーバーで照合 | 利用者の端末とサーバー | なし |
| パスキー | 端末が作った署名を、サーバーが公開鍵で検証 | 秘密鍵は端末（または同期先）だけ。サーバーは公開鍵だけ | あり |

- パスキーの **PIN・生体認証は、端末の中の秘密鍵を使えるようにするためのもの**で、サーバーには送られない（Microsoft）
- NIST は、この「鍵を開ける PIN」を **数字だけ・4 文字以上（6 文字以上を推奨）でよい**とし、代わりに **連続の失敗を 10 回までに制限**することを求めている
- 同期するパスキーは、NIST の基準では **AAL2 まで**（最も厳しい AAL3 では使えない）

---

## 1. パスワード

```mermaid
sequenceDiagram
  participant U as 利用者
  participant S as サーバー
  U->>S: ID とパスワードを送る
  S->>S: 保存してあるハッシュと照合
  S-->>U: ログイン成功
```

- NIST SP 800-63B-4 は「Passwords are not phishing-resistant.」としている（3.1.1）
- パスワードの長さの要件（3.1.1.2）
  - **単独の認証要素なら 15 文字以上**（SHALL）
  - 多要素認証の一部としてだけ使うなら、短くてもよいが **8 文字以上**（SHALL）
  - 最大は 64 文字以上を許すべき（SHOULD）
- 文字種の組み合わせ（英大文字・数字・記号を混ぜる、など）を **求めてはいけない**（SHALL NOT）
- 定期的な変更を **求めてはいけない**（SHALL NOT）。
  漏れた証拠があるときは変えさせる
- 代わりに、漏えいしたパスワードや辞書の単語の一覧（ブロックリスト）と照合する

## 2. ワンタイムコード（SMS・メール・認証アプリ）

- NIST は、手で入力する方式をフィッシング耐性ありとは **見なさない** としている（3.2.5）
  > Authenticators that involve the manual entry of an authenticator output
  > (e.g., out-of-band and OTP authenticators) SHALL NOT be considered phishing-resistant
- 認証アプリなどのワンタイムパスワード（OTP）: 「OTP authentication is not phishing-resistant.」（3.1.4・3.1.5）
- SMS などの別経路（out-of-band）: 「Out-of-band authentication is not phishing-resistant.」（3.1.3.1）
  - 電話網（SMS・音声）を使うものは「制限付き（restricted）」の扱い（3.1.3.3）
  - **メールを別経路の認証に使ってはいけない**（3.1.3.1、SHALL NOT）

## 3. パスキー

### 定義（FIDO Alliance）

- パスキーは **FIDO の認証情報**で、端末のロックを解除するのと同じ方法でアプリやサイトにサインインできるもの
- 公開鍵暗号を使い、**サーバーと共有する秘密がない**（no shared secrets）
- 裏側の標準は FIDO2（WebAuthn と CTAP）
- 端末どうしで同期するパスキーと、1 台の端末に固定されたパスキー（device-bound）がある

### ログインの流れ

```mermaid
sequenceDiagram
  participant U as 利用者
  participant D as 端末（ブラウザと安全なチップ）
  participant S as サーバー
  S->>D: チャレンジ（毎回ちがう乱数）
  D->>U: PIN か生体認証を求める
  U->>D: PIN を入力（端末の中だけで確認）
  D->>D: サイトのドメインに対応する秘密鍵で署名
  D->>S: 署名だけを送る
  S->>S: 登録時に受け取った公開鍵で検証
  S-->>U: ログイン成功
```

### フィッシング耐性の理由（NIST 3.2.5）

- フィッシング耐性には暗号を使う認証が必要（「Phishing resistance requires single- or multi-factor cryptographic authentication.」）
- 方法は 2 つ: **channel binding**（例: クライアント証明書の TLS）と **verifier name binding**（例: **WebAuthn**）
  - verifier name binding は、署名に「どのサイトに対してか」を結びつけるもの。
    偽のドメインでは本物のサイト用の署名が作られない
- NIST は AAL2 で **少なくとも 1 つはフィッシング耐性のある方法を用意する**ことをサーバー側に求めている（2.2.2）。
  AAL3 では必須（2.3）

## 4. 端末の PIN と生体認証

Windows Hello の例

Microsoft の Windows Hello for Business の FAQ より。

- **端末に結びつく**: 「A PIN is tied to a device」。
  設定した端末でしか使えず、ほかの端末では役に立たない
- **端末の外に出ない**: 「A PIN is local to the device, never transmitted anywhere, and it isn't stored on the server.」。
  PIN は端末の秘密鍵を開けるために使い、送るのは署名されたリクエスト
- **ハードウェアが守る**: 「A PIN is backed by hardware」。
  鍵は TPM の中で作られ、保持される
- **総当たり対策**: 「The TPM has anti-hammering features that thwart brute-force PIN attacks」。
  間違いが続くとロックし、再起動ごとに待ち時間が伸びる
- **長さの話ではない**:
  > The statement A PIN is stronger than a password is not directed at the strength of the entropy used by the PIN.
- **生体情報**: 登録した情報は端末ごとで、端末の外に出ない。
  Microsoft に送る診断データに生体情報は含まれない

### NIST の「鍵を開ける秘密」の要件

原文では activation secret と呼ぶ（3.2.10）。

- **4 文字以上**（SHALL）、**6 文字以上を推奨**（SHOULD）
- **数字だけ（PIN）でもよい**（「Activation secrets MAY be entirely numeric」）
- **連続の失敗を 10 回までに制限**（SHALL）。
  上限に達したら、その認証器は使えなくなり、別の方法での認証が必要
- よくある値の一覧（ブロックリスト）で弾くべき（SHOULD）

参考: 回数の定めがない一般の認証では、連続の失敗は 100 回までに制限する（3.2.2）。

## 5. 同期するパスキーと、端末に固定したパスキー

- **鍵の置き場所**
  - 同期するパスキー: Apple・Google などのアカウントを通じて、複数の端末に同期
  - 端末に固定したパスキー（セキュリティキーなど）: 1 台の端末・キーの中だけ
- **NIST の扱い**
  - 同期するパスキー: 鍵が持ち出せる（exportable）ので **AAL2 まで**。
    AAL3 では使えない（2.3.2・3.2.13）
  - 端末に固定したパスキー（セキュリティキーなど）: AAL3 で使える
- **同期の仕組みへの要件**（付録 B）
  - 同期先に置く鍵は、暗号化して保存する（SHALL）
  - 同期先の鍵を使うときは、**AAL2 相当の多要素認証**で守る（SHALL）

Apple の説明（サポート記事「About the security of passkeys」、2026-12-23 に検索結果の抜粋で確認）:

- パスキーは WebAuthn の標準に基づく
- iCloud キーチェーンで同期し、**エンドツーエンドで暗号化**される。
  総当たりへの回数制限がある
- iCloud キーチェーンを使う Apple アカウントには **2 ファクタ認証が必須**

---

## 確認できなかったこと

- Apple のサポート記事は検索結果の抜粋で確かめた。
  本文全体は読んでいない
- Google パスワードマネージャーでのパスキーの同期の仕組みは、今回は読んでいない

## 出典

- [NIST SP 800-63B-4（Digital Identity Guidelines: Authentication and Authenticator Management）](https://pages.nist.gov/800-63-4/sp800-63b.html):
  パスワードの長さ・フィッシング耐性・同期できる認証器・activation secret の要件。
  2025 年 7 月に最終版（[CSRC の記録](https://csrc.nist.gov/pubs/sp/800/63/B/4/final)）
- [FIDO Alliance: Passkeys](https://fidoalliance.org/passkeys/): パスキーの定義・公開鍵暗号・共有秘密がないこと・同期と端末固定
- [Microsoft Learn: Common questions about Windows Hello for Business](https://learn.microsoft.com/en-us/windows/security/identity-protection/hello-for-business/faq): PIN がパスワードより安全とされる理由・TPM の総当たり対策・生体情報の扱い
- [Apple: About the security of passkeys](https://support.apple.com/en-gb/102195): iCloud キーチェーンでの同期・エンドツーエンド暗号化・2 ファクタ認証が必須
