# flow-syntax（流れの書き方の共通部品）

> - **結論**: 流れの文字を読み書きする関数を、2 つの道具のために 1 か所にまとめた部品。
> - **読むとき**: Flow Sketch や flow-proto の、書き方を読む部分を直すとき。
> - **判断ガイド**: [デザインと上流工程](../../../guides/design.md)

画面の流れの文字を読み書きする関数を 1 か所に置いたもの。
[Flow Sketch](../figma-flow-sketch/README.md)（Figma のプラグイン）と [flow-proto](../flow-proto/README.md)（1 ファイルのプロトタイプ）の両方が、これを使う。

## まとめ

- **1 か所だけ**: 前は 2 つの道具が同じ `flow.ts` の写しを持っていた。
  片方だけ直して食い違わないよう、ここにまとめた
- **どこでも動く**: どこにも依存しない純粋な関数だけを置く。
  Figma の中・Node の型の取り除き・ブラウザーのどれでも動く
- **書き方の説明**: [流れとプロトタイプの書き方](docs/format.md)

## 中身

| 関数 | すること |
|---|---|
| `parseFlow` | 流れの文字を読む |
| `parseFlowSource` | .flow.md なら流れだけを読む |
| `flowSource` | 流れのコードブロックを取り出す |
| `toFlowText` | 流れの文字に書き出す |
| `toMermaid` | Mermaid の図に書き出す |
| `toJson` | JSON に書き出す |
| `displayLabel` | ボタンの文言を決める |

## 使い方

各道具の `src/flow.ts` は、ここをそのまま出し直す 1 行だけにしている。

```ts
export * from '../../flow-syntax/src/flow.ts';
```

flow-proto だけは、Claude Code のプラグインとして入れたときにこのフォルダーが見えなくなるので、写し（`flow-proto/vendor/flow-syntax/`）から読む。
ここを直したら、flow-proto で `npm run sync-syntax` を動かして写しも直す。
忘れると、flow-proto のテストが失敗して知らせる。

- npm の workspaces は使っていない。
  相対の import にすると、esbuild（Flow Sketch）と Node の型の取り除き（flow-proto）の両方がそのまま読める
- Flow Sketch の `tsconfig` は、`.ts` 付きの import を読むため `allowImportingTsExtensions` にしている
- 書き方（記号や言葉）は変えない。
  変えるときは、2 つの道具の両方のテストと、往復のテストを通す

## 開発

```bash
npm ci
npm run typecheck
npm test
```

ここを直すと、CI の `flow-syntax-check` に加えて、2 つの道具の check（`figma-flow-sketch-check`・`flow-proto-check`）も動く。
Flow Sketch と flow-proto の往復は、`figma-flow-sketch/test/roundtrip.test.ts` で確かめる。
