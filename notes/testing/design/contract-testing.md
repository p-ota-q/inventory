# 契約テストの進め方

> - **結論**: `openapi.json` を唯一の契約にし、設計の差分・画面のモック・API の応答の 3 か所を CI で突き合わせる。
>   Pact は入れない。
> - **読むとき**: 契約テストが初めてのチームで、OpenAPI を先に書く開発に何を足すかを決めるとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

契約テストを知らない人が、イメージをつかんでから、入れ方を決めるための文書です。
1〜3 章が考え方、4 章からが作り方です。

> **考察（推測を含む）**。
> 作業量は目安。
> 根拠の事実と出典: [契約テストの道具と考え方](../facts/contract-testing-tools.md)
> 書いた日: 2026-12-31

## まとめ

- **契約テストとは**: 画面と API が、同じ約束（形）を守っているかを、**つながずに別々に**確かめるテスト
- **役割**: 見るのは「形」だけ。
  計算が正しいかは単体と API のテスト、最後まで通るかは E2E が見る
- **すすめる形**: `openapi.json` を中心に、3 か所を CI で止める
  1. 設計を変えたとき: 画面を壊す変更を見つける（oasdiff）
  2. 画面: 型とモックを `openapi.json` から作る（Orval と MSW）
  3. API: 今あるテストの応答を `openapi.json` と照らす（Rails なら openapi_first）
- **未実装の API**: 設計に `draft` の印を付ける。
  画面はモックで先に進み、API 側の検査は待ってくれる
- **増える手間**: 最初に 5.5〜11.5 人日。
  道具はどれも無料の OSS
- **始め方**: 1 → 2 → 3 の順に、1 つずつ。
  1 だけでも役に立つ

### 前提にする状況

- アーキテクチャの担当が `openapi.json` を先に作り、画面と API はそれに合わせて作る
- まだ実装されていない API がある。
  要件が変わると、設計も変わる
- テストに慣れていない人が多い
- 画面のテストはある。
  E2E は Playwright で、テストユーザーと CI まである

例のコードは、[E2E テストの進め方](e2e-playbook.md) と同じ React・Rails・GitLab CI で書いています。
ほかの言語でも、考え方は同じです。

---

## 1. 契約テストとは

### 困りごとの例

予定の一覧を作っているとします。

1. 設計では、予定の題名は `title`
2. API の担当が、うっかり `name` で返した
3. 画面の担当は、`title` が返るモックで作っていた

画面のテストは通ります。
API のテストも、`name` を期待して書いてあれば通ります。
**つないだ日に、題名が空の一覧が出て、初めて気づきます**。

```mermaid
flowchart TB
  F["画面のテスト<br/>合格"] --> M["モック<br/>title を返す"]
  A["API のテスト<br/>合格"] --> R["本物の API<br/>name を返す"]
  M -.->|"誰も比べていない"| R
```

### 契約を間に置く

コンセントとプラグに似ています。
家電のメーカーと電気工事の人は、会って試さなくても、同じ規格に合わせれば、つながります。

- **規格**が、契約（`openapi.json`）
- **規格に合うかの検査**が、契約テスト

```mermaid
flowchart TB
  C["契約<br/>openapi.json"]
  C -->|"同じ形か"| F["画面とモック"]
  C -->|"同じ形か"| A["本物の API"]
```

画面は契約に合っている。
API も契約に合っている。
だから、つないでも形は合う、と考えます。
相手がまだできていなくても、自分の側だけで確かめられます。

### 言葉

- **契約**: 画面と API の約束。
  URL・送る値・返る値の名前と型・ステータスコード
- **consumer（使う側）**: ここでは画面
- **provider（出す側）**: ここでは API
- **破壊的変更**: 今動いている相手を壊す変更。
  名前の変更や、項目の削除など

---

## 2. ほかのテストとの違い

### 何を見るか

| テスト | 答える問い | 本物の相手 |
|---|---|---|
| 単体 | 計算や分岐は正しいか | 要らない |
| 画面 | この返事なら、こう出るか | 要らない（モック） |
| **契約** | 画面と API の**形**は同じか | 要らない（契約と比べる） |
| API の結合 | 業務のルールと DB は正しいか | DB |
| E2E | 重要な流れが最後まで通るか | 全部 |

### 予定の追加で比べる

| 起きたこと | 見つけるテスト |
|---|---|
| 題名が空でも保存できた | API の結合 |
| 保存中にボタンが 2 回押せた | 画面 |
| `title` のはずが `name` で返った | **契約** |
| 設計から項目が消え、画面が使っていた | **契約** |
| 保存したのに一覧に出ない | API の結合・E2E |
| ログインの設定が違い、API に届かない | E2E |

- 契約テストは「201 と、この形で返る」までを見る。
  **本当に DB に入ったかは見ない**（[Pact の公式の説明](../facts/contract-testing-tools.md#契約テストが見ないもの)でも同じ）
- だから、契約テストを入れても E2E は無くならない。
  E2E で「項目の名前が違った」を探さなくてよくなる

### CI の中の場所

```mermaid
flowchart TB
  A["MR: 単体・画面・API"] --> B["MR: 契約<br/>この文書"]
  B --> C["main の後: E2E<br/>実際の環境"]
```

契約テストは、相手の環境もテストユーザーも要りません。
E2E より前の、MR の中で回せます。

---

## 3. 2 つの流派と、選んだ形

### 流派の違い

| | consumer-driven | spec-driven |
|---|---|---|
| 契約を作る人 | 画面のテスト | 設計の担当 |
| 契約の正 | テストから出た記録 | `openapi.json` |
| 代表の道具 | Pact | oasdiff・Orval など |
| 得意なこと | 誰がどの項目を使うか分かる | 設計から両側へ配れる |

```mermaid
flowchart TB
  subgraph S["spec-driven"]
    direction TB
    O["設計の担当が<br/>契約を書く"] --> SF["画面を検査"]
    O --> SA["API を検査"]
  end
  subgraph P["consumer-driven"]
    direction TB
    PF["画面のテスト<br/>から契約が出る"] --> PB["置き場<br/>Pact Broker"]
    PB --> PA["API を検査"]
  end
```

### この前提に合うのは spec-driven

- **契約がもうある**。
  Pact を足すと、`openapi.json` と pact の 2 つが「正」になり、食い違ったときに迷う
- **契約を決めるのは設計の担当**。
  Pact は、使う側の要求で API を決めていく開発に向く
- **覚えることが少ない**。
  Pact は、専用のテスト・provider の状態づくり・Broker の運用が要る。
  すすめる形では、新しく書くテストはほとんど無い

### 1 つの道具では足りない

Pact の公式の FAQ は、OpenAPI を契約テストとして使える条件を 5 つ挙げています（[原文](../facts/contract-testing-tools.md#2-openapi-を契約テストに使う条件)）。
道具を 1 つ入れるだけでは、全部は埋まりません。
そこで、条件に 1 つずつ担当を割り当てました。

| 条件 | 担当 |
|---|---|
| 設計が、本物の API と同じ | API のテストで応答を照らす |
| 画面が、設計どおりに使う | 型とモックを設計から作る |
| 使われているものを壊さない | 設計の差分を検査する |
| 変更が、画面へ自動で届く | CI のたびに作り直す |
| 合う版どうしを出す | 出す順番の決まりと E2E |

これが、この文書ですすめる形です。

```mermaid
flowchart TB
  D["設計の MR"] --> G1["検査 1<br/>壊す変更か"]
  G1 --> O["openapi.json"]
  O --> G2["検査 2 画面<br/>型とモック"]
  O --> G3["検査 3 API<br/>応答を照らす"]
  G2 --> E["E2E は少しだけ"]
  G3 --> E
```

### 選ばなかったもの

- **Pact**: 上の理由。
  画面を作るチームが別の組織になり、出す時期もばらばらになったら考え直す
- **Dredd**: 2024-11-08 にアーカイブされ、更新が止まっている
- **Prism のモックサーバー**: 良い道具だが、画面のテストでは MSW と役割が重なる。
  サーバーが 1 つ増える分、最初は入れない。
  curl やスマホのアプリから未実装の API を触りたくなったら足す
- **Prism の検証プロキシ**: E2E の通信を設計と照らせるが、気づくのが main の後になる。
  API のテストで照らすほうが早い
- **Schemathesis**: 設計から入力を大量に作って API を試す。
  見つかるものが多く、最初に入れると直しきれない。
  慣れてから、夜に回す（段階 4）
- **openapi-typescript**: 型を作る定番だったが、2026-09-19 に保守の終了が告げられ、作者が移行を呼びかけている

---

## 4. 検査 1: 設計の変更

`openapi.json` を変える MR で、2 つを確かめます。

- **書き間違いが無いか**（Redocly CLI）: 例の値が、型と合っているかも見る
- **画面を壊さないか**（oasdiff）: 変更の前と後を比べる

```yaml
# redocly.yaml
extends:
  - minimal
rules:
  operation-operationId: error
  operation-operationId-unique: error
  no-invalid-media-type-examples: error
```

```yaml
# .gitlab-ci.yml（抜粋）
api-lint:
  image: node:22
  variables:
    REDOCLY_TELEMETRY: "off"
  rules:
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"
      changes: [openapi.json]
  script:
    - npx @redocly/cli@2.99.0 lint openapi.json

api-breaking:
  image:
    name: tufin/oasdiff:v1.46.0
    entrypoint: [""]
  rules:
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"
      changes: [openapi.json]
  script:
    - >
      oasdiff breaking --fetch
      "$CI_MERGE_REQUEST_DIFF_BASE_SHA:openapi.json" openapi.json
      --fail-on ERR --err-ignore docs/api-breaking.md
```

- 比べる相手は、main の最新ではなく、**MR が分かれた所**にする。
  最新と比べると、ほかの人が足した項目を「消した」と間違える
- `docs/api-breaking.md` は、わざと壊すときの記録（[6 章](#わざと壊すとき)）。
  最初は空のファイルを置く

たとえば `title` を `name` に変えると、次のように止まります。

```text
error [response-required-property-removed]
  in API GET /schedules
    removed the required property `items/title`
    from the response with the `200` status
```

---

## 5. 検査 2 と 3: 画面と API

### 画面: 型とモックを作る

Orval で、`openapi.json` から型・呼び出しの関数・MSW のモックを作ります。

```js
// orval.config.cjs
module.exports = {
  api: {
    input: './openapi.json',
    output: {
      target: './src/gen/api.ts',
      client: 'fetch',
      mock: { generators: [{ type: 'msw', useExamples: true }] },
    },
  },
};
```

```json
{
  "scripts": {
    "api:gen": "orval --config orval.config.cjs",
    "typecheck": "npm run api:gen && tsc --noEmit",
    "test": "npm run api:gen && vitest run"
  }
}
```

- 作ったファイル（`src/gen/`）は**コミットしない**。
  毎回作り直すので、古いまま残ることが無い
- `useExamples` を付けると、モックは設計の `example` の値を返す。
  **設計の担当が例を書けば、未実装の API もモックで動く**

テストでは、作られたモックを並べ、必要な所だけ差し替えます。

```ts
import { afterAll, afterEach, beforeAll, test } from 'vitest';
import { setupServer } from 'msw/node';
import type { Schedule } from '../src/gen/api';
import {
  getListSchedulesMockHandler,
  getScheduleAPIMock, // 全部のモック。名前は設計の info.title から付く
} from '../src/gen/api.msw';

const server = setupServer(...getScheduleAPIMock());
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

test('予定が無いときの表示', async () => {
  const empty: Schedule[] = [];
  server.use(getListSchedulesMockHandler(empty));
  // ここから先は、今までの画面のテストと同じ
});
```

- `onUnhandledFrame: 'error'` で、設計に無い URL を呼んだら失敗する。
  MSW 2 までの名前は `onUnhandledRequest`
- **今ある画面のテストは書き直さなくてよい**。
  手書きのモックの値に、`Schedule` のような型を付けるだけでも、設計とのずれは型の検査で分かる
- Playwright の `page.route()` でモックしているなら、返す値に同じ型を付ける

### API: 今あるテストで照らす

openapi_first は、テストの中の通信を見て、設計と違えばテストを落とします。
**API のテストを新しく書く必要はありません**。
準備のファイルに、次を 1 回書くだけです。

```ruby
# test/test_helper.rb（RSpec なら spec/rails_helper.rb）
require 'openapi_first'

SPEC = 'openapi.json'
DRAFTS = JSON.parse(File.read(SPEC))['paths'].flat_map do |path, ops|
  ops.select { |_, op| op.is_a?(Hash) && op['x-stability-level'] == 'draft' }
     .keys.map { |method| [path, method.upcase] }
end

OpenapiFirst::Test.setup do |test|
  test.register(SPEC) do |config|
    # 設計のパスに /api が付いていないときだけ要る
    config.path = ->(req) { req.path.delete_prefix('/api') }
    # 実装したのに draft のままなら、テストを落とす
    config.after_request_validation do |req|
      next if req.unknown?
      next unless req.operation['x-stability-level'] == 'draft'

      raise "#{req.operation.operation_id}: draft を外してください"
    end
  end
  # 未実装の API は、足りないと数えない
  test.skip_coverage { |path, method| DRAFTS.include?([path, method]) }
  # 今ある API では、今の値（例: 40）から始める
  test.minimum_coverage = 100
end

OpenapiFirst::Test.observe(Rails.application)
```

`title` を `name` で返すと、いつものテストがこう落ちます。

```text
OpenapiFirst::ResponseInvalidError: Response body is invalid:
object at `/0` is missing required properties: title
```

- **カバレッジ**は、設計にある API と応答のうち、テストで通った割合。
  コードのカバレッジとは別のもの
- 今ある API で 100% は難しいので、**今の値から始めて、下がらないようにする**
- 試して分かった落とし穴が 2 つある
  - `observe` に、`Rails.application` ではなくアプリのクラスを渡すと、**何も検査しないまま全部合格する**。
    カバレッジが 0% になるので、下限を付けておけば気づける
  - 設計の `servers` に `/api` と書いても、照合には使われない。
    `config.path` が要る

---

## 6. 設計が動くときの回し方

### 未実装の API

設計に、`x-stability-level: draft` と `example` を書きます。

```json
{
  "/schedules/{id}/share": {
    "post": {
      "operationId": "shareSchedule",
      "x-stability-level": "draft"
    }
  }
}
```

```mermaid
flowchart TB
  A["設計の担当<br/>draft で足す"] --> B["画面<br/>モックで作る"]
  A --> C["API<br/>実装する"]
  C --> D["同じ MR で<br/>draft を外す"]
  B --> E["つないで見る<br/>重要なら E2E"]
  D --> E
```

| 検査 | draft の間 | 外した後 |
|---|---|---|
| 設計の差分 | 自由に変えてよい | 壊すと止まる |
| 画面 | モックで動く | 同じ |
| API | 未実装でも落ちない | テストが無いと落ちる |

- draft が付いた API を使う画面は、フラグなどで隠しておく。
  **モックで動いていても、完成ではない**
- 未実装の一覧は、設計からいつでも出せる

```bash
jq -r '.paths | to_entries[] | .key as $p | .value | to_entries[]
  | select(.value["x-stability-level"]? == "draft")
  | "\(.key | ascii_upcase) \($p)"' openapi.json
```

### 設計が変わったとき

小さな例で実際に動かした結果です。

| 変更 | 設計の差分 | 画面の型 | API のテスト |
|---|---|---|---|
| 任意の項目を足す | 通る | 通る | 通る |
| 必須の項目を足す | 通る | **落ちる** | **落ちる** |
| 名前を変える・消す | **落ちる** | **落ちる** | **落ちる** |
| 選べる値を増やす | **落ちる** | 通る | 通る |

- 表の「必須の項目を足す」は、**応答**の項目のこと。
  **送る値**に必須を足すと、設計の差分で落ちる
- 落ちた場所の一覧が、そのまま直す場所の一覧になる

### 返す項目を足す順番

設計が先に進むので、いきなり必須で足すと、API ができるまで CI が赤いままになります。
**任意で足し、実装した MR で必須にします**。

1. 設計の担当が、`place` を任意で足す。
   全員の CI は緑のまま
2. 画面は、`place` が無いときの表示も作る。
   型が「無いかもしれない」と教えてくれる
3. API の担当が `place` を返し、**同じ MR で必須にする**

「必須」は、「API が本当に返している」という印になります。

### 使っている項目を変える順番

`title` を `name` に変えるときは、3 回に分けます。

1. `name` を足す。
   `title` には `deprecated: true` を付ける
2. API が両方を返し、画面を `name` に移す
3. 画面が出そろってから、`title` を消す。
   `deprecated` が付いているので、oasdiff は止めない

`deprecated` は「消してよい」という合図でしかなく、**画面がまだ使っているかは見ていません**。
消す MR の型の検査で確かめます。

### わざと壊すとき

まだ誰も使っていない、または画面と API を同時に出せるなら、3 回に分けなくてもかまいません。
oasdiff が出した文を `docs/api-breaking.md` に写し、理由を添えます。

```text
2026-12-31 未公開なので画面と同時に直す: GET /schedules removed the required property `items/title` from the response with the `200` status
```

- 1 件は**改行せずに 1 行で**、メソッド・パス・oasdiff の文の全部を書く
- この 1 行を足した MR を、画面の担当と API の担当の両方が見る

### リポジトリが分かれているとき

- `openapi.json` は、設計の 1 か所だけに置く
- 画面と API は、版（タグ）を決めて取り込む。
  上げるときに MR を作り、そこで検査 2 と 3 を回す
- 版が何週間も離れたら、検査は通っても、つながらない。
  週に 1 回は上げる

E2E の回し方は [リポジトリが分かれているときの E2E](split-repos-e2e.md) にあります。

---

## 7. 作るものと費用

### 作業量

慣れていない人が、AI に書かせながら進める場合の目安です。

| 作るもの | 中身 | 人日 |
|---|---|---|
| 設計の書き間違いの検査 | Redocly と、出た誤りの直し | 0.5 |
| 設計の差分の検査 | oasdiff と CI | 0.5〜1 |
| 型とモックの生成 | Orval の設定と CI | 1 |
| 今あるモックに型を付ける | 数による | 1〜3 |
| API の照合 | openapi_first の設定 | 1〜2 |
| 見つかったずれの直し | 数による | 1〜3 |
| 決まりの 1 枚と勉強会 | 6 章の内容 | 0.5〜1 |

- 合計は 5.5〜11.5 人日。
  幅のほとんどは、今あるずれの数で決まる
- 続ける手間は、週に 0.25〜0.5 人日ほど。
  設計の例を書く時間と、道具の版を上げる時間

### お金

- 使う道具はどれも OSS で、ライセンスの料金はかからない（[一覧](../facts/contract-testing-tools.md#3-道具の状態)）
- 新しいサーバーも、AWS の環境も要らない
- CI は、設計の MR で 2 つのジョブが増える。
  画面と API は、今あるジョブの中で動く

E2E の費用は [E2E テストの進め方](e2e-playbook.md#8-費用) にあります。

---

## 8. 段階的な始め方

```mermaid
flowchart TB
  P1["1. 設計の検査"] --> P2["2. 画面の型とモック"]
  P2 --> P3["3. API の照合"]
  P3 --> P4["4. 広げる<br/>任意"]
```

| 段階 | やること | 次へ進む目安 |
|---|---|---|
| 1 | Redocly と oasdiff を警告だけで入れる | 2 週間、間違った警告が無い |
| 2 | 1 つの画面で型とモックを使う | ほかの人が 2 画面目を作れた |
| 3 | 1 つの API で照合する | ずれを直し、全体に広げた |
| 4 | 夜に Schemathesis を回す | 直す時間が取れるときだけ |

- **警告から始め、慣れたら止める**。
  GitLab なら `allow_failure: true` を付けておき、後で外す
- 段階 1 で、未実装の API の全部に `draft` を付ける。
  これで、今の状態が一覧になる
- 段階 3 で大量に落ちたら、`ignore_response_error` で古い API を外し、新しいものから守る
- Schemathesis は、データを作ったり消したりする。
  **本番や、人が使っている環境に向けない**
- E2E の段階 1〜2 と並べて進められる。
  人が足りなければ、設計の検査だけを先に入れる

### 役割と決まり

| だれが | すること |
|---|---|
| 設計の担当 | 例を書く。新しい API に draft を付ける |
| 画面の担当 | 設計に無いものは使わず、設計の変更を頼む |
| API の担当 | 実装した MR で draft を外し、必須にする |

迷ったときの決まりは 1 つです。
**実装と設計が違ったら、先に「どちらが正しいか」を話し、設計を直すなら設計の MR から始めます**。
テストを通すために、設計を実装に合わせて書き換えません。

---

## 9. 弱いところ

- **形しか見ない**。
  金額の計算違い・権限の漏れ・DB に入ったかは、API のテストと E2E で見る
- **設計がゆるいと、何も守れない**。
  何でも任意・型が `object` だけ、の設計では、全部通ってしまう。
  必須と選べる値を書くことが前提
- **設計が間違っていれば、両側がそろって間違える**。
  要件に合うかは、人が見る
- **型は、動いているときには効かない**。
  本番の画面が、違う形の応答を止めてくれるわけではない
- **型で分からない違いがある**。
  文字数や日付の書き方は、TypeScript の型には出ない
- **任意のまま忘れる**。
  必須にし忘れた項目は、API が返さなくても落ちない。
  リリースの前に、任意の項目を 1 度見直す
- **誰がどの項目を使っているかは分からない**。
  画面のリポジトリが 1 つなら検索で足りる。
  増えてきたら Pact の出番

### 向かないケース

| 状況 | 代わり |
|---|---|
| 1 人が画面と API を同時に作る | 共通の型と API のテスト |
| 設計を誰も直さず、実装が正になっている | 先に、実装から設計を作り直す |
| 相手が外部のサービス | 相手のテスト環境で、少しだけ確かめる |
| 使う側が多く、別々の組織で出す | Pact と Broker |

---

## 10. 確かめたことと、まだのこと

2026-12-31 に、予定の API の小さな例（API 3 本）を作って動かしました。

- **確かめた**: 6 章の表の全部、draft の扱い、消し忘れの検出、`deprecated` を付けた後の削除、わざと壊す記録、モックの例の値、設計に無い URL の失敗
- **使った版**: oasdiff 1.46.0、Redocly CLI 2.99.0、Orval 8.57.0、MSW 3.0.13、openapi_first 4.6.0、Rails 8.1
- **まだ**: GitLab の本物の Runner での実行と、数十本以上の API での速さ
- 設計の `info.title` を日本語にすると、Orval が作る関数の名前にも日本語が入る（`get予定ApiMock`）。
  気になるなら英語にする
