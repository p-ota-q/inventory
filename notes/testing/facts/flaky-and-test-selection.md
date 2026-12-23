# flaky の原因・テストの選択・トレースを使ったテスト

> - **結論**: 不安定の原因は、分離の不足・非同期・外のサービス・時刻・資源の漏れの 5 つ。
> - **読むとき**: 不安定なテストの原因と、回すテストを選ぶ仕組みの出典が要るとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

> **事実のまとめ**。
> テストが増えたときに「信頼できるまま、速く回す」ための事実を並べる。
> flaky のコストは [costs-and-human-factors.md](costs-and-human-factors.md#flaky-なテストのコスト)、flaky の運用の決まりは [CI の設計](../design/ci-pipeline.md#6-flaky-の扱い) にある。
> この文書は、その手前の**原因**と、**どのテストを回すかを選ぶ**仕組みと、**トレースでテストする**方法を足す。
> 考察は [design/test-operations.md](../design/test-operations.md)。
> 調べた日: 2026-12-11

## まとめ

- **flaky の原因**（Fowler 2011）: テストどうしが分かれていない・非同期を待たない・外のサービス・時刻・資源の漏れ。
  対策は、分ける・`sleep` でなくポーリングかコールバックで待つ・外はテストダブルと契約テスト・**時計を包んで差し替えられるようにする**・プールの大きさを 1 にして漏れをすぐ見つける
- **隔離（quarantine）**: flaky なテストを別の組に移し、健全なテストの結果をきれいに保つ。
  Fowler は**隔離の数か期間に上限**を置くよう勧めている
- **テストの選択**:
  - Meta（2018）は機械学習で、変更に関係するテストの **3 分の 1** だけを回し、問題のある変更の **99.9% 超**を捕まえた
  - Playwright は `--only-changed`（変えたテストファイルだけ）・`--last-failed`（前回の失敗だけ）を持つ
- **Playwright の flaky の機能**: リトライで通ると flaky と報告される。
  `--fail-on-flaky-tests` で flaky を失敗にでき、`--repeat-each` で繰り返して探せる
- **トレースを使ったテスト**: 操作を起こし、応答だけでなく、そのとき出た **OpenTelemetry のトレース**（どのサービスを呼んだか・属性・エラー）を確かめる。
  分散システムで、外から見えない内側の動きを確かめられる

関連: [テストの品質を測る技法](test-quality-techniques.md#flaky不安定なテストを見つける)

---

## 1. flaky（非決定的なテスト）の原因と対策

Fowler「Eradicating Non-Determinism in Tests」（2011-04-14）の要点。
flaky なテストを「テストの組全体をだめにする、たちの悪い感染症」と呼んでいる。

- **分かれていない**
  - 起きること: 前のテストが残したデータ・静的な変数・シングルトンが次のテストに影響する
  - 対策: 毎回きれいな状態から始める。
    テストどうしで状態を共有しない
- **非同期**
  - 起きること: 応答を待たずに確かめて、たまに落ちる
  - 対策: 「非同期の応答を、裸の `sleep` で待たない。コールバックかポーリングを使う」。
    ポーリングにはタイムアウトを付け、わかりやすい例外にする
- **外のサービス**
  - 起きること: 外のシステムが落ちている・応答が変わる
  - 対策: テストダブルを使い、その正しさは別に**契約テスト**で確かめる
- **時刻**
  - 起きること: システムの時計を直接読むと、実行のたびに値が変わる
  - 対策: 「システムの時計はいつも包んで、テストで差し替えられるようにする」
- **資源の漏れ**
  - 起きること: DB の接続などが漏れ、上限を超えたテストが落ちる（原因と別のテストが落ちる）
  - 対策: プールの大きさを 1 にして、漏れた直後のテストを落とし、原因を見つけやすくする

- **隔離**: flaky なテストを別の組（quarantine）に移し、残りのテストの結果を信頼できるものに保つ。
  ただし隔離したまま忘れないよう、「隔離は 8 本まで」のように**数か期間に上限**を置く
- 出典: [Fowler: Eradicating Non-Determinism in Tests](https://martinfowler.com/articles/nonDeterminism.html)

---

## 2. Playwright の機能

- `retries`: リトライで通ったテストは「flaky」と報告される。
  v1.66 から、エラーの文ごとに回数を変える規則の並びも渡せる
- `retryStrategy: 'deferred'`（v1.66〜）: リトライを、まだ動いていないテストの後に回す
- `--repeat-each <N>`: 各テストを N 回動かす。
  不安定さを探す
- `--fail-on-flaky-tests`: flaky と判定されたテストがあれば失敗にする（既定は off）
- `--last-failed`: 前回失敗したテストだけを動かし直す
- `--only-changed [ref]`: `HEAD` と `ref` の間で変わったテストファイルだけを動かす。
  `ref` を省くとコミットしていない変更。
  Git のときだけ
- `--shard <current/all>`: テストを分けて、その一部だけ動かす（例: `3/5`）

出典: [Playwright: Command line](https://playwright.dev/docs/test-cli)、[Playwright: リリースノートの原稿](https://github.com/microsoft/playwright/blob/main/docs/src/release-notes-js.md)、[Playwright: Retries](https://playwright.dev/docs/test-retries)

- `--only-changed` は、変えたテストファイルに加えて、変えたファイル（例: 共通の `utils.ts`）を読み込んでいるテストファイルも動かす（Playwright チームの記事、2024-08-21）。
  テストのコードから import でたどれない変更、たとえば **E2E が HTTP 越しに叩くサーバー側のコード**の変更は、たどれないと考えるのが安全（記事は、どこまでたどるかを書いていない）
- 出典: [Iterate quickly using the new --only-changed option](https://dev.to/playwright/iterate-quickly-using-the-new-only-changed-option-55m2)

---

## 3. テストの選択

Test Impact Analysis・予測による選択

- **依存関係による選択**
  - 内容: ビルドの依存関係から、変えたコードに関係するテストを選ぶ。
    Meta では、モバイルの 1 つの変更で、全テストの 4 分の 1 にもなることがあった
  - 出典: [Meta（2018）](https://engineering.fb.com/2018/11/21/developer-tools/predictive-test-selection/)
- **予測による選択（Meta）**
  - 内容: 過去の変更とテスト結果から機械学習で、落ちそうなテストを選ぶ。
    関係するテストの **3 分の 1** だけを回し、問題のある変更の **99.9% 超**を捕まえた。
    テストの基盤の効率は 2 倍になった
  - 出典: 同上、[論文（arXiv 1810.05286）](https://arxiv.org/abs/1810.05286)
- **変わったファイルによる選択**
  - 内容: Playwright の `--only-changed`、Jest の `--changedSince`、モノレポの道具の「影響のあるプロジェクトだけ」（Nx の affected など）
  - 出典: [Playwright](https://playwright.dev/docs/test-cli)

- 選択は「速さ」と「見逃し」の取り引き。
  Meta も目標を「問題のある変更の 99.9% 超で、少なくとも 1 つの失敗を捕まえる」としていて、100% ではない

---

## 4. トレースを使ったテスト

trace-based testing

- 操作（API の呼び出しなど）を起こし、**応答**と、その間にシステムが出した**トレース**の両方を確かめる。
  言葉は 2018 年の KubeCon での Ted Young の講演で広まった
- 外から見た応答（ブラックボックス）に加えて、次を確かめられる
  - 下流のサービスが呼ばれ、期待したスパンが出たか
  - スパンの属性（例: 通貨の換算の元と先）
  - 時間・エラー・例外
  - トレースの文脈がサービスをまたいで伝わったか
- OpenTelemetry のデモアプリは、Tracetest でトレースを使ったテストをしている
- 出典: [OpenTelemetry: Trace-based Testing the OpenTelemetry Demo](https://opentelemetry.io/blog/2023/testing-otel-demo/)
