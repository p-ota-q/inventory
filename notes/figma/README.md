# Figma（プラン・製品・AI・プロトタイプ）

> - **結論**: 料金はプランと席の種類で決まり、作り方は画面をつなぐか、Make で生成するかの 2 通り。
> - **読むとき**: Figma で何ができて、いくらかかるかを短くつかみたいとき。
>   はじめに読む。
> - **判断ガイド**: [デザインと上流工程](../../guides/design.md)

Figma でプロトタイプを作ることを考えるための下調べ。
料金（個人・チーム・会社）、製品（Figma Design・FigJam・Figma Make など）、AI の機能、プロトタイプの機能を集めた。
**事実（facts/）と考察（design/）を分けている**。
今は情報収集の段階なので、事実だけを置いている。
考察は「次に考えること」に論点だけ書いた。
出典は [参考文献](references.md) にまとめた。

## まとめ

- **料金は「プラン」×「席（シート）の種類」**（事実）
  - プラン: Starter（無料）・Professional・Organization・Enterprise。
    学生・教員は Education（無料）
  - 席: Full（全製品で作れる）・Dev（Dev Mode）・Collab（FigJam・Slides・コメント）・View（見るだけ、**無料**）
  - Full の席は 1 か月 Professional $16（月払いなら $20）・Organization $55・Enterprise $90。
    Organization 以上は年払いだけ
  - 日本円でも払える。
    円の金額は公式で確かめられなかった（二次情報では Professional の Full が年払いで月 ¥2,400）
- **Figma は 10 個ほどの製品の集まりになった**（事実）: Figma Design・FigJam・Dev Mode・Slides・Make・Draw・Buzz・Motion・Specs、別の製品として Weave。
  Full の席ならすべて使える
- **Figma Sites は 2027-02-01 に終わる**（事実）: 新しいサイトは作れず、今あるサイトは Make に移す（[製品](facts/products.md#figma-sites)）
- **プロトタイプの作り方は 2 通り**（事実）
  - **Figma Design**: 描いた画面を「きっかけ → 動作」でつなぐ。
    変数・条件分岐で状態も持てる（有料プラン）
  - **Figma Make**: 文章とデザインの添付から、**コードで動く**プロトタイプを作る。
    公開すると URL で開ける。
    Organization・Enterprise は組織の中だけに絞れる
- **AI は AI クレジットで払う**（事実）
  - Full の席に毎月 3,000〜4,250、ほかの席に 500。
    足りなければ組織でまとめ買いか従量課金
  - Make と agent は使う量が作業しだい（アプリをゼロから作ると 100 以上）。
    前もって正確には分からない
  - Figma の agent（Figma の中で作業を頼む AI）は 2026-10-06 に一般提供になり、クレジットを使うようになった
- **AI エージェントからは MCP サーバーで使う**（事実）: Claude Code などからデザインを読む・書く。
  回数の上限は席とプランで決まる（View・Collab は月 20 回）

### 席ごとに使える製品

Full と Dev の席:

| 製品 | Full | Dev |
|---|---|---|
| Figma Design（作る） | ✓ | 見る・コメント |
| Figma Make・Draw・Motion | ✓ | Make だけ下書きで試せる |
| Dev Mode | ✓ | ✓ |
| FigJam・Slides・Buzz・Specs | ✓ | ✓ |
| AI クレジット（Professional・1 か月） | 3,000 | 500 |
| 料金（Professional・1 か月・年払い） | $16 | $12 |

Collab と View の席:

| 製品 | Collab | View |
|---|---|---|
| Figma Design（作る） | 見る・コメント | 見る |
| Figma Make・Draw・Motion | Make だけ下書きで試せる | Make だけ下書きで試せる |
| Dev Mode | 基本の検査だけ | — |
| FigJam・Slides・Buzz・Specs | ✓ | 見る |
| AI クレジット（Professional・1 か月） | 500 | 500 |
| 料金（Professional・1 か月・年払い） | $3 | 無料 |

出典: [Plans & Pricing](https://www.figma.com/pricing/)、[How Figma AI credits work](https://help.figma.com/hc/en-us/articles/33459875669015-How-Figma-AI-credits-work)、[Figma Make FAQs](https://help.figma.com/hc/en-us/articles/31722591905559-Figma-Make-FAQs)

### 料金の計算の例（計算）

料金ページの値段を掛け合わせただけのもの。
税・為替・AI クレジットの追加購入は入れていない。

- **個人（無料）**
  - 構成: Starter
  - 1 か月: $0
  - 1 年: $0
- **個人**
  - 構成: Professional の Full 1 席（年払い）
  - 1 か月: $16
  - 1 年: $192
- **個人**
  - 構成: Professional の Full 1 席（月払い）
  - 1 か月: $20
  - 1 年: $240
- **小さなチーム**
  - 構成: Professional の Full 2・Dev 2・Collab 3（年払い）。
    見るだけの人は View で無料
  - 1 か月: $65
  - 1 年: $780
- **同じ人数の会社**
  - 構成: Organization の Full 2・Dev 2・Collab 3
  - 1 か月: $175
  - 1 年: $2,100

---

## 読む順番

1. お金の話: [プランと料金](facts/plans-and-pricing.md) — プラン・席・料金・円での支払い・Starter の制限・プランの違い・Education
2. 何が使えるか: [製品](facts/products.md) — 製品の一覧・Make・code layers・Sites・Motion・FigJam・Specs・Dev Mode・発表の時期
3. AI: [AI 機能とクレジット](facts/ai-tools.md) — クレジットの仕組みと消費量・Figma AI・agent・MCP サーバー
4. 本題: [プロトタイプの機能](facts/prototyping.md) — Design でのつなぎ方・変数と条件分岐・見せ方・共有・Make のプロトタイプ・プランごとの制約
5. 出典を確かめる: [参考文献](references.md)

---

## ドキュメント一覧

### facts/ — 事実（出典つき、推測を入れない）

- [plans-and-pricing.md](facts/plans-and-pricing.md): プランの一覧・席の種類と使える製品・米ドルの料金・円での支払い・
  料金の変遷（2025-03 の改定）・Starter の制限・プランごとの違い（ライブラリ・変数のモード・ブランチ・SSO）・Education
- [products.md](facts/products.md): 製品の一覧と状態（β か一般提供か）・Figma Make（公開・Payload と Supabase・Design との行き来）・
  code layers・Figma Sites（終了の予定）・Figma Motion・FigJam・Figma Specs・Dev Mode と Code Connect・大きな発表の時期
- [ai-tools.md](facts/ai-tools.md): AI クレジット（席ごとの量・まとめ買い・従量課金・機能ごとの消費量）・
  Figma AI の機能・Figma の agent・Make と code layers と Weave tools・MCP サーバーの回数の上限
- [prototyping.md](facts/prototyping.md): Figma Design のプロトタイプ（きっかけと動作・スマートアニメート・インタラクティブコンポーネント・変数と条件分岐）・
  AI でつなぐ・見せ方（スマホ・ミラー・オフライン・Slides）・共有とパスワード・Make のプロトタイプ・プランごとの制約

### その他

- [references.md](references.md): 参考文献（分野ごと・発行元と資料の種類つき）

### 関連（ほかのフォルダー）

- [testing/facts/scenario-sources.md](../testing/facts/scenario-sources.md) — Figma MCP サーバーのツール・REST API と Plugin API でプロトタイプの遷移を取り出す方法
- [testing/design/scenario-workflow.md](../testing/design/scenario-workflow.md) — Figma の遷移と状態からテストのシナリオを作る
- [cross-tool-knowledge/](../cross-tool-knowledge/) — Figma・FigJam・Jira・Confluence などをまたいで情報を見つけやすくする
- [upstream-prototyping/](../upstream-prototyping/) — AI 時代の上流工程とプロトタイプ（事例・得意先との会議で使う案）

---

## 次に考えること（考察・論点だけ）

プロトタイプの進め方を考えるときに、決めることになりそうな問い。
答えはまだ出していない。

得意先との会議で使うプロトタイプの事例と案は [upstream-prototyping/](../upstream-prototyping/) にまとめた。

1. **何を確かめるプロトタイプか**: 見た目と画面の流れなら Figma Design、入力やデータまで本物に近く動かしたいなら Figma Make、のどちらが合うか
2. **誰に、どこで見せるか**: 自分だけ・チーム・利用者のテスト・一般公開。
   Make の公開版を組織の中だけに絞れるのは Organization 以上、Design のパスワードは有料プラン、という制約との関係
3. **どのプランで始めるか**: Starter で足りるか（変数・条件分岐・パスワードが要るなら Professional）。
   Full の席は何人分要るか（見るだけの人は View で無料）
4. **AI クレジットは足りるか**: Make を何回くらい回すか。
   Full の 3,000／月で、アプリをゼロから作る指示（100 以上）が何回できるか
5. **コードにどうつなぐか**: Make のコードを使う・MCP サーバーで Claude Code に渡す・Code Connect・code layers のどれにするか
6. **テストとのつながり**: Figma の遷移からテストのシナリオを作る方法（[testing/](../testing/)）とどう組み合わせるか

---

## 調べた範囲と限界

- 調べた日: 2026-12-11。
  料金・AI クレジット・β の製品は月単位で変わるので、使う前に公式のページで確かめる
- 2026-12-23 に、ヘルプの記事（help.figma.com）は全文で確かめ直した
- **料金ページ・ブログ・フォーラム・開発者向けドキュメントは、ネットワークの制限で直接開けていない**。
  2026-12-11 に、Web 検索の結果の抜粋で確かめたまま
- 公式で確かめられなかったもの
  - 日本円の金額（二次情報だけ）
  - Professional の Dev・Collab の席の月払いの値段
  - AI クレジットの追加購入の今の値段（2026-03 のブログの値段だけ。管理画面で見られる）
  - FigJam の Starter の 1 ファイルのページ数
  - Add interactions の 1 回 20 クレジット（今の消費量の表にない）
- 資料どうしで食い違うもの: Make の公開版のアクセスを制限できるか、Config 2026 の開催日（06-23〜25 と 06-24〜26）
- Figma 以外の道具（ProtoPie・Framer・v0 など）との比べは、まだ調べていない
