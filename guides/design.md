# デザインと上流工程

Figma の選び方・動くプロトタイプの作り方・仕様からシナリオを作る方法を、状況から選ぶための判断ガイドです。

## まとめ

- **作り方は目的で分ける**: 案出しは Make、デザインの上で動かすなら code layers、本物の部品なら Claude Code
- **共有の決まりを先に見る**: URL を渡せるかどうかで、使える見せ方がほぼ決まる
- **自作は 1 段ずつ**: いきなり専用の環境を作らない
- **決まったことは残す**: 会議で決めたことを、仕様とテストにつなげる

## プロトタイプを作る

| 状況・条件 | 案 | 文書 |
|---|---|---|
| 使える道具や共有に制限がある | 道具 5 段階 × 共有 3 段階で選ぶ | [道具と共有ごとの進め方](../notes/upstream-prototyping/design/by-environment.md) |
| 会社の条件から選びたい | 6 つの問いで型を見る | [会社の条件ごとの選び方](../notes/upstream-prototyping/design/choosing-by-company.md) |
| 案をたくさん見たい | 50 個の案から探す | [できることの案](../notes/upstream-prototyping/design/ideas.md) |
| 会議の前に触れる形にする | code layers で動かす | [code layers で動かす](../notes/upstream-prototyping/design/code-layers-refinement.md) |
| Figma か自作かで迷う | テンプレートのリポジトリから | [Figma か自作か](../notes/upstream-prototyping/design/in-house-vs-figma.md) |
| 事例を示したい | 国内外の事例と出典 | [上流工程の事例](../notes/upstream-prototyping/facts/company-cases.md) |

## 画面の流れだけ先に作る

| 状況・条件 | 案 | 文書 |
|---|---|---|
| Figma にワイヤーが欲しい | Flow Sketch | [Flow Sketch](../lab/typescript/figma-flow-sketch/README.md) |
| Figma のデザインを URL なしで触ってもらう | Flow Pack の 1 ファイルの HTML | [Flow Pack](../lab/typescript/figma-flow-pack/README.md) |
| URL を渡せない相手に見せる | flow-proto の 1 ファイルの HTML | [flow-proto](../lab/typescript/flow-proto/README.md) |
| 流れの書き方を知りたい | 1 行に 1 つのつながりを書く | [流れの書き方](../lab/typescript/flow-syntax/docs/format.md) |

## Figma を選ぶ

| 状況・条件 | 案 | 文書 |
|---|---|---|
| プランと席を決める | デザインする人は Full、見る人は無料 | [プランと料金](../notes/figma/facts/plans-and-pricing.md) |
| 製品が多くて迷う | 関係が深い 3 つから見る | [Figma の製品](../notes/figma/facts/products.md) |
| 動きの作り方に迷う | 画面をつなぐか、Make で作る | [プロトタイプの機能](../notes/figma/facts/prototyping.md) |
| AI に書き込みまで任せたい | 下書きやブランチで区切る | [Figma で任せる範囲](../notes/ai-agent-permissions/design/figma-sandbox.md) |
| AI の費用や上限が気になる | クレジットと MCP の上限を見る | [AI の機能](../notes/figma/facts/ai-tools.md) |

## 仕様からシナリオを作る

| 状況・条件 | 案 | 文書 |
|---|---|---|
| 進め方を決める | 重要な流れの 1 機能から | [まとめ方の比較](../notes/spec-to-e2e/design/approaches-and-roadmap.md) |
| 資料を機能ごとにまとめる | 対応は人が台帳に書く | [機能のまとめ](../notes/spec-to-e2e/design/feature-brief-agent.md) |
| 壊れにくいシナリオが要る | 作る役にコードを読ませない | [シナリオの仕組み](../notes/spec-to-e2e/design/scenario-agent.md) |
| 設定ファイルから始める | 例のファイル一式を置く | [ファイル一式](../notes/spec-to-e2e/design/starter-kit.md) |
| デザインとの差を見つける | 助言のレポートとして回す | [ZOZO の方法の流用](../notes/spec-to-e2e/design/zozo-reuse.md) |

## 詳細ページ

この分野の文書の一覧です。
どんなときに読むかは、各文書の冒頭にあります。

### figma-flow-pack

- [Flow Pack（触れる HTML に書き出すプラグイン）](../lab/typescript/figma-flow-pack/README.md)

### figma-flow-sketch

- [Flow Sketch（Figma の流れのプラグイン）](../lab/typescript/figma-flow-sketch/README.md)

### flow-proto

- [flow-proto](../lab/typescript/flow-proto/README.md)

### flow-syntax

- [flow-syntax（流れの書き方の共通部品）](../lab/typescript/flow-syntax/README.md)
- [流れとプロトタイプの書き方](../lab/typescript/flow-syntax/docs/format.md)

### figma

- [Figma（プラン・製品・AI・プロトタイプ）](../notes/figma/README.md)
- [事実: AI 機能と AI クレジット](../notes/figma/facts/ai-tools.md)
- [事実: プランと料金（個人・チーム・会社）](../notes/figma/facts/plans-and-pricing.md)
- [事実: Figma の製品](../notes/figma/facts/products.md)
- [事実: プロトタイプの機能](../notes/figma/facts/prototyping.md)
- [参考文献](../notes/figma/references.md)

### prompt

- [デザインシステム](../notes/prompt/デザインシステム.md)

### spec-to-e2e

- [デザイン・仕様から機能ごとのまとめと E2E シナリオを作る](../notes/spec-to-e2e/README.md)
- [まとめ方の比較とおすすめの進め方](../notes/spec-to-e2e/design/approaches-and-roadmap.md)
- [機能ごとのまとめを作る仕組み](../notes/spec-to-e2e/design/feature-brief-agent.md)
- [コードに依存しない E2E シナリオを作る仕組み](../notes/spec-to-e2e/design/scenario-agent.md)
- [最初に置くファイル一式](../notes/spec-to-e2e/design/starter-kit.md)
- [ZOZO のやり方から流用できること](../notes/spec-to-e2e/design/zozo-reuse.md)
- [事実: Claude Code の部品とエージェントの組み方](../notes/spec-to-e2e/facts/claude-code-parts.md)
- [事実: Figma と Confluence から読む手段](../notes/spec-to-e2e/facts/figma-confluence-access.md)
- [事実: シナリオの書き方の形式](../notes/spec-to-e2e/facts/scenario-formats.md)
- [事実: ZOZO の UI 差分検知の事例](../notes/spec-to-e2e/facts/zozo-ui-diff-case.md)
- [参考文献](../notes/spec-to-e2e/references.md)

### upstream-prototyping

- [AI 時代の上流工程とプロトタイプ](../notes/upstream-prototyping/README.md)
- [考察: 使える道具と共有のルールごとの進め方](../notes/upstream-prototyping/design/by-environment.md)
- [考察: 会社の条件ごとの選び方・始め方・落とし穴](../notes/upstream-prototyping/design/choosing-by-company.md)
- [会議の前に code layers で動かす](../notes/upstream-prototyping/design/code-layers-refinement.md)
- [考察: デザインから動くプロトタイプへ — できることの案](../notes/upstream-prototyping/design/ideas.md)
- [考察: Figma か、自作の道具か](../notes/upstream-prototyping/design/in-house-vs-figma.md)
- [事実: 上流工程の工夫の事例（国内・海外）](../notes/upstream-prototyping/facts/company-cases.md)
- [事実: 自作の環境と、デザインシステムの持ち込み](../notes/upstream-prototyping/facts/in-house-tools.md)
- [事実: プロトタイプの道具・文脈の渡し方・共有と管理の仕組み](../notes/upstream-prototyping/facts/tools-and-context.md)
- [参考文献](../notes/upstream-prototyping/references.md)
