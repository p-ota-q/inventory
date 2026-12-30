# Flow Sketch（Figma の流れのプラグイン）

> - **結論**: 画面の流れを文字で書くと、AI も通信も使わずに、Figma のワイヤーとつながりができる。
> - **読むとき**: Figma で画面の流れを素早く作るときや、Figma のつながりを文字に書き出すとき。
> - **判断ガイド**: [デザインと上流工程](../../../guides/design.md)

画面の流れを文字で書くと、Figma にワイヤーの画面とプロトタイプのつながりを作る Figma プラグイン。
逆に、今のページのつながりを文字・Mermaid・JSON に書き出せる。

## まとめ

- **文字から作る**: `一覧 --> 詳細: 行をタップ` のように書くと、画面のフレーム・ボタン・クリックで移るつながりを作る
- **書き出す**: 今のページのつながりを、同じ書き方の文字に戻す。
  Mermaid（図にする用）と JSON（Claude Code やテストのシナリオ作りに渡す用）にもできる
- **往復できる**: 会議で Figma の上で直したつながりを書き出し、文字を直して作り直せる。
  書き出した文字は、flow-proto で動く HTML にもできる（[Figma と行き来する](../flow-syntax/docs/format.md#figma-と行き来する)）
- **AI も通信も使わない**: AI クレジットが要らず、無料の Starter プランでも使える。
  プラグインは外部と通信しない
- **ねらい**: 見た目を描く前に、画面の流れだけを先に作って確かめる（[できることの案](../../../notes/upstream-prototyping/design/ideas.md) の A10）

```mermaid
flowchart TB
  T["流れの文字"] -->|"画面を作る"| F["Figma の<br>ワイヤーとつながり"]
  F -->|"会議で直す"| F
  F -->|"書き出す"| T
  F -->|"書き出す"| J["JSON・Mermaid"]
```

---

## 試し方

Figma のデスクトップアプリで、開発中のプラグインとして読み込む。
ブラウザ版の Figma では、開発中のプラグインを読み込めない。

### 1. ビルドする

Node.js 22 で確かめた。

```bash
cd lab/typescript/figma-flow-sketch
npm ci
npm run build
```

`dist/code.js` と `dist/ui.html` ができる。
直しながら使うなら `npm run watch` で、保存のたびに作り直す。
`src/ui.html` だけを直したときは作り直されないので、`npm run build` する。

### 2. Figma に読み込む

1. デスクトップアプリで Figma Design のファイルを開く
2. メニューの **Plugins** → **Development** → **Import plugin from manifest…** を選ぶ
3. このフォルダーの `manifest.json` を選ぶ
4. **Plugins** → **Development** → **Flow Sketch（流れの文字 ⇄ ワイヤー）** で開く

メニューの名前は Figma の版で変わることがある。

---

## 使い方

### 文字から画面を作る

1. 上の欄に流れを書く（例が入っている）
2. 大きさ（スマホ・タブレット・PC）を選ぶ
3. **画面を作る** を押す

今のページの中身の右に、画面が並ぶ。
開始の画面から近い順に、左から右へ列を作る。
ボタンを押すと移るつながりと、プロトタイプの開始点も作る。

画面の中身は「ここに画面の中身を描く」という空きにしてある。
デザイナーが描くのは、そこだけでよい。

### つながりを書き出す

1. **書き出す** を押す
2. 形を選ぶ（この書き方・Mermaid・JSON）
3. **コピー** か **ファイルに保存** を押す

**上の欄に入れる** を押すと、書き出した文字を上の欄で直して、作り直せる。

ページの直下とセクションの中のフレームを、画面として扱う。
ボタンの文言は、つながりを持つノードの中の最初の文字にする（文字がなければノードの名前）。

---

## 書き方

1 行に 1 つのつながりを書く。
書き方は flow-proto と同じで、[流れとプロトタイプの書き方](../flow-syntax/docs/format.md) にまとめた。

```text
[*] --> 一覧
一覧 --> 詳細: 行をタップ
詳細 -.-> 削除の確認: 削除
削除の確認 --> [back]: やめる
```

- flow-proto の `.flow.md` をまるごと貼ってもよい。
  流れのコードブロックだけを読む
- 読めない行は、行番号つきで上の欄の下に出る。
  読めた行だけで画面を作る

---

## 書き出しの形

### この書き方

上の欄と同じ書き方。
読み戻すと同じ流れになる。

### Mermaid

GitHub などで図にする用の `flowchart`。
開始は「開始」、戻るは「前の画面」という丸い印にする。
読み戻すと形が変わる。

### JSON

```json
{
  "format": "figma-flow-sketch",
  "version": 1,
  "screens": [{ "name": "一覧", "figmaId": "1:2" }],
  "starts": ["一覧"],
  "links": [
    {
      "from": "一覧",
      "to": "詳細",
      "label": "行をタップ",
      "kind": "navigate",
      "trigger": "ON_CLICK"
    }
  ]
}
```

- `kind` は `navigate`（移る）・`overlay`（重ねて開く）・`back`（戻る）
- `trigger` は Figma のきっかけの種類（`ON_CLICK`・`AFTER_TIMEOUT` など）
- 使い道は [Figma の遷移からテストのシナリオを作る](../../../notes/testing/design/scenario-workflow.md) を参照

---

## できないこと

- **作り直しは足すだけ**: 同じ名前の画面があっても、新しく作る。
  前に作った画面にボタンを足すことはしない
- **書き出しで省くもの**: ほかのページへのつながり・画面の中の動き（スクロール・部品の切り替え）・URL を開く・変数と条件分岐
- **重ねた画面を閉じる**: 書き出しでは「戻る」（`[back]`）にまとめる。
  作り直すと「前の画面に戻る」になる
- **きっかけ**: 作るのはクリックだけ。
  書き出しでは、画面そのものにあるつながり（時間で移るなど）は「時間で」などの文言にする
- **同じ名前の画面**: 書き出しでは 2 つ目から「名前 (2)」にする
- **フォント**: Noto Sans JP を先に使い、読めなければ Inter にする

## 確かめたこと

- 純粋なロジック（読む・書き出す・並べる・ページのつながりのまとめ）は、単体テストで確かめた
- Figma とのやりとり（`src/code.ts`）は、Figma の API の小さな偽物の上で、作る → 書き出すで元に戻ることを確かめた
- flow-proto の見本すべてを、Figma に作る → 書き出す → flow-proto で読むと、同じ画面とつながりになることを確かめた（`test/roundtrip.test.ts`）
- プラグインの画面（`src/ui.ts`）は、happy-dom の上でボタンとメッセージのやりとりを確かめた

Figma のデスクトップアプリでは、まだ動かしていない。
次のことは、本物の Figma で確かめる必要がある。

- 開発中のプラグインとして読み込めるか（`manifest.json` の `id` は仮の値）
- オートレイアウトの画面・ボタンの見た目と、Noto Sans JP が使えるか
- 作ったつながりが、プレゼンテーションで動くか（移る・重ねて開く・戻る）
- 開始点が、プロトタイプの流れの一覧に出るか
- セクションの中のフレームを画面として書き出せるか
- **コピー** と **ファイルに保存** が、プラグインの画面の中で動くか

---

## 開発

```bash
npm run typecheck  # 型を調べる（本体と画面の 2 つ）
npm test           # テスト（Vitest。画面は happy-dom）
npm run build      # dist/ に作る
```

| ファイル | 中身 |
|---|---|
| `src/flow.ts` | 流れの読み書き（[flow-syntax](../flow-syntax/README.md) を出し直す） |
| `src/layout.ts` | 画面の並べ方 |
| `src/page-flow.ts` | ページのつながりのまとめ |
| `src/code.ts` | Figma の中で動く本体 |
| `src/ui.ts` | プラグインの画面 |
| `scripts/build.mjs` | ビルド |

- 本体は Figma の型（`@figma/plugin-typings`）、画面は DOM の型で調べる。
  2 つの型がぶつかるので、`tsconfig.json` と `tsconfig.ui.json` に分けた
- 画面のテスト（`test/ui.test.ts`）は DOM の型を使うので、`tsconfig.ui.json` の側で調べる
- 画面のスクリプトは、ビルドのときに `dist/ui.html` の中に埋め込む
- Figma の API の使い方は [Plugin API の公式ドキュメント](https://developers.figma.com/docs/plugins/) を参照

## 関連

- [AI 時代の上流工程とプロトタイプ](../../../notes/upstream-prototyping/README.md)
- [Figma のプロトタイプの機能](../../../notes/figma/facts/prototyping.md)
- [テストのシナリオの材料（Plugin API の reactions）](../../../notes/testing/facts/scenario-sources.md)
