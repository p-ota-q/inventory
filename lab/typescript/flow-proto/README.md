# flow-proto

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
  Figma があれば、同じ文字をワイヤーの画面にもできる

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

# 調べる（エラーがあれば終了コード 1。--strict なら注意でも 1）
node src/cli.ts check prototype.flow.md

# HTML を作る（既定は prototype.html。スマホの枠なら --frame phone）
node src/cli.ts build prototype.flow.md --frame phone

# シナリオのたたき台
node src/cli.ts scenarios prototype.flow.md -o prototype.scenarios.md
```

書き方は [flow-proto の書き方](docs/format.md) にまとめた。
見本は `examples/lending.flow.md`（備品の貸し出し）。

## Claude Code で使う

プラグインとして読み込む。

```bash
claude --plugin-dir <このフォルダー>
```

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

- 単体テスト 49 件（読む・調べる・シナリオ・HTML・画面の動き・CLI・フック）
- Node で作った HTML のスクリプトが、HTML の中で動くこと（happy-dom）
- CSP のハッシュが、埋め込んだスクリプトとスタイルに合うこと
- `claude plugin validate` が通ること

## まだ確かめていないこと

- 本物のブラウザー（Chrome・Edge・Safari）での見た目と動き。
  CSP のハッシュで、スクリプトが止められずに動くか
- 印刷と PDF にしたときの見た目
- Claude Code にプラグインとして読み込んで、スキルとフックが動くか

## 開発

```bash
npm ci
npm run typecheck
npm test
npm run example   # examples/lending.html を作る
```

- `src/flow.ts`: 流れの文字を読む（figma-flow-sketch の写し）
- `src/spec.ts`: Markdown を読み、画面ごとの中身に分ける
- `src/check.ts`・`src/graph.ts`: 調べる・たどる
- `src/render.ts`・`src/client.ts`: HTML を作る・HTML の中で動くスクリプト
- `src/scenarios.ts`: シナリオのたたき台
- `src/cli.ts`・`src/hook.ts`: CLI と Claude Code のフック
- `.claude-plugin/`・`skills/`・`hooks/`: Claude Code のプラグイン
