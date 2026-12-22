# テストシナリオの材料（技法・Figma・AI のツール）

> - **結論**: テスト設計の技法・Figma・動いているアプリ・仕様の 4 つから、シナリオの材料を取れる。
> - **読むとき**: テストのシナリオの材料を、どこからどう取り出せるか調べるとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

> **事実のまとめ**。
> シナリオを作るのに使える技法と、デザインや既存アプリから情報を取り出す手段を並べる。
> 作り方の流れの考察は [design/scenario-workflow.md](../design/scenario-workflow.md) に分ける。
> 調べた日: 2026-12-03（Figma MCP の回数の上限とツールは 2026-12-17 に更新）

## まとめ

- **昔からある技法**: 同値分割・境界値・デシジョンテーブル・**状態遷移**・ユースケースのテスト。
  BDD の **Example Mapping**（ルールと例と質問を洗い出す）
- **Figma から取れる情報**
  - **Figma MCP サーバー**: 選択した部分の設計情報とコード（`get_design_context`）、構造（`get_metadata`）、スクリーンショット、変数とスタイルなど
  - **REST API**: ファイルの JSON に、プロトタイプの**遷移**（`interactions`、`transitionNodeID`）と**開始点**（`flowStartingPoints`）が入る
  - **Plugin API**: ノードの `reactions`（きっかけ・遷移先・遷移の種類）、Dev Mode の `annotations`
- **アプリから取る**: Playwright Test Agents の planner が、動いているアプリを探索して Markdown のテスト計画を作る
- **仕様から取る**: 仕様駆動開発のツール（Kiro・spec-kit・Tessl）。
  Anthropic は、作る前に作る役と評価する役で「完了の条件」に合意する方法（sprint contract）を紹介

関連: [AI エージェント時代のテスト](ai-agent-era-testing.md)

---

## 1. テスト設計の技法

ISTQB のシラバスなどで説明される代表的な技法。

| 技法 | 内容 | 向く対象 |
|---|---|---|
| 同値分割 | 同じ扱いになる入力をグループにして、代表値で確かめる | 入力の検証 |
| 境界値分析 | グループの境目（最小・最大・その前後）を確かめる | 数値・文字数・日付 |
| デシジョンテーブル | 条件の組み合わせと結果を表にする | 業務ルール・権限 |
| 状態遷移テスト | 状態とイベントと遷移を図・表にして、遷移を網羅する | 画面遷移・ワークフロー・ステータス |
| ユースケーステスト | 利用者の目的に沿った流れ（主な流れ・別の流れ・例外）を確かめる | E2E のシナリオ |

- 出典: [ISTQB Certified Tester Foundation Level](https://www.istqb.org/certifications/certified-tester-foundation-level-ctfl-v4-0/)

### Example Mapping（BDD）

- Cucumber の Matt Wynne が考えた、ユーザーストーリーを具体例に分解する会議の方法
- カードの色で分ける: **ストーリー**（黄）、**ルール**（青）、**例**（緑）、**質問**（赤）
- 例でルールを説明する。
  答えの出ない質問は持ち主を決める
- 30 分程度で区切る。
  長くかかるなら、ストーリーにルールや質問が多すぎるサイン
- 例は Gherkin（Given / When / Then）のシナリオに書き直せる
- 出典: [Introducing Example Mapping（Cucumber）](https://cucumber.io/blog/bdd/example-mapping-introduction/)

---

## 2. Figma から情報を取る

### Figma MCP サーバー

- **種類**: **リモート**（Figma がホスト、`https://mcp.figma.com/mcp`、勧められている）と**デスクトップ**（Figma のデスクトップアプリで Dev Mode から有効にする）
- **Claude Code への追加**: `claude mcp add --transport http figma https://mcp.figma.com/mcp` のあと、`/mcp` で認証
- **使えるプラン**: Starter・Professional・Education・Organization・Government・Enterprise。
  View・Collab の席と Starter は**月 20 回まで**
- **回数の上限（2026-12-17 に確認）**: Full の席は 1 日 5,000 回（Professional）・7,500 回（Organization）・10,000 回（Enterprise）。
  Dev の席は 1 日 200 回（Professional・Organization）・600 回（Enterprise）。
  1 分あたりの上限は、公式の FAQ に書かれていない。
  この文書の 12-03 版は「Full・Dev とも 1 日 200〜600 回」としていた（[詳しく](../../spec-to-e2e/facts/figma-confluence-access.md#回数の上限)）

読み取りに使う主なツール:

- `get_design_context`: 選択した部分の設計情報と参考コード（既定は React ＋ Tailwind）・スクリーンショット・メタデータ
- `get_metadata`: 選択した部分の軽い XML の骨組み（ノードの ID・種類・名前・位置・大きさ）。
  大きなデザインで、どこを詳しく見るかを決めるのに使う
- `get_screenshot`: 選択した部分のスクリーンショット
- `get_variable_defs`: 選択した部分で使っている変数とスタイル
- `get_code_connect_map`: Figma のコンポーネントとコードのコンポーネントの対応（Code Connect）
- `get_comments`: コメントのスレッド（リモートのみ）
- `search_design_system`: ライブラリのコンポーネント・変数・スタイルを探す（リモートのみ）
- `get_figjam`: FigJam の図の XML とノードの画像
- `get_interaction_context`: プロトタイプの遷移（2026-12-17 に追記。公式ページには未掲載で、サーバーのツールの一覧と Figma の公式リポジトリのスキルで確かめた）

- 書き込み系（`use_figma`・`generate_figma_design` など）もある。
  多くはリモートのみ
- 出典: [Tools and prompts](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts)、[Get started with the Figma MCP server](https://help.figma.com/hc/en-us/articles/32132100833559)、[Figma MCP server FAQs](https://help.figma.com/hc/en-us/articles/39252411778583)

### REST API（プロトタイプの情報）

ファイルの JSON（`GET /v1/files/:key`）のノードに、プロトタイプの情報が入る。

| ノード | プロパティ | 内容 |
|---|---|---|
| CANVAS（ページ） | `flowStartingPoints` | プロトタイプのフローの開始点の一覧 |
| FRAME・GROUP | `interactions` | プロトタイプのインタラクション（きっかけと動作）の一覧 |
| FRAME・GROUP・VECTOR・TEXT など | `transitionNodeID` | 遷移先のノードの ID |

- 出典: [REST API: Node types](https://developers.figma.com/docs/rest-api/file-node-types/)

### Plugin API

- `reactions`: ノードのインタラクションの一覧。
  各要素は `trigger`（`ON_CLICK`・`ON_HOVER`・`AFTER_TIMEOUT`・`ON_KEY_DOWN` など）と `actions`
- `actions` の `NODE`: `destinationId`（遷移先）と `navigation`（`NAVIGATE`・`OVERLAY`・`SWAP`・`SCROLL_TO`・`CHANGE_TO`）
- `actions` のほか: `BACK`・`CLOSE`・`URL`・`SET_VARIABLE`・`CONDITIONAL` など
- `annotations`: Dev Mode の注釈（ラベル・カテゴリ・固定したプロパティ）

```ts
// 例: 遷移の一覧を取り出す（Figma のプラグインの中で動かす）
const edges = [];
for (const node of figma.currentPage.findAll((n) => 'reactions' in n && n.reactions.length > 0)) {
  for (const r of node.reactions) {
    for (const a of r.actions ?? []) {
      if (a.type === 'NODE' && a.destinationId) {
        edges.push({ from: node.id, name: node.name, trigger: r.trigger?.type, to: a.destinationId, nav: a.navigation });
      }
    }
  }
}
figma.ui.postMessage(edges);
```

- `destinationId` は、遷移先が削除されていると `null` になる
- 出典: [Plugin API: reactions](https://developers.figma.com/docs/plugins/api/properties/nodes-reactions)、[Reaction](https://developers.figma.com/docs/plugins/api/Reaction/)、[Trigger](https://developers.figma.com/docs/plugins/api/Trigger/)、[Action](https://developers.figma.com/docs/plugins/api/Action/)、[Annotation](https://developers.figma.com/docs/plugins/api/Annotation)

### Code Connect

- Figma のコンポーネントとコードのコンポーネントを対応付け、MCP が出すコードで実際のコンポーネントを使わせる
- 出典: [Figma: Code Connect](https://developers.figma.com/docs/code-connect/)

---

## 3. 動いているアプリから取る

### Test Agents の planner

Playwright Test Agents の planner。

- 入力: 依頼の文章、シードテスト（`tests/seed.spec.ts`）、任意で PRD
- アプリを探索し、`specs/` に Markdown のテスト計画を書く
- generator が計画からテストを作り、healer が失敗したテストを直す
- 出典: [Playwright: Test agents](https://playwright.dev/docs/test-agents)

### ブラウザを操作できる MCP・CLI

- Playwright MCP・Playwright CLI・Chrome DevTools MCP で、エージェントがアプリを操作して画面と状態を確かめられる
- 詳細: [E2E の実装方法](e2e-tools-and-architectures.md)

---

## 4. 仕様から取る

- **仕様駆動開発（SDD）**
  - 内容: 仕様を書いてから AI に実装させる。
    spec-first・spec-anchored・spec-as-source の段階がある
  - 出典: [Böckeler](https://martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html)
- **sprint contract**
  - 内容: 作業の単位ごとに、コードを書く前に「完了とは何か」を作る役と評価する役で合意する
  - 出典: [Anthropic](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- **customer tests**
  - 内容: 利用者の視点の振る舞いのテスト。
    AI が本番コードを書くなら、主にこれに頼るべきという主張
  - 出典: [Tests as data](https://martinfowler.com/articles/tests-as-data.html)
- **OpenAPI などの API 仕様**
  - 内容: 仕様から入力を生成して実装を確かめるツールがある（Schemathesis など）
  - 出典: [Schemathesis](https://schemathesis.readthedocs.io/)
