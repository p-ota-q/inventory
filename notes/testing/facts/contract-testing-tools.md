# 契約テストの道具と考え方（事実）

> - **結論**: OpenAPI も契約テストに使えるが、条件が 5 つある。
>   Dredd と openapi-typescript は更新が止まっている。
> - **読むとき**: 契約テストの定義と、道具の今の状態を、出典つきで確かめるとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

> **事実のまとめ**。
> どれを選び、どう組み合わせるかは [契約テストの進め方](../design/contract-testing.md) に分ける。
> Pact の Broker の機能は [リポジトリが分かれているときに使える仕組み](split-repositories.md#1-契約テストpact) にある。
> 調べた日: 2026-12-31

## まとめ

- 契約テストは、つながるアプリを**別々に**確かめ、やりとりが共通の約束に合うかを見る
- Pact は使う側のテストから契約を作り、OpenAPI は設計が契約になる
- Pact の公式の FAQ は、条件がそろえば OpenAPI も同じように使えるとしている
- oasdiff は、`draft` の API を破壊的変更の検査から外す
- openapi_first は、応答の照合と、設計のうちテストした割合を出す

---

## 1. 定義

### Pact の公式の説明

- **契約テスト**: つなぎ目を、それぞれのアプリを切り離して確かめ、送る・受け取るメッセージが「契約」に書かれた共通の理解に合うかを見る技法
- **consumer-driven**: 契約は、使う側の自動テストを動かしたときに作られる。
  使われている部分だけがテストされる
- **provider contract testing**: 提供側だけを、OpenAPI などの文書と照らすこと。
  これだけでは、**使う側が正しく呼んでいるかは保証されない**
- 出典: [Pact: Introduction](https://docs.pact.io/)

### 契約テストが見ないもの

- 契約テストは、リクエストの副作用（注文が DB に入ったか、など）を確かめない。
  それは機能のテストの役割
- 入力の規則を 1 つずつ契約に書くと、契約がきつくなりすぎる
- 出典: [Pact: Contract Tests vs Functional Tests](https://docs.pact.io/consumer/contract_tests_not_functional_tests)

### Pact が向く・向かない

- **向く**: 使う側と提供側の両方を自分の組織が開発している。
  使う側の要求で、提供側の機能を決めていく
- **向かない**: 相手が Pact を使わない。
  使う側を特定できない（公開 API）。
  性能・負荷のテスト。
  提供側の機能のテスト。
  ブラウザのテストの汎用のモック
- 出典: [Pact: When to use Pact](https://docs.pact.io/getting_started/what_is_pact_good_for)

---

## 2. OpenAPI を契約テストに使う条件

Pact の FAQ は、次を**デプロイの前に自動で**確かめられるなら、OpenAPI も Pact と同じように契約テストの枠組みとして使えるとしている。

1. 仕様が、API を正しく表している（エラーの応答も含む）
2. 使う側が、仕様に合う要求だけを送り、仕様に合う応答だけを期待する
3. 使う側の今の期待を壊さない
4. 仕様の変更が、使う側へ自動で伝わる
5. 互換のある版どうしだけを、同じ環境に出せる

- 仕様を書いて配るだけでは、つなぎ目のバグは防げない、とも書いている
- 出典: [Pact: Convince me](https://docs.pact.io/faq/convinceme)

OpenAPI Initiative は、**design-first**（設計を先に書く）を強く勧めている。
実装が設計に合うかを確かめる道具を CI で動かすと、ずれをすぐ見つけられる、とも述べる。

- 出典: [OpenAPI: Best Practices](https://learn.openapis.org/best-practices.html)

---

## 3. 道具の状態

版は、npm・RubyGems・PyPI・Go の配布元で 2026-12-31 に確かめた（oasdiff は 2027-01-02）。

| 道具 | 役割 | 版（日付） |
|---|---|---|
| oasdiff | 設計の差分と破壊的変更 | 1.47.0（2026-12-31） |
| Redocly CLI | 設計の書き方の検査 | 2.99.0（2026-12-24） |
| Orval | 型・関数・MSW のモック | 8.57.0（2026-12-27） |
| Hey API | 型・関数・MSW のモック | 0.99.0（2026-06-22） |
| MSW | HTTP のモック | 3.0.13（2026-12-21） |
| openapi_first | Ruby の照合と網羅の割合 | 4.6.0（2026-12-12） |
| committee-rails | Rails の応答の照合 | 0.10.1（2026-10-02） |
| Schemathesis | 設計から入力を作る | 4.36.5（2026-12-22） |
| Prism | モックサーバーとプロキシ | 5.16.0（2026-07-17） |
| Pact（JS） | consumer-driven | 17.1.6（2026-12-22） |

- ライセンスは、oasdiff と Prism が Apache-2.0。
  Redocly CLI・Orval・Hey API・MSW・openapi_first・Schemathesis は MIT
- committee-rails は、README でメンテナーを募集している

### 更新が止まったもの

- **Dredd**: 2024-11-08 にアーカイブされた。
  OpenAPI 3 の対応は「experimental」のまま。
  出典: [apiaryio/dredd](https://github.com/apiaryio/dredd)
- **openapi-typescript**: 作者が 2026-09-19 に「maintenance mode で、もう更新しない。別のプロジェクトへ移ってほしい」と告げた。
  2026-12-30 にアーカイブされた。
  作者は移行先を指定していない。
  出典: [issue #2874](https://github.com/openapi-ts/openapi-typescript/issues/2874)

---

## 4. oasdiff

- `oasdiff breaking` は、使う側を壊す変更を出す。
  `--fail-on ERR` で終了コードが 1 になる
- `<git の版>:<ファイル>` の形で、ブランチやコミットの設計と直接比べられる。
  手元に無いコミットは `--fetch` で取る
- **`x-stability-level`**: `draft`・`alpha`・`beta`・`stable` の 4 つ。
  既定では `draft` と `alpha` を検査から外す。
  印が無い API は `stable` として扱う
- **`deprecated`**: 印を付けた項目や API は、後で消しても破壊的変更にならない。
  `x-sunset` で日付を書くと、その日より前の削除を止める
- **`--err-ignore`**: 分かっていて壊す変更を、ファイルに書いて通す。
  1 件を 1 行に、メソッド・パス・変更の説明を書く
- 応答の選べる値（enum）を増やすことも、破壊的変更として出る
- OpenAPI 3.1 に対応し、3.2 も読める
- 出典: [Breaking changes](https://github.com/oasdiff/oasdiff/blob/main/docs/BREAKING-CHANGES.md)、[Stability](https://github.com/oasdiff/oasdiff/blob/main/docs/STABILITY.md)、[Deprecation](https://github.com/oasdiff/oasdiff/blob/main/docs/DEPRECATION.md)、[Git revisions](https://github.com/oasdiff/oasdiff/blob/main/docs/GIT-REVISION.md)、[Ignoring changes](https://github.com/oasdiff/oasdiff/blob/main/docs/IGNORING-CHANGES.md)、[OpenAPI 3.1](https://github.com/oasdiff/oasdiff/blob/main/docs/OPENAPI-31.md)（1.46.0 に入っている文書で確かめた）

---

## 5. 画面の側の道具

### Redocly CLI

- `redocly lint` で、設計の書き方を検査する。
  規則の組は `minimal`・`recommended` などから選ぶ
- `no-invalid-media-type-examples` は、例の値が型と合うかを見る。
  既定は警告
- 使い方の情報を送る。
  環境変数 `REDOCLY_TELEMETRY` を `off` にすると止まる（パッケージの README）
- 出典: [lint](https://redocly.com/docs/cli/commands/lint)、[no-invalid-media-type-examples](https://redocly.com/docs/cli/rules/oas/no-invalid-media-type-examples)

### MSW 3

- ブラウザと Node.js のための、API のモックのライブラリ。
  ブラウザでは Service Worker で通信を横取りする（[MSW](https://mswjs.io/docs/)）
- Node.js 22 以上が要る
- `http` と `HttpResponse` は、`msw/http` から読み込む形に変わった
- `onUnhandledRequest` は `onUnhandledFrame` に変わった。
  既定は `warn`。
  `error` にすると、決めていない通信を止める
- 出典: [2.x → 3.x](https://mswjs.io/docs/migrations/2.x-to-3.x)、[listen()](https://mswjs.io/docs/api/setup-server/listen)

### Orval と Hey API

どちらも、同じ設計から MSW 3 のモックを作らせて、出てきたコードを見た（2026-12-31）。

- **Orval 8.57**: `mock.generators` に `msw` を書く。
  `useExamples: true` なら、設計の例の値を返すモックができる。
  作ったコードは、TypeScript 6 と 7 の型の検査を通った
- **Hey API 0.99**: 返す値を渡さないモックは、501 を返す
- 出典: [Orval の MSW のガイド](https://orval.dev/guides/msw)（検索の要約で確かめ、本文は読めていない）、[Hey API](https://github.com/hey-api/hey-api)（パッケージの README）

### Prism

- OpenAPI 2.0・3.0・3.1 と Postman Collection に対応
- モックは、応答に例があればそれを返す。
  無ければ型から作る。
  `-d` を付けると、例を動的に作る
- 設計に合わないリクエストを検証して知らせる
- 検証プロキシは、実際のサーバーと設計のずれを見つける
- 出典: [Prism](https://github.com/stoplightio/prism)、[HTTP Mocking](https://github.com/stoplightio/prism/blob/master/docs/guides/01-mocking.md)、[Validation Proxy](https://github.com/stoplightio/prism/blob/master/docs/guides/03-validation-proxy.md)

---

## 6. API の側の道具

### openapi_first

- `OpenapiFirst::Test` は、テスト中の要求と応答を設計と照らし、違えば例外にする
- 設計のうち、テストで通った割合を出す。
  `minimum_coverage`（既定は 100）を下回ると、終了コード 2 で終わる
- `skip_coverage` で、一部の API を割合から外せる
- 401・404・500 は、設計に無くても失敗にしない（既定）
- Rails では `OpenapiFirst::Test.observe(Rails.application)` を使う
- 対応は OpenAPI 3.0 と 3.1
- 出典: [openapi_first](https://github.com/ahx/openapi_first)（4.6.0 の README とソースで確かめた）

### Schemathesis

- 設計から、正しい入力と間違った入力を大量に作って API に送り、応答を設計と照らす。
  サーバーのエラー、型の違反、間違った入力を受け付けることを見つける
- 本物のデータを作る・変える・消す要求を送るので、開発かステージングの環境で使うよう書かれている
- GitLab CI の例が公式にある
- 対応は OpenAPI 2.0・3.0・3.1・3.2
- 出典: [Schemathesis](https://schemathesis.readthedocs.io/en/stable/)、[ほかの道具との違い](https://schemathesis.readthedocs.io/en/stable/explanations/comparison/)、[CI/CD](https://schemathesis.readthedocs.io/en/stable/guides/cicd/)
