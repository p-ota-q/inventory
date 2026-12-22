# 事実: 自作の環境と、デザインシステムの持ち込み

> - **結論**: 自作した会社に共通するのは、自分たちの本物の部品を AI に使わせること。
> - **読むとき**: 自作のプロトタイプの環境の例と、デザインシステムを Figma に持ち込む方法を調べるとき。
> - **判断ガイド**: [デザインと上流工程](../../../guides/design.md)

> **事実のまとめ**。
> Figma の外に自分たちのプロトタイプの環境を作った例と、Figma の中に自分たちのデザインシステムを持ち込む仕組みを並べる。
> どちらを選ぶかの考察は [design/in-house-vs-figma.md](../design/in-house-vs-figma.md) に分ける。
> 調べた日: 2026-12-11。
> 事例は企業の発表・発表の紹介記事で、数字は自己申告

## まとめ

- **自作の環境を作った例がある**
  - Reddit は社内の「Reddit Proto」を作り、UX とプロダクトの組織の全員が使い、700 件を超えるプロトタイプが動いていると紹介された
  - Zalando のデザインシステムのチームは、Claude Code の上に「ZDS Capsule」を作った。
    発表のスライドでは「Figma Make ではうまくいかなかった」
  - 英国政府の GOV.UK Prototype Kit は、政府のデザインシステムの部品でプロトタイプを作る道具。
    公開するときはパスワードが必須
- **共通しているのは「本物の部品を AI に使わせる」こと**: デザインシステムの MCP・Code Connect・デザイントークン・短いガイドラインのファイル
- **Figma の中に持ち込む道もある**: Figma Make の「Make kit」に、自分たちのデザインシステムの npm のパッケージとガイドラインを入れられる（有料プランは非公開のパッケージも使える）

---

## 1. 自作の環境の例

### Reddit: Reddit Proto

- **何か**: 社内の AI のプロトタイプの環境（「vibe-coding harness」）。
  プリンシパル UX エンジニアが作った
- **ねらい**: デザイナーが、何もない状態から**共有できる、本番に近い形のプロトタイプ**を数分で作る。
  Git を使わなくてよい
- **仕組み**: デザインシステムの MCP（プロダクトの言葉と本番のコードの対応）、独自の Figma の MCP、デザイナーの注釈を Cursor でのコードの修正にする。
  モックのデータより本物のデータを使う
- **使われ方**: UX とプロダクトの組織で利用率 100%、700 件を超えるプロトタイプが動いている
- **共有**: 経営層に安全に見せる方法と、レビューの受け方が話題にある（中身は確かめられなかった）

- 出典: [Why Reddit built its own AI prototyping harness（Lenny's Newsletter）](https://www.lennysnewsletter.com/p/why-reddit-built-its-own-ai-prototyping)、
  [Reddit got 100% of its design team onto a tool it built, not Figma（Radar by ZURB）](https://radar.zurb.com/article/reddit-got-100-of-its-design-team-onto-a-tool-it-built-not-figma)（2026-10、二次情報）
- 紹介記事は、「Figma のファイルは抽象で、AI は書いてあるとおりに読み、足りないところを推測で埋める」と論じている。
  Figma の解約が進んでいるという書き方もあるが、例は個人のデザイナー 1 人

### Zalando: ZDS Capsule

- **何か**: デザインシステムのチームが Claude Code の上に作った AI のプロトタイプの環境
- **作った理由**: 発表のスライドは「Figma Make didn't make it」。
  プロンプトやレイヤーを整えても、ブランドから外れた結果が出た
- **仕組み**: `build-prototype` のスキルが、Figma MCP でデザインの文脈を取るエージェントと、Figma のファイルを JSON にするエージェントを同時に動かす。
  デザイントークン（別のリポジトリ）・Code Connect・小さな `design.md` のガイドライン・決まった手順のスクリプトで、結果をそろえる
- **使われ方**: 発表の時点で 20 人を超えるデザイナーが関わり、98 件の PR がマージされた。
  ワークショップを約 5 回。
  社内の正式なアプリにする予定

- 出典: [Into Design Systems](https://www.intodesignsystems.com/blog/zalando-design-system-ai-prototyping-tool)（2026-10-31、2026-10-22 の社内のミートアップでの発表の紹介。二次情報）
- 発表の言葉: 「AI で探るのは簡単になったが、一緒に進めるのが自動で簡単になるわけではない」

### 英国政府: GOV.UK Prototype Kit

- **何か**: GOV.UK のサービスのプロトタイプを作る道具。
  政府のデザインシステム（GOV.UK Frontend）の部品・画面の型を使う
- **誰が使う**: デザイナー・開発者・ユーザーリサーチャー・プロダクトオーナーなど誰でも。
  始めるのに要るのは HTML と CSS の基本
- **動く場所**: Mac・Windows・Linux
- **公開**: 共有するにはホスティングが要る。
  GitHub Pages のような静的なホスティングでは動かない。
  **公開にはパスワードが必須**（偶然見つけた人が本物のサービスと間違えないように）。
  一時的な追加のパスワードを作って、あとで取り消せる（13.15.0 以降）
- **位置づけ**: 「プロトタイプのための道具で、本番のコードのためではない」

- 出典: [GOV.UK Prototype Kit](https://prototype-kit.service.gov.uk/)、[Principles](https://prototype-kit.service.gov.uk/docs/principles)、[Publish your prototype online](https://prototype-kit.service.gov.uk/docs/publishing-on-heroku)、[Getting started](https://prototype-kit.service.gov.uk/docs/install/introduction)

### ほかの例（このフォルダーの別の文書）

- Atlassian: デザインシステムを AI の道具で使えるように直し、ルールを 1 つの `guidelines.md` にまとめた（[company-cases.md](company-cases.md#atlassian-デザインシステムを-ai-に合わせる)）
- メルカリ: AI 向けの仕様からデザインシステムで UI を自動生成するエージェント（PJ Aurora）を開発中と紹介（[company-cases.md](company-cases.md#メルカリ-ai-native-化と-asdd)）

---

## 2. 自分たちのデザインシステムを Figma へ

Figma の中に、自分たちのデザインシステムを持ち込む仕組みを並べる。

- **Make kit（Figma Make）**
  - 内容: デザインシステムの npm のパッケージとガイドラインを入れ、チームが Figma Make で自分たちの部品・スタイル・ルールを使えるようにする。
    パッケージは Vite で組み立てられること。
    公開の npm か、組織の Figma の非公開の npm（管理者がスコープを管理）に置く。
    `Guidelines.md` は Make が自動で作れるが、作ってから見直すのが勧め
  - プラン・席: Professional・Education（K-12 以外）・Organization・Government・Enterprise。
    非公開のパッケージは有料プラン
  - 出典: [Bring your design system package to a Make kit](https://help.figma.com/hc/en-us/articles/43602872461079-Bring-your-design-system-package-to-a-Make-kit)
- **Code Connect**
  - 内容: Figma の部品とコードの部品を対応づける。
    CLI で作ると、Dev Mode に**自分たちのテンプレートのコード**が出る（AI なしで）。
    UI で作ったものは Inspect にコードが出ず、AI のプレビューだけ
  - プラン・席: Professional・Education・Organization・Government・Enterprise。
    Full か Dev の席
  - 出典: [Code Connect](https://help.figma.com/hc/en-us/articles/23920389749655-Code-Connect)

- フォーラムには、Make kit で「部品が取り出せない」、CI から公開したい、などの報告や要望がある（[フォーラム](https://forum.figma.com/report-a-problem-6/make-kit-no-components-were-extracted-from-this-library-54140)）
