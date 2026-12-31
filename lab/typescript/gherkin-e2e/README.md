# gherkin-e2e

> - **結論**: シナリオは「何をして何が見えるか」だけを日本語の Gherkin で書き、画面の触り方は 1 つのファイルに閉じ込める。
> - **読むとき**: E2E のシナリオを、読める仕様のまま playwright-bdd で動かしたいとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

E2E のシナリオを日本語の Gherkin で持ち、[playwright-bdd](https://vitalets.github.io/playwright-bdd/) で動かす見本。
題材は、架空のアプリ「デモ予定帳」の会員登録・ログイン・パスワードの再設定と、予定の管理。

## まとめ

- **流れごとに 2 本まで**: 正常 1 本と、代表的な失敗 1 本に絞る。
  [流れの一覧](#流れの一覧)から、近いものを手本にする
- **3 層に分ける**: シナリオ（`features/`）→ 手順のコード（`steps/`）→ 画面の触り方（`support/`）。
  画面の作りが変わっても、シナリオは変えない
- **コードは本物を送らずに受け取る**: メールと SMS の送り先を手元の受信箱に替え、テストはそこから読む
- **AI に任せるのは手順のコードから下**: シナリオは人が承認し、AI に変えさせない

確かめた版は、playwright-bdd 10.0.0・Playwright 1.66.1・Node 22（2026-12-31）。

## 動かし方

```bash
npm ci
npx playwright install chromium   # 初回だけ
npm run e2e                       # .feature からテストを作り、動かす
npx playwright show-report        # 結果を見る
```

- 画面を手で触るなら `npm run demo`。
  受信箱の URL も表示され、届いたコードを読める
- `npm run watch` を動かしておくと、保存のたびにテストを作り直す
- 1 つの流れだけなら `npm run e2e -- --grep @login`

## 中身

```text
features/   シナリオ。流れごとに 1 ファイル。人が読んで承認する
steps/      手順のコード。シナリオの 1 文と support/ をつなぐ
support/    画面の触り方・受信箱の読み方・前提の作り方・フィクスチャ
demo/       デモの画面（app.ts）と、メールと SMS の受信箱（inbox.ts）
```

`.features-gen/` は `bddgen` が作るテスト。
git に入れず、手でも直さない。

### 流れの一覧

| 流れ | 見どころ |
|---|---|
| [会員登録](features/signup.feature) | メールのコードを受け取る |
| [ログイン](features/login.feature) | SMS のコードを受け取る |
| [パスワードの再設定](features/password-reset.feature) | 同じ宛先に届く 2 通目のコード |
| [ログインが要る画面](features/access.feature) | 開こうとした画面に進む |
| [予定の追加](features/schedule-add.feature) | 入力を表（DataTable）で渡す |
| [予定の変更と削除](features/schedule-change.feature) | 画面を通さない前提・ほかの会員 |
| [予定の絞り込み](features/schedule-filter.feature) | 値を変えて回す |

---

## 1. Gherkin の書き方

```gherkin
# language: ja
@login
機能: ログイン

  シナリオ: パスワードが違うとログインできない
    前提 携帯電話番号を登録した会員である
    もし 違うパスワードでログインする
    ならば 「メールアドレスかパスワードが違います」というエラーが表示される
    かつ ホームは見られないままである
```

- 1 行目に `# language: ja` を書くと、日本語のキーワードを使える
- **前提**は始まりの状態、**もし**は利用者がすること、**ならば**は利用者に見える結果
- ボタン・入力欄・URL・セレクターは書かない。
  迷ったら「画面の作りが変わったら、この文も変えるか」と問い、変えるなら `support/` に入れる
- 失敗のシナリオは、エラーの文言だけでなく「できないままである」ことも確かめる
- 入力の規則の細かい組み合わせは書かない。
  単体テストや API のテストに任せる（[E2E の範囲](../../../notes/testing/design/e2e-scope.md)）

### 形の使い分け

- **背景**: ファイルの全部のシナリオに要る前提だけを入れる。
  1 本でも要らないものがあれば、シナリオに書く
- **表**: 1 つの操作で決める値が多いときに使う。
  見出しは、利用者に見える言葉にする
- **シナリオアウトライン**: 手順が同じで、値だけが違うときに使う。
  行の数だけブラウザーが動くので、代表の 2〜3 行にする
- **アウトラインの名前**: `<種類>` のように列の名前を入れる。
  入れないと、テストの名前が `Example #1` になり、行を足すと番号がずれる

キーワードの一覧は[シナリオの書き方の形式](../../../notes/spec-to-e2e/facts/scenario-formats.md)にある。

## 2. playwright-bdd の書き方

`bddgen` が `.feature` から Playwright のテストを作り、`playwright test` がそれを動かす。
トレース・並列・レポートは、Playwright のものをそのまま使える。

```ts
// steps/login.steps.ts
When('正しいパスワードでログインする', async ({ screens, person }) => {
  await screens.login(person.email, person.password);
});
```

- 第 1 引数はフィクスチャ、第 2 引数からは文の中の値
- ステップの間で渡す値は、フィクスチャに持たせる。
  この見本の `person` は、シナリオごとに新しく作る 1 人
- `test` は `playwright-bdd` から import して広げる。
  書き出すファイル（`support/fixtures.ts`）を、設定の `steps` にも入れる。
  入れないと `Can't guess test instance` で止まる

### 前提は画面を通さずに作る

- 「会員としてログインしている」や「予定がある」は、[画面と同じ送り先を呼んで](support/setup.ts)作る。
  速く、ほかの流れの画面が壊れても巻き込まれない
- ログインの状態は、`context.setStorageState()` でブラウザーに渡す（Playwright 1.59 から）
- シナリオごとに新しい会員を作るので、予定は混ざらず、並列に動かせる。
  片付けは、デモの画面を止めれば消えるので書いていない
- DB に残るアプリでは、片付けも要る（[E2E の状態づくりと後片付け](../../../notes/testing/design/test-state-and-cleanup.md)）

### 設定

[設定](playwright.config.ts)で、既定から変えたもの:

| 設定 | 効き目 |
|---|---|
| `matchKeywords: true` | 「前提」用の文を「もし」に書くと止まる |
| `sourceMaps: true` | レポートと VS Code が `.feature` の行を指す |

`sourceMaps` は v10 で入った。
VS Code で使うには、Playwright の拡張機能の 1.1.20 以上が要る。

### 日本語でつまずく所

- **`/` の言いかえ**: Cucumber Expressions の `メール/SMS` は、空白で区切られた語どうしの言いかえになる。
  空白のない日本語では思った所で切れないので、[型を定義する](support/fixtures.ts)（`{届け先}`）
- **`{string}`**: 合うのは `"…"` と `'…'` だけ。
  「…」を使うなら、これも型にする（`{文言}`）
- **半角の `(` `{` `/`**: 特別な意味を持つ。
  文では全角を使うか、避ける

v10 には、言いかえを 1 文で書ける BDD Expressions もある。
まだ Experimental なので、この見本では使っていない。

## 3. 手順の言い回しをそろえるコツ

- **書く前に一覧を見る**: `npm run steps` で、いまある文が全部出る。
  合う文があれば使い、なければ足す
- **主語と文末をそろえる**: 主語は利用者にして省く。
  前提は「〜である・〜ている」、もしは「〜する」、ならばは「〜される・〜である」
- **1 つのことを 1 つの言葉で**: 「会員登録」と「サインアップ」、「確認コード」と「認証コード」を混ぜない
- **値だけが違う文は 1 つにする**: `{届け先}に届いた確認コードを入力する` は、会員登録・ログイン・再設定で使う
- **何でもできる文にしない**: `{string}を押す` のような文は、シナリオを画面の操作に戻してしまう
- **使わない文を残さない**: `npm run steps:unused` で見つける。
  CI でも、残っていれば失敗にする

言い回しがずれた文は、テストを作る段階で `Missing step definitions` と出て止まる。

## 4. AI に手順のコードを書かせるとき

| 作るもの | 書く | 決める |
|---|---|---|
| `features/` | AI がドラフト | 人が承認する |
| `steps/` と `support/` | AI | 人が差分を見る |
| `.features-gen/` | `bddgen` | 見ない |

頼み方の例:

```text
features/login.feature を動かす手順のコードを書いてください。
- features/ は変えない。変えないと書けないなら、止まって理由を伝える
- 先に npm run steps を見て、いまある文を使う
- 画面の触り方は support/ の screens.ts と schedule-screens.ts にだけ書く。getByRole と getByLabel を使う
- 固定の時間で待たない
- npm run typecheck と npm run e2e が通るまで直す
```

- 落ちたテストを直させるときも、`features/` の期待する結果は変えさせない。
  変えるのは仕様が変わったときで、人が決める
- 頼むだけでなく、編集の禁止や CODEOWNERS でも守る（[エージェントへの指示](../../../notes/testing/design/agent-instructions.md)）
- できたテストは、アプリをわざと壊して落ちるかを確かめる。
  この見本では、コードの照合・ほかの会員の予定の保護・絞り込みなどを 1 つずつ外し、対応するシナリオが落ちることを見た
- playwright-bdd には[公式のスキル](https://vitalets.github.io/playwright-bdd/#/getting-started/agent-skill)もある。
  先に `.feature` の承認を取ってから実装に進む作りで、分担の考え方は同じ

## 5. メールと SMS のコード

```mermaid
flowchart TB
  A["アプリ"] -->|"コードを送る"| I["手元の受信箱<br/>demo/inbox.ts"]
  T["テスト"] -->|"宛先で読む"| I
  T -->|"コードを入力"| A
```

- 替えるのは送り先だけ。
  アプリには「テストのときはコードを返す」のような裏口を作らない
- 宛先はシナリオごとに新しくする。
  並列に動かしても、ほかのシナリオのコードを読まない
- 同じ宛先に 2 通目が届く流れでは、読み終えた数を覚えて、前のコードを読まない（[inbox.ts](support/inbox.ts)）
- 届くまでは `expect.poll` で待つ。
  固定の秒数で待たない
- メールの宛先は、説明用のドメイン（`example.com`）にする
- 自分のアプリに入れるなら、メールは Mailpit のような SMTP の受け口に、SMS は送信の API のモックに替える。
  本当に届くかは、別に少ない本数で確かめる（[会員登録とメール](../../../notes/testing/design/signup-onboarding-email-tests.md)）

`demo/` は E2E の相手をするための最小の作りで、認証の手本ではない。
コードの期限や入力の回数の制限などは省いている。

## 6. CI での動かし方

[ワークフロー](../../../.github/workflows/gherkin-e2e-check.yml)は、次の順に動かす。

1. `npm ci` と型の検査
2. `npx bddgen` で、手順のない文がないかを見る。
   ブラウザーを入れる前に、数秒で分かる
3. 使っていない手順がないかを見る
4. Chromium を入れ、テストを動かす
5. レポートを artifact に残す。
   落ちたときは、トレースも入る

- `.features-gen/` は git に無いので、`playwright test` の前に必ず `bddgen` を動かす
- リトライは 0 にしている。
  不安定なテストを隠さず、原因を直すため
- 本数が増えたら、PR では `npm run e2e -- --grep @critical` で重要な流れに絞る

## 7. Test Agents の specs/ との違い

[Playwright Test Agents](https://playwright.dev/docs/test-agents) は、planner がアプリを触って `specs/*.md` に計画を書き、generator がテストにする。
どちらも人が読める文書だが、役割が違う。
どちらも使わず、日本語のテスト名だけで持つ案との比べ方は [シナリオの持ち方](../../../notes/testing/design/e2e-playbook.md#4-シナリオの持ち方) にある。

| 観点 | `.feature`（この見本） | `specs/*.md` |
|---|---|---|
| 中身 | 振る舞いと見える結果 | 画面の操作の手順と結果 |
| テストとの関係 | そのまま動く | 元にしてコードを作る |
| ずれたとき | 生成が止まる | 自動では分からない |
| 元になるもの | 人が決めた仕様 | いま動いているアプリ |
| 手間 | 手順のコードの保守 | コードの生成と見直し |

- 「自動では分からない」のは、計画の文とテストの間に、機械でつながる所がないため。
  作ったテストの先頭に `// spec:` のコメントが付くだけ
- planner は、いまの画面を見て計画を書く。
  いまのバグも、正しい動きとして書かれることがある
- **使い分け**: 仕様として残し、エンジニア以外とも読む重要な流れは `.feature`。
  いまある画面を広く調べてテストを増やすなら Test Agents
- 一緒に使うなら、planner の計画は候補を探す材料にし、残す流れだけを人が `.feature` に書き直す
- healer は、機能が壊れていると判断したテストをスキップにすることがある。
  `.features-gen/` ではなく `steps/` と `support/` を直させ、スキップは人が見る

---

## 出典

- [playwright-bdd v10 のリリースノート](https://vitalets.github.io/playwright-bdd/#/release-notes/v10)
- [playwright-bdd の DataTable](https://vitalets.github.io/playwright-bdd/#/writing-steps/data-tables)・[アウトラインの名前](https://vitalets.github.io/playwright-bdd/#/writing-features/customize-examples-title)・[認証](https://vitalets.github.io/playwright-bdd/#/guides/authentication)
- [playwright-bdd の設定の一覧](https://vitalets.github.io/playwright-bdd/#/configuration/options)
- [Playwright のリリースノート](https://playwright.dev/docs/release-notes)
- [Playwright Test Agents](https://playwright.dev/docs/test-agents)
- [Cucumber の「Writing better Gherkin」](https://cucumber.io/docs/bdd/better-gherkin/)
- [Cucumber Expressions](https://github.com/cucumber/cucumber-expressions)
