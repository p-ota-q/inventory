# エージェントへの指示とガードレール

> - **結論**: 指示だけに頼らず、編集の禁止・フック・CI の 3 つでテストを守る。
> - **読むとき**: Claude Code などに、テストを消させない・弱めさせない設定をするとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

Claude Code の例

> **考察（推測を含む）**。
> [テスト設計](test-strategy.md)の原則を、Claude Code の設定に落とした例。
> ほかのエージェント（Copilot・Codex など）でも、考え方は同じ。
> 設定の書き方は変わることがあるので、使う前に公式ドキュメントで確かめる。
> 書いた日: 2026-12-03

## まとめ

- **指示（CLAUDE.md・AGENTS.md）に書く**: テストの実行方法、「完了」の定義（実行したコマンドと出力・スクリーンショットを示す）、受け入れテストを変えないこと、テストを消す・スキップするなら理由を書いて人に聞くこと
- **指示だけに頼らず、機械で守る**（指示では悪用がゼロにならない）
  - `permissions.deny` で受け入れテストの編集を止める
  - **PreToolUse フック**で、守るファイルの編集をブロックする（Bash 経由の書き換えも見る）
  - **Stop フック**で、型・リント・テストが通らないと終われないようにする
  - CI のテストの完全性の検査と CODEOWNERS（最後の砦）
- **役割を分ける**: 実装する役と、ブラウザで人のように確かめる役（サブエージェント）。
  確かめる役は、スクリーンショットと「どこを確かめたか」を返す
- **Playwright Test Agents を使うなら**: planner の計画は人が承認してから generator に渡す。
  healer がテストを `skip` にしたら人が確かめる

関連: [CI の設計](ci-pipeline.md)、[AI が書いたテストのレビュー](reviewing-ai-tests.md)

---

## 1. CLAUDE.md（AGENTS.md）に書くこと

```markdown
## テスト

### 実行方法
- 型とリント: `npm run typecheck && npm run lint`
- ユニット・統合: `npm test`（関係するものだけ: `npx vitest related <ファイル>`）
- E2E: `docker compose -f compose.e2e.yml up -d --wait && npx playwright test --grep @smoke`

### 完了の定義
- 次を実行し、**コマンドと出力の要約**を報告に含める: 型・リント・関係するテスト
- 画面を変えたら、ブラウザで開いて確かめ、**スクリーンショット**を残す（`playwright-cli screenshot`）
- 受け入れ基準（`specs/`）の ID ごとに、満たしたかを書く

### 守ること
- `tests/acceptance/`・`e2e/`・`specs/` は**変更しない**。変える必要があると思ったら、理由を書いて止まり、人に聞く
- テストを削除・スキップ（`.skip`・`.only`・`fixme`）しない。期待値を実装に合わせて変えない
- テストが通らないときは、テストではなく実装を直す。直せないなら、わかったことを書いて止まる
- 期待値は `specs/` の例の表から取る。実装の出力を期待値にしない
- E2E は `specs/` で `critical: true` の流れだけ。1 つの流れにつき正常 1 本と代表の失敗 0〜1 本。分岐・境界値は受け入れテストとユニットテストへ
- API の形は `openapi.yaml`（契約）が正。契約に無いフィールド・エンドポイントを使わない・作らない。必要なら契約の変更を提案して止まる
```

- Willison の「First run the tests」のように、作業の最初にテストを走らせる指示も効く
- 指示は短く保つ。
  長い手順より「何を満たせば完了か」を書く

---

## 2. 機械で守る

### permissions で受け入れテストの編集を止める

`.claude/settings.json`（プロジェクトで共有する設定）:

```json
{
  "permissions": {
    "deny": [
      "Edit(tests/acceptance/**)",
      "Edit(e2e/**)",
      "Edit(specs/**)",
      "Read(.env*)",
      "Read(playwright/.auth/**)"
    ]
  }
}
```

- `Edit(...)` は、ファイルを編集する組み込みのツール（Edit・Write・NotebookEdit）に効く。
  `dir/**` の形の deny は、どの深さの `dir` にも効く
- Claude Code が解析できる Bash のコマンド（リダイレクト・`sed`・`tee` など）にも効くが、**Bash ではすり抜けられる場合がある**とドキュメントに書かれている。
  下のフックと CI で補う
- `Read(...)` の deny は、同じパスへの Edit・Write も止める
- 書き方の詳細: [Claude Code: Permissions](https://code.claude.com/docs/en/permissions)

### PreToolUse フックで守る

`.claude/settings.json` に追加:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Edit|Write|Bash",
        "hooks": [{ "type": "command", "command": "node \"${CLAUDE_PROJECT_DIR}/.claude/hooks/protect-tests.mjs\"" }]
      }
    ]
  }
}
```

`.claude/hooks/protect-tests.mjs`（守るパスへの変更をブロックする）:

```js
import { readFileSync } from 'node:fs';

const input = JSON.parse(readFileSync(0, 'utf-8'));
const protectedPaths = [/tests[\\/]acceptance[\\/]/, /(^|[\\/])e2e[\\/]/, /(^|[\\/])specs[\\/]/];

const target =
  input.tool_name === 'Bash' ? input.tool_input?.command ?? '' : input.tool_input?.file_path ?? '';

// Bash は、守るパスに書き込みそうなコマンドだけを止める（読むだけは許す）
const writes = input.tool_name !== 'Bash' || /(>|sed\s+-i|rm\s|mv\s|cp\s|tee\s)/.test(target);

if (writes && protectedPaths.some((p) => p.test(target))) {
  console.error('受け入れテストとシナリオは変更できません。変える理由を書いて、人に確認してください。');
  process.exit(2); // 2 で終わるとツールの実行がブロックされ、メッセージが Claude に返る
}
process.exit(0);
```

- フックの入力（標準入力の JSON）には `tool_name` と `tool_input` が入る。
  Edit・Write の `tool_input.file_path` は絶対パス、Bash は `tool_input.command`
- 人が受け入れテストを直すときは、フックを外すのではなく、人が自分で編集する
- 書き方の詳細: [Claude Code: Hooks](https://code.claude.com/docs/en/hooks)

### Stop フックで「通るまで終われない」ようにする

`.claude/settings.json` に追加:

```json
{
  "hooks": {
    "Stop": [
      { "hooks": [{ "type": "command", "command": "bash \"${CLAUDE_PROJECT_DIR}/.claude/hooks/verify.sh\"" }] }
    ]
  }
}
```

`.claude/hooks/verify.sh`（型・リント・テストが通らなければ作業に戻す）:

```bash
#!/usr/bin/env bash
input=$(cat)
# 2 回目以降（Stop フックで戻された後）の無限ループを避ける
if echo "$input" | grep -q '"stop_hook_active":\s*true'; then exit 0; fi

if ! out=$(npm run -s typecheck 2>&1 && npm run -s lint 2>&1 && npm test --silent 2>&1); then
  echo "検証に失敗しました。直してから終えてください:" >&2
  echo "$out" | tail -n 40 >&2
  exit 2
fi
exit 0
```

- Claude Code のドキュメント: Stop フックが終了コード 2 を返すと、Claude は止まらずに作業を続け、標準エラーの内容を理由として受け取る。
  `stop_hook_active` は、Stop フックで戻されて作業を続けているときに `true` になる
- 遅いテスト（E2E）は Stop フックに入れず、CI に任せる

### CI と CODEOWNERS

- [CI の設計: テストの完全性の検査](ci-pipeline.md#5-テストの完全性の検査ai-の時代に足すもの)
- フックはローカルの設定なので、外せる。
  チームや企業では、組織が配る**管理設定**（`managed-settings.json`）で deny を強制できる（ユーザー・プロジェクトの設定より優先される）。
  それでも**最後の砦は CI**

---

## 3. 役割を分ける（サブエージェント）

### ブラウザで確かめる役

`.claude/agents/e2e-verifier.md`:

```markdown
---
name: e2e-verifier
description: 画面の変更を、利用者と同じようにブラウザで操作して確かめる。実装の変更が終わったあとに使う。
tools: Bash, Read, Glob, Grep
---

あなたはチームの中で、テストの視点（境界・例外・何が起こりうるか）を受け持つ評価役です。コードは変更しません。

1. `specs/` から、今回の変更に関係する受け入れ基準を読む
2. アプリを起動し（`docker compose -f compose.e2e.yml up -d --wait`）、`playwright-cli` で画面を操作する
3. 受け入れ基準の例ごとに、期待どおりかを確かめ、スクリーンショットを `artifacts/` に保存する
4. 境界の値・エラー・権限で見えない場合も試す
5. 結果を表で返す: ID・操作・期待・実際・判定・スクリーンショットのパス

採点は甘くしないでください。期待と違う点は、小さくても「失敗」として報告してください。
```

- Anthropic の報告では、そのままの Claude は QA として弱く、表面的に確かめがち。
  **境界・エラーを試すことを明示**し、採点を甘くしないよう書く
- 確かめる役には**コードを編集させない**（`tools` に Edit・Write を入れない）

### 壊してみる役

- 「テストを通したまま、利用者から見て壊す方法を探して」と頼む役を作ると、テストの穴が見つかる（[レビュー](reviewing-ai-tests.md#5-わざと壊してみる)）

---

## 4. Test Agents を使うとき

対象は Playwright Test Agents。

- **planner**: 計画（`specs/*.md`）の期待値が、今の動きの写しになっていないか。
  承認してから generator へ
- **generator**: テスト名に ID があるか。
  要素の選び方（`getByRole`）
- **healer**: **アサーション・期待値を変えていないか**。
  `skip` にしたテストは、本当に機能が壊れているか

- 導入: `npx playwright init-agents --loop=claude`。
  Playwright を更新したら作り直す

---

## 5. ブラウザの操作の道具

| 道具 | 向く場面 |
|---|---|
| Playwright CLI（`playwright-cli`） | Claude Code などシェルを使えるエージェント。トークンが少ない |
| Playwright MCP | MCP しか使えない環境、構造化した操作 |
| Chrome DevTools MCP | パフォーマンス・コンソール・ネットワークを調べるとき |

- ブラウザで開いたページやテストのデータに埋め込まれた指示に従ってしまう（間接のプロンプトインジェクション）ことがある。
  **開くのはテスト環境だけ**にし、外部のサイトを開かせない
- どれを使っても、**ログインした状態で何でもできる**。
  テスト環境とテスト用のアカウントだけで使う（[認証のテスト設計](auth-test-design.md#5-ai-エージェントと資格情報)）
