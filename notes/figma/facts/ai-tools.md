# 事実: AI 機能と AI クレジット

> - **結論**: AI はクレジットで払い、Make と agent の消費量は作業しだいで前もって分からない。
> - **読むとき**: Figma の AI の機能・クレジット・MCP の回数の上限を確かめるとき。
> - **判断ガイド**: [デザインと上流工程](../../../guides/design.md)

> **事実のまとめ**。
> Figma の AI の機能（Figma AI・agent・Make・code layers・Weave tools）と、その料金の仕組み（AI クレジット）、AI エージェントから使う MCP サーバーを並べる。
> 調べた日: 2026-12-11（MCP の回数の上限は 2026-12-17、ヘルプの記事は 2026-12-23 に確かめ直した）。
> AI の機能と消費量は月単位で変わる

## まとめ

- **AI は「AI クレジット」で払う**。
  席ごとに毎月もらえる分があり、足りなければ組織でまとめ買い（月額）か従量課金（上限つき）
  - Full: Professional 3,000・Organization 3,500・Enterprise 4,250（1 か月）
  - Dev・Collab・View: 500（プランによらない）
  - Starter: 500（1 日 150 まで）
  - 毎月リセット・繰り越しなし・人に譲れない
- **使う量は機能による**
  - 固定: レイヤーの名前を付ける（無料）、プロトタイプのつながりを付ける（1 回 20）、FigJam のテンプレートや図（2〜24）
  - 変動: Make・agent は作業の大きさしだい（フォントの変更で 30 以上、画面を操作できるようにする 75 以上、アプリをゼロから 100 以上、code layer をフレームから 250 以上）。
    **前もって正確には分からない**
- **Figma の agent**（2026-05 にβ、**2026-10-06 に一般提供**）: Figma Design・FigJam・Slides・Specs の中で、チャットで作業を頼む。
  スキル・外部のツールとの連携（MCP コネクタ）・Web 検索が使える。
  一般提供から AI クレジットを使う
- **Make と code layers**: Make は文章から動くプロトタイプを作る。
  code layers はキャンバスにコードの部品を置く（オープンβ）。
  どちらもクレジットを使う
- **MCP サーバー**: Claude Code などの AI エージェントからデザインを読む・書く。
  回数の上限は席とプランで決まる（View・Collab は月 20 回）。
  AI クレジットとは別に数える

---

## 1. AI クレジットの仕組み

### 席ごとのクレジット（1 か月）

| プラン | Full | Dev・Collab・View |
|---|---|---|
| Starter | 500（1 日 150 まで） | — |
| Professional | 3,000 | 500 |
| Organization | 3,500 | 500 |
| Enterprise | 4,250 | 500 |

- 出典: [How Figma AI credits work](https://help.figma.com/hc/en-us/articles/33459875669015-How-Figma-AI-credits-work)、[Plans & Pricing](https://www.figma.com/pricing/)
- 毎月リセットし、繰り越さない。
  席を持っている人のもので、人に分けられない
- 1 日 150 の上限は Starter と View の席にかかる
- Education は地域で量が変わる場合があるとされる（[Figma for Education](https://help.figma.com/hc/en-us/articles/360041061214-Figma-for-Education)）

### 足りないとき

使う順番: **① 席のクレジット → ② 組織でまとめ買いしたクレジット → ③ 従量課金**

- **まとめ買い（サブスクリプション）**: 管理者が月額で買う。
  プラン全体で共有し、席の分を使い切った人がここから使う。
  たくさん買うほど 1 クレジットが安い
- **従量課金（pay-as-you-go）**: 管理者が有効にすると、月の上限額まで使い続けられる。
  次の請求に載る。
  上限を今月の使用額より下げると、すぐ止まる

- 出典: [Purchase Figma AI credits](https://help.figma.com/hc/en-us/articles/35865276858647-Manage-AI-credits)、[Figma AI Credit Terms](https://www.figma.com/legal/ai-credit-terms/)
- 値段: 2026-03 の導入時の Figma のブログでは、5,000 クレジットが月額 $120（まとめ買い）か $150（従量課金）。
  **今の値段は管理画面で確かめる**（[Updates to AI Credits in Figma](https://www.figma.com/blog/updates-to-ai-credits-in-figma/)）
- 2026-08-25 に、同じ値段のまま、追加で買うクレジットの量が増えた（Professional 2 倍・Organization と Enterprise 1.6 倍）。
  上の 2026-03 の量は、この前のもの。
  今の料金ページにも、この倍率のお知らせが出ている（[AI credit updates FAQ](https://help.figma.com/hc/en-us/articles/42614902212887-AI-credit-updates-FAQ)）
- まとめ買いは、Professional では月ごとの契約、Organization と Enterprise では年の契約。
  後者は、更新の前の 30 日間だけ減らしたり止めたりできる（[Purchase Figma AI credits](https://help.figma.com/hc/en-us/articles/35865276858647-Manage-AI-credits)）
- 席の上限を実際にかけ始めたのは 2026-03-18 （[Updates to AI Credits in Figma](https://www.figma.com/blog/updates-to-ai-credits-in-figma/)）
- 利用者からは「Professional のクレジットは少なすぎる」という声がある（[フォーラム](https://forum.figma.com/share-your-feedback-26/figma-ai-credits-are-way-too-limited-for-professional-users-59354)）。
  Make の 1 回の指示で 136、直しで 200〜300 使ったという報告もある（[フォーラム](https://forum.figma.com/report-a-problem-6/urgent-unexpected-ai-credit-usage-issue-52324)。1 人の報告）

### 機能ごとの消費量の例

| 機能 | 消費量 | 種類 |
|---|---|---|
| レイヤーの名前を付ける（Rename layers） | 無料 | 固定 |
| FigJam の付箋の分類・要約 | 無料 | 固定 |
| プロトタイプのつながりを付ける（Add interactions） | 1 回 20 | 固定 |
| FigJam のテンプレート・図を作る | 1 回 2〜24 | 固定 |
| Weave tools | 1 回 13〜110（例: 多くは 19、商品のバリエーションの生成は 110） | 固定 |
| Make: フォントを変える | 約 30 以上 | 変動 |
| Make: デザインを操作できるようにする | 約 75 以上 | 変動 |
| Make: アプリをゼロから作る | 約 100 以上 | 変動 |
| agent: キャンバスを要約する | 約 100 以上 | 変動 |
| agent: スマホの購入の流れを 5 画面作る | 約 300 以上 | 変動 |
| code layers: フレームから作る | 約 250 以上 | 変動 |
| code layers: 今あるものから別案を作る | 約 315 以上 | 変動 |
| code layers: 直したデザインを反映する | 約 175 以上 | 変動 |

- 出典: [How Figma AI credits work](https://help.figma.com/hc/en-us/articles/33459875669015-How-Figma-AI-credits-work)、[AI credit updates FAQ](https://help.figma.com/hc/en-us/articles/42614902212887-AI-credit-updates-FAQ)、[Get started with Figma AI](https://help.figma.com/hc/en-us/articles/23870272542231-Get-started-with-Figma-AI)
- 量は 2026-11-25 の時点のもの。
  Add interactions の 1 回 20 は、今の消費量の表には載っていない（2026-12-23 に確かめた）
- Make と agent は「モデルが何をするかを決めるので、前もって正確な量は予測できない」。
  終わったあと、AI クレジットのアイコンにカーソルを乗せると使った量が分かる（[AI credit updates FAQ](https://help.figma.com/hc/en-us/articles/42614902212887-AI-credit-updates-FAQ)）
- Weave tools と agent は、Make などほかの一般提供の AI と**同じ予算**から使う。
  使い切ると agent も使えなくなる

---

## 2. Figma AI の主な機能

全体の一覧は [About Figma AI](https://help.figma.com/hc/en-us/sections/24369548041111-Figma-AI) にある。
プロトタイプに関係しそうなものを並べる。

- **Add interactions**
  - 製品: Figma Design
  - 内容: 画面どうしをつないで、操作できるプロトタイプにする
  - 出典: [Get started with Figma AI](https://help.figma.com/hc/en-us/articles/23870272542231-Get-started-with-Figma-AI)
- **Rename layers**
  - 製品: Figma Design
  - 内容: レイヤーに内容の分かる名前を付ける
  - 出典: 同上
- **AI search（似たデザインを探す）**
  - 製品: Figma Design
  - 内容: 文章・画像・選んだ部分から、コンポーネントやデザインを探す
  - 出典: [Find assets and designs using AI](https://help.figma.com/hc/en-us/articles/24037716110615-Find-assets-and-designs-using-AI)
- **画像の生成と編集**
  - 製品: Figma Design など
  - 内容: プロンプトで画像を作る・直す（Edit with prompt）。
    背景を消す・広げる・物を切り出す・消す
  - 出典: [Generate and edit images with Figma AI](https://help.figma.com/hc/en-us/articles/24004542669463-Generate-and-edit-images-with-Figma-AI)
- **テキストの生成・書き換え**
  - 製品: Figma Design など
  - 内容: 文章を作る・直す・訳す
  - 出典: [Get started with Figma AI](https://help.figma.com/hc/en-us/articles/23870272542231-Get-started-with-Figma-AI)
- **FigJam AI**
  - 製品: FigJam
  - 内容: プロンプトからテンプレート・図を作る。
    付箋を分類・要約する
  - 出典: [Use AI tools in FigJam](https://help.figma.com/hc/en-us/articles/16822138920343-Use-AI-tools-in-FigJam)

- **FigJam では、2026-11-19 から agent が AI を使う主な入口になった**（ヘルプの記載）
- **First Draft（文章から画面の下書きを作る）は、2026-05-20 から agent が新しい入口になった**。
  ヘルプには First Draft の手順もまだ残っている（[Use First Draft with Figma AI](https://help.figma.com/hc/en-us/articles/23955143044247-Use-First-Draft-with-Figma-AI)）

---

## 3. Figma の agent

- **何か**: Figma の中のチャットで作業を頼む AI。
  Figma Design・FigJam・Figma Slides・Figma Specs で使える
- **できること**: 画面を作る・直す、キャンバスを要約する、仕様の下書き、コメントへの返信、プラグインを作る（generative plugins）、WebGPU のシェーダーを作る、アニメーションを作る（Motion）
- **文脈の渡し方**: ファイルの添付・再利用できる**スキル**・**MCP コネクタ**（GitHub・Atlassian・Slack など。二次情報では Notion・Granola・Hex・Microsoft Excel も）・Web 検索
- **席**: Full はすべての Design ファイルで使える。
  View・Dev・Collab は下書きの中だけ
- **Web 検索**: Professional・Education（K-12 を除く）・Organization・Enterprise で、ファイルの編集権がある人
- **会話の公開**: チームから見える（既定）。
  非公開にもできる。
  2026-06-23 より前の会話は非公開のまま（出典にした管理者向けの記事が消え、2026-12-23 には確かめられなかった）
- **状態**: 2026-05-20 にβで出し始め、Config 2026 で拡張。
  **2026-10-06 に Figma Design の agent を一般提供**。
  βの間は無料だった
- **クレジット**: 一般提供から使う。
  量は作業の複雑さで変わる

- 出典: [Work with the Figma agent in design files](https://help.figma.com/hc/en-us/articles/37998629035799-Work-with-the-Figma-agent-in-design-files)、[The Figma Design Agent is Here](https://www.figma.com/blog/the-figma-agent-is-here/)、
  [Figma's Design Agent, Now With Custom Tools and Greater Context](https://www.figma.com/blog/agent-custom-tools-context-skills/)、
  [AI credit updates FAQ](https://help.figma.com/hc/en-us/articles/42614902212887-AI-credit-updates-FAQ)、
  [Work with the Figma agent in slide decks](https://help.figma.com/hc/en-us/articles/42091139542679-Work-with-the-Figma-agent-in-slide-decks)
- コネクタの例の一部は二次情報: [Analytics India Magazine](https://analyticsindiamag.com/ai-news/figma-unveils-ai-agents-and-code-native-design-tools-at-config-2026)
- 使えるプランは製品で違う（[Get started with Figma AI](https://help.figma.com/hc/en-us/articles/23870272542231-Get-started-with-Figma-AI)）
  - Figma Design: Starter・Professional・Education（K-12 と高校を除く）・Organization・Enterprise
  - FigJam・Slides: 上から Starter を除いたもの

---

## 4. Make と code layers ほか

Make・code layers・Weave tools などを並べる。

- **Figma Make**: プロンプトから、コードで動くプロトタイプ・Web アプリを作る。
  詳しくは [製品](products.md#figma-make)
- **code layers**: キャンバスの上にコードの部品を置く。
  Make の仕組みで動く。
  全プランでオープンβ、2026-11-04 まで有料プランは無料、今はクレジットを使う。
  詳しくは [製品](products.md#code-layers)
- **Weave tools**: Figma Weave（もとは Weavy）の画像の道具を Figma Design の中で使う。
  背景の差し替え・ロゴの追加など。
  有料プランと Education（K-12 を除く）で使える。
  2026-10-06 に一般提供（[Use Weave tools in Figma](https://help.figma.com/hc/en-us/articles/40779260614935-Use-Weave-tools-in-Figma)、[Workflow lab: Figma Motion, Figma Weave, and shaders](https://help.figma.com/hc/en-us/articles/42847574436119-Workflow-lab-New-tools-more-expression-with-Figma-Motion-Figma-Weave-and-shaders)、[AI credit updates FAQ](https://help.figma.com/hc/en-us/articles/42614902212887-AI-credit-updates-FAQ)）
- **generative plugins**: やりたいことを文章で書くと、agent がファイルの中で使える**プラグインを作る**。
  コードは要らない（二次情報: [Analytics India Magazine](https://analyticsindiamag.com/ai-news/figma-unveils-ai-agents-and-code-native-design-tools-at-config-2026)）。
  作ったプラグインを使うときにクレジットを使うかは、フォーラムで質問が出ている（[フォーラム](https://forum.figma.com/ask-the-community-7/will-using-the-plugin-i-created-with-figma-agent-also-use-up-figma-ai-credits-58957)）

---

## 5. MCP サーバー

AI エージェント（Claude Code・Cursor・VS Code など）から Figma を使う公式の仕組み。
ツールの一覧と Claude Code への追加の手順は [testing/facts/scenario-sources.md](../../testing/facts/scenario-sources.md#figma-mcp-サーバー) にまとめてある。

### 回数の上限

| プラン | View・Collab | Dev | Full |
|---|---|---|---|
| Starter | 月 20 回 | — | — |
| Professional | 月 20 回 | 1 日 200 回 | 1 日 5,000 回 |
| Organization | 月 20 回 | 1 日 200 回 | 1 日 7,500 回 |
| Enterprise | 月 20 回 | 1 日 600 回 | 1 日 10,000 回 |

- 出典: [Rate limits & access](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/)、[Figma MCP server FAQs](https://help.figma.com/hc/en-us/articles/39252411778583-Figma-MCP-server-FAQs)
- Education は Professional と、Government は Enterprise と同じ上限
- 上限は、Figma からデータを読むツールにかかる。
  ファイルに書くツールなどは数えない: `add_code_connect_map`・`create_new_file`・`generate_figma_design`・`send_feedback`・`whoami` など
- AI クレジットを使う操作（画像の生成・Make への指示など）は、MCP の回数には数えない。
  Weave のツールは、Figma ではなく Weave のクレジットを使う
- `use_figma` で、エージェントが Figma のファイルに直接書き込める。
  1 回の出力は 20 KB まで。
  βの間は無料で、いずれ使った量に応じた有料の機能になる。
  下書きの外のファイルに書くには Full の席が要る
- 1 分あたりの上限は、公式の FAQ に書かれていない（12-11 版では 1 分 10〜20 回と書いていた）。
  開発者向けの Rate limits & access も、2026-12-23 には上の表と同じ
- フォーラムと GitHub の [README](https://github.com/figma/mcp-server-guide) には「View は月 6 回」という数字が残っている。
  公式ページは 20 回
- 席を上げてから新しい上限になるまで、最大 1 時間かかることがある（コミュニティ: [フォーラム](https://forum.figma.com/report-a-problem-6/you-upgraded-from-view-full-seat-and-the-mcp-rate-limit-hasn-t-reset-54372)）

### 関連

- **権限と区切り方**: AI に書き込みを任せるときの範囲は、[Figma で AI に任せる範囲](../../ai-agent-permissions/design/figma-sandbox.md)にまとめた
- **Figma skills for MCP**: MCP を使うエージェント向けのスキル（[Figma skills for MCP](https://help.figma.com/hc/en-us/articles/39166810751895-Figma-skills-for-MCP)）
- **Code Connect と MCP**: コードのコンポーネントと対応づけると、MCP が出すコードで実際のコンポーネントを使う（[Code Connect and MCP](https://help.figma.com/hc/en-us/articles/42495296821911-Code-Connect-and-MCP)）
- **Specs**: MCP でコーディングエージェントが仕様とつながったデザインを読める（[製品](products.md#figma-specs)）
