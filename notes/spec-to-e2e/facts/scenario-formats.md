# 事実: シナリオの書き方の形式

> - **結論**: Cucumber は、画面の操作ではなく振る舞いを書く宣言的な形を勧めている。
> - **読むとき**: Gherkin の日本語のキーワードや、シナリオの書き方の決まりを確かめるとき。
> - **判断ガイド**: [デザインと上流工程](../../../guides/design.md)

> **事実のまとめ**。
> E2E のシナリオを、実装に引きずられない形で書くための形式を並べる。
> Example Mapping とテスト設計の技法は[シナリオの材料](../../testing/facts/scenario-sources.md)にあるので、ここでは書き方の形式に絞る。
> 調べた日: 2026-12-17

## まとめ

- **Gherkin**: 機能・ルール・シナリオ・前提・もし・ならば、で振る舞いを書く文法。
  70 以上の言語があり、日本語のキーワードもある
- **宣言的に書く**: Cucumber は「どうやるか」ではなく「何をするか」を書くよう勧めている。
  ボタンを押す・入力するといった言葉を避け、操作の詳細はステップの実装に隠す
- **判定の問い**: 「実装が変わったら、この文も変える必要があるか」
- **Playwright の planner の計画**: Markdown で、手順と期待する結果を書く。
  手順は「入力欄をクリックする」のような画面の操作で書かれる（命令的）
- **planner・generator・healer**: 計画からテストを作り、壊れたテストを直す。
  healer は、機能が壊れていると判断するとテストをスキップにする

関連:

- [シナリオの材料](../../testing/facts/scenario-sources.md)
- [Claude Code の部品](claude-code-parts.md)

---

## 1. Gherkin

### キーワード

| 英語 | 日本語 | 意味 |
|---|---|---|
| Feature | 機能・フィーチャ | ファイルに 1 つ |
| Rule | ルール | 1 つの業務ルール |
| Background | 背景 | 各シナリオの前の前提 |
| Scenario | シナリオ | 具体例 |
| Scenario Outline | シナリオアウトライン | 表の行ごとに動かす |
| Examples | 例・サンプル | アウトラインの表 |
| Given | 前提 | はじめの状態 |
| When | もし | 出来事・操作 |
| Then | ならば | 期待する結果 |
| And・But | かつ・しかし・ただし | 同じ種類を続ける |

- ファイルの最初の行に `# language: ja` と書くと、日本語のキーワードを使える
- 出典: [Gherkin Reference](https://cucumber.io/docs/gherkin/reference/)、[gherkin-languages.json](https://github.com/cucumber/gherkin/blob/main/gherkin-languages.json)

### 書き方の注意（公式）

- シナリオのステップは 3〜5 個がよい
- 前提（Given）には、利用者の操作を書かない
- もし（When）は、技術や画面を前提にしない
- ならば（Then）は、利用者から見える出力を確かめる。
  データベースの中を確かめるのは避ける
- 背景が 4 行を超えるなら、細かいことをより上の言葉のステップにまとめる
- タグ（`@`）を付けて、シナリオを選んで動かせる
- 出典: [Gherkin Reference](https://cucumber.io/docs/gherkin/reference/)

---

## 2. 宣言的な書き方

Cucumber の「Writing better Gherkin」の要点。

- シナリオは実装ではなく振る舞いを書く。
  「何を」を書き、「どうやって」は書かない
- 命令的な例: `Given I visit "/login"`、`When I enter "Bob" in the "user name" field`、`And I press the "login" button`
- 宣言的な例: `When "Bob" logs in`
- 宣言的に書くと、保ちやすく、壊れにくい。
  生きた文書として読める
- 命令的に書くと、今の UI の作りに強く結び付き、実装が変わるたびに直すことになる
- 判定の問い: 「実装が変わったら、この文も変える必要があるか」
- 出典: [Writing better Gherkin](https://cucumber.io/docs/bdd/better-gherkin/)

---

## 3. Playwright Test Agents の計画

### 3 つのエージェント

| エージェント | 入力 | 出力 |
|---|---|---|
| planner | 依頼・seed テスト・任意で PRD | `specs/*.md` の計画 |
| generator | 計画 | `tests/` のテスト |
| healer | 失敗したテスト | 直したテストかスキップ |

- seed テストは、テストを動かす環境（ページの準備・フィクスチャ・フック）を用意する。
  planner はこれを動かしてから探索する
- generator は、シナリオを動かしながら、要素の選び方と確かめ方をその場で確かめる。
  作ったテストの先頭に `// spec:` と `// seed:` のコメントを付ける
- 導入: `npx playwright init-agents --loop=claude`（Claude Code 向け）。
  Playwright を上げたら作り直す
- 出典: [Test agents](https://playwright.dev/docs/test-agents)

### 計画の形

公式の例の形（見出しと項目）:

```markdown
# TodoMVC Application - Basic Operations Test Plan

## Application Overview

## Test Scenarios

### 1. Adding New Todos

**Seed:** `tests/seed.spec.ts`

#### 1.1 Add Valid Todo

**Steps:**
1. Click in the "What needs to be done?" input field
2. ...

**Expected Results:**
- Counter shows "1 item left"
```

- 手順は画面の部品の操作で書かれる（命令的）
- 期待する結果は、画面に見えるもので書かれる
- 出典: [Test agents](https://playwright.dev/docs/test-agents)
