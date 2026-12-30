# flow-proto

> - **結論**: 1 つの Markdown から、外と通信しない 1 ファイルの HTML のプロトタイプを作る。
> - **読むとき**: URL を渡せない相手にも、ファイルで動く試作を見せたいとき。
> - **判断ガイド**: [デザインと上流工程](../../../guides/design.md)

画面の流れの文字から、1 ファイルで動くワイヤーのプロトタイプを作る道具。
CLI と、Claude Code のプラグイン（スキルとフック）を一緒に置いている。

## まとめ

- **1 つの Markdown から 1 つの HTML**: 流れ・画面の中身・未決のメモを書くと、ボタンで画面を移れる HTML ができる
- **外部と通信しない**: 画像・フォント・スクリプトを外から読まない。
  CSP で外部の読み込みを止めている。
  URL を渡せない会社でも、ファイルで渡して得意先の PC で開ける
- **作る前に調べる**: 開始がない・たどり着けない画面・行き止まり・名前の書き間違いを知らせる
- **シナリオのたたき台**: つながりごとに Given / When / Then を書き出す
- **Claude Code で使う**: スキルが要件や議事録から Markdown を書き、フックが書き換えのたびに調べる。
  AI は HTML を書かず、形は CLI が決まった形で作る
- **Figma がなくてもよい**: 流れの書き方は Figma のプラグイン（figma-flow-sketch）と同じ。
  Figma があれば、同じ文字をワイヤーの画面にもでき、Figma で直した流れを `init --from` で戻せる

見本は GitHub Pages に置いている（<https://p-ota-q.github.io/inventory/flow-proto/>）。
スマホでも開いて、ボタンで画面を移れる。

ねらいは [できることの案](../../../notes/upstream-prototyping/design/ideas.md) の A6（単一の HTML）・A10（流れだけ先に）・B8（作り方をスキルに）・C6（未決を画面に）・C8（テストのシナリオ）。

---

## 必要なもの

- Node.js 22.18 以上（`.ts` をそのまま動かす）
- 動かすだけなら `npm install` は要らない。
  依存するパッケージはテストと型の確認のためだけ

## CLI の使い方

このフォルダーで動かす。
ほかの場所からは `node <このフォルダー>/src/cli.ts` で動く。

```bash
# 見本を置く
node src/cli.ts init prototype.flow.md

# Figma（Flow Sketch）から書き出した流れから、たたき台を作る
node src/cli.ts init prototype.flow.md --from flow.txt --title 備品の貸し出し

# 調べる（エラーがあれば終了コード 1。--strict なら注意でも 1）
node src/cli.ts check prototype.flow.md

# HTML を作る（既定は prototype.html。スマホの枠なら --frame phone）
node src/cli.ts build prototype.flow.md --frame phone

# シナリオのたたき台
node src/cli.ts scenarios prototype.flow.md -o prototype.scenarios.md

# フォルダーの *.flow.md を全部 HTML にし、一覧のページ（index.html）を作る
node src/cli.ts gallery examples -o examples/gallery
```

書き方は [流れとプロトタイプの書き方](../flow-syntax/docs/format.md) にまとめた（Figma のプラグインと共通）。
見本は `examples/` にある。
どれも架空の中身。

| ファイル | 中身 | 試せる書き方 |
|---|---|---|
| `lending.flow.md` | 備品の貸し出し | 一覧・重ねて開く絞り込み・申請 |
| `signup.flow.md` | 勉強会の参加申し込み | 入力・確認・完了と、確認からの戻り |
| `settings.flow.md` | 通知の設定 | 設定の入口・重ねて開く確認・点線のボタン |
| `error-recovery.flow.md` | 送信に失敗したときの戻り | 失敗からのやり直し・下書き |

`gallery` が作るのは、見本ごとに PC の幅（`<名前>.html`）とスマホの枠（`<名前>.phone.html`）の 2 つと、一覧の `index.html`。
エラーがあれば作らず、`--strict`（または環境変数 `SITE_STRICT=1`）なら注意でも作らない。
`main` に push すると、`site/pages.json` の設定で Pages の `/inventory/flow-proto/` に置かれる。
共通ナビは差し込まない（外のスクリプトになり、CSP で止まるため）。

## Claude Code で使う

このリポジトリの置き場所（marketplace）から入れる。
Claude Code のセッションで次を打つ。

```text
/plugin marketplace add p-ota-q/inventory
/plugin install flow-proto@ota-inventory
```

GitHub に SSH の鍵を置いていない PC では、Claude Code を起動する前に環境変数 `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1` を設定する。
手元で直しながら試すときは、入れずに `claude --plugin-dir <このフォルダー>` で 1 回だけ読み込める。

入れると、このフォルダーだけが Claude Code のキャッシュに写される。
そのため、流れの読み書きと書き方の説明は、`../flow-syntax` の写し（`vendor/flow-syntax/`）から読む。
写しは手で直さない。
元の `../flow-syntax` を直してから `npm run sync-syntax` を動かす。
写しが元と違えば、テスト（`test/vendor.test.ts`）が失敗する。

入れた人に変更が届くのは、`.claude-plugin/plugin.json` の `version` が変わったときだけ。
プラグインの中身（`src/`・`skills/`・`hooks/`・`vendor/`）を変えたら、`version` を上げる。

- **スキル `/flow-proto:prototype`**: 材料（要件・議事録・画面のメモ）を渡すと、`.flow.md` を書き、調べて、HTML を作る。
  決まっていないことは推測で埋めず「未決」に書く。
  データはダミーにする
- **フック**: Claude が `*.flow.md` を書き換えるたびに `check` が動き、エラーと注意を Claude に返す。
  Claude はそれを見て直す
- スキルは、頼まなくても「プロトタイプを作って」のような話で使われることがある

例:

```text
/flow-proto:prototype docs/meeting-0110.md の要件で、申し込みの流れのたたき台を作って
```

## 作った HTML でできること

- ボタンで画面を移る・重ねて開く・戻る（Esc や背景のクリックでも閉じる）
- 左の案内から好きな画面に飛ぶ・最初から・未決のメモを隠す
- 点線のボタン（どこにもつながっていない）を押すと、そう知らせる
- URL の `#s3` のような印で、その画面から開ける
- 印刷すると、全部の画面が 1 枚ずつ並び、ボタンに行き先が付く。
  PDF にして渡す見せ方（D8）にも使える

## 限界

- 見た目はわざと白黒のワイヤー。
  色・フォント・細かい配置は書けない
- 入力した値は保存しない。
  入力で表示が変わるような動きは作れない
- 1 画面の中身は Markdown の決まった書き方だけ。
  細かい画面は [wiremd](https://github.com/teezeit/wiremd) のような道具が向く
- 流れを読む部分（`src/flow.ts`）は figma-flow-sketch の写し。
  書き方を変えるときは両方を直す

## 確かめたこと

- 単体テスト 57 件（読む・調べる・シナリオ・HTML・画面の動き・CLI・フック・一覧）
- Node で作った HTML のスクリプトが、HTML の中で動くこと（happy-dom）
- CSP のハッシュが、埋め込んだスクリプトとスタイルに合うこと
- `claude plugin validate` が通ること
- GitHub の置き場所から入れたキャッシュの写しで、CLI とフックが動くこと
- 本物のブラウザー（Chromium）で、PC の幅とスマホの大きさの両方について、次のこと（`e2e/`。CI の `flow-proto-check` で動く）
  - CSP に止められずにスクリプトが動き、コンソールに CSP の違反やエラーが出ない
  - 外部へ通信しない
  - 開始の画面から、ボタンを押すだけで全部の画面に移れる
  - どのつながりのボタンも、移る・重ねて開く・戻るのとおりに動く（重ねた画面は Esc でも閉じる）
  - 点線のボタン・未決のメモの切り替え・URL の `#s1`・印刷のときに全部の画面が並ぶこと

CI の結果（Artifacts の `flow-proto-e2e-report`）に、スマホの大きさで開いた各画面の写真が入る。

## まだ確かめていないこと

- Edge・Safari（iPhone）での見た目と動き
- 印刷して PDF にしたときの、紙の上での見た目
- Claude Code の会話の中で、スキルが呼ばれ、フックが働くか（キャッシュの写しで CLI とフックが動くことは確かめた）

## 開発

```bash
npm ci
npm run typecheck
npm test
npm run example   # examples/lending.html を作る
npm run gallery   # examples/gallery/ に全部の見本と一覧を作る

# 本物のブラウザーで確かめる（初回だけ Chromium を入れる）
npx playwright install chromium
npm run e2e
```

- `src/flow.ts`: 流れの文字の読み書き（[flow-syntax](../flow-syntax/README.md) の写しを出し直す）
- `vendor/flow-syntax/`・`scripts/sync-flow-syntax.ts`: flow-syntax の写しと、写すスクリプト
- `src/skeleton.ts`: 流れの文字から .flow.md のたたき台を作る（`init --from`）
- `src/spec.ts`: Markdown を読み、画面ごとの中身に分ける
- `src/check.ts`・`src/graph.ts`: 調べる・たどる
- `src/render.ts`・`src/client.ts`: HTML を作る・HTML の中で動くスクリプト
- `src/scenarios.ts`: シナリオのたたき台
- `src/gallery.ts`: 見本を全部 HTML にし、一覧のページを作る
- `e2e/`: 本物のブラウザーでの確かめ（Playwright）。
  `e2e/serve.ts` が一覧を作って `/inventory/flow-proto/` の下で配る
- `src/cli.ts`・`src/hook.ts`: CLI と Claude Code のフック
- `.claude-plugin/`・`skills/`・`hooks/`: Claude Code のプラグイン
