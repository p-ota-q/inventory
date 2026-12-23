# 事実: プロトタイプの道具・文脈の渡し方・共有と管理の仕組み

> - **結論**: 道具は、デザインの中で動かす・会話から作る・既存のコードの中で作る、の 3 種類。
> - **読むとき**: プロトタイプの道具と、デザインやコードを AI に渡す方法を比べるとき。
> - **判断ガイド**: [デザインと上流工程](../../../guides/design.md)

> **事実のまとめ**。
> デザインを動くプロトタイプにする道具、既存のコードやデザインシステムを AI に渡す仕組み、プロトタイプを見せる・守る仕組み、会社が AI を管理する仕組みを並べる。
> Figma の料金や機能の細かいところは [figma/](../../figma/) にある。
> 調べた日: 2026-12-11（Figma・Storybook・Vercel・Claude の公式の情報は 2026-12-23 に確かめ直した）。
> β・プレビューの機能が多い

## まとめ

- **道具は 3 種類**
  - デザインの道具の中で動かす: Figma Design のプロトタイプ（AI でつなぐ）・Figma Make・code layers
  - 会話からデザインとプロトタイプを作る: Claude Design・Google Stitch・v0・Lovable・Bolt・Replit
  - 既存のコードの中で作る: Claude Code・Cursor などのコーディングエージェント、Builder.io（既存のリポジトリに PR で返す）
- **文脈の渡し方**
  - Figma MCP（デザインを読む）と Code Connect（Figma の部品とコードの部品の対応）
  - Code to Canvas（動いている画面を Figma の編集できるレイヤーにする。Claude Code・Codex・Cursor・VS Code などから）
  - Storybook MCP（部品の説明・ストーリーをエージェントに渡す。Storybook 11 ではスキルが勧められている）
  - デザインシステムのガイドライン（Atlassian は 1 つの `guidelines.md` にまとめた）
- **共有の守り方**
  - Figma のプロトタイプはパスワード（有料プラン）や招待で守れる。
    **Figma Make の公開版は、既定では誰でも開ける**。
    パスワードを付けられ、Organization と Enterprise は組織の中だけにもできる
  - Vercel は認証（全プラン）・パスワード（Enterprise は込み、Pro は追加料金）・共有リンクでプレビューを守れる
- **会社の管理**
  - Figma は組織の管理者が AI の機能をまとめて止められる。
    MCP のクライアント（Claude Code など）を許可制にできる
  - Claude Code は Amazon Bedrock・Google Cloud・Microsoft Foundry 経由で動かせる（自社のクラウドの契約の中で使う）
  - IPA が 2026-07 に、生成 AI と AI エージェントを安全に使うための手引書を出した

---

## 1. プロトタイプを作る道具

- **Figma Design ＋ AI（Add interactions・agent）**
  - 入力: Figma の画面
  - 出力: Figma のプロトタイプ（クリックで移動）
  - 既存のデザインシステム・コード: Figma のライブラリをそのまま使う
  - 出典: [figma/facts/prototyping.md](../../figma/facts/prototyping.md)
- **Figma Make**
  - 入力: プロンプト・Figma のデザインの添付
  - 出力: コードで動くプロトタイプ・Web アプリ
  - 既存のデザインシステム・コード: Figma のデザインを添付。
    手元のデザインに見た目を寄せきれないという声もある
  - 出典: [figma/facts/products.md](../../figma/facts/products.md#figma-make)
- **code layers（Figma）**
  - 入力: Web ページ・デザインのフレーム・GitHub のリポジトリ・手元のフォルダー・プロンプト・MCP
  - 出力: キャンバスの上のコード。
    複製して別案を作り、Extract designs でふつうのレイヤーに戻せる
  - 既存のデザインシステム・コード: **GitHub のリポジトリから始められる**
  - 出典: [figma/facts/products.md](../../figma/facts/products.md#code-layers)
- **Claude Design**
  - 状態: 2026-10-08 に一般提供。
    無料プランを含む全プランで使える。
    単独のサイト（claude.ai/design）は 2026-12-14 に閉じ、Claude の中で使う
  - 入力: 会話
  - 出力: デザイン・操作できるプロトタイプ・スライド
  - 既存のデザインシステム・コード: 最初に**コードとデザインのファイルを読んでデザインシステムを作る**。
    Claude Code に渡す束を作れる
  - 出典: [一般提供の告知](https://claude.com/changelog/docs-slides-design-out-of-beta)、[Claude への統合の告知](https://claude.com/changelog/claude-design-built-into-claude)、[The New Stack](https://thenewstack.io/anthropic-claude-design-launch/)、[Claude Design のチュートリアル](https://claude.com/resources/tutorials/using-claude-design-for-prototypes-and-ux)
- **Google Stitch**
  - 入力: 文章・画像・声
  - 出力: UI のデザイン・クリックできるプロトタイプ。
    2026-03 に無限のキャンバス・デザインのエージェント・5 画面同時の生成
  - 既存のデザインシステム・コード: Figma・AI Studio・Antigravity へ書き出せる（二次情報）
  - 出典: [Google Stitch（UXPin）](https://www.uxpin.com/studio/blog/google-stitch-ai-design-tool-updates-ui-ux/)、[thesys](https://www.thesys.dev/blogs/google-stitch)
- **v0（Vercel）**
  - 入力: 文章
  - 出力: Web アプリ（クライアントとサーバー）。
    本物のクラウドに載せる
  - 出典: [A guide to AI prototyping for product managers](https://www.lennysnewsletter.com/p/a-guide-to-ai-prototyping-for-product-managers)
- **Bolt**
  - 入力: 文章
  - 出力: Web アプリ。
    サーバーのコードもブラウザの中で動く
  - 出典: 同上
- **Lovable**
  - 入力: 文章
  - 出力: Web サイト・アプリ（React など）
  - 出典: 同上
- **Replit**
  - 入力: 文章
  - 出力: 社内の道具・データを扱うアプリ向き
  - 出典: 同上
- **Builder.io（Fusion・Builder Code）**
  - 入力: 既存のリポジトリ・Figma
  - 出力: 既存のコードの上の画面。
    **変更はリポジトリへの PR で返す**
  - 既存のデザインシステム・コード: デザインシステムのリポジトリを文脈に足せる（Enterprise は部品の索引を自動化）
  - 出典: [Introducing Fusion](https://www.builder.io/blog/introducing-fusion)、[Key concepts](https://builder.io/c/docs/key-concepts-fusion)（ベンダー）
- **Claude Code・Cursor など**
  - 入力: 依頼・リポジトリ・MCP
  - 出力: 既存のアプリの中のコード
  - 既存のデザインシステム・コード: **本物の部品とデータの形をそのまま使える**
  - 出典: [How Anthropic teams use Claude Code](https://claude.com/resources/articles/how-anthropic-teams-use-claude-code)

- Lenny's Newsletter のガイド（2025-01）は、見た目が既定で良いのは v0、速さと柔軟さは Bolt、社内の道具は Replit、本番に近いものは Lovable と勧めている
- Uber は Lovable・Figma Make・Claude Code・Cursor を使っている（[company-cases.md](company-cases.md#uber-プロトタイプと-prd-は組にする)）

---

## 2. 文脈（既存のデザイン・コード・知識）を渡す仕組み

### Figma から

- **Figma MCP サーバー（読む）**
  - 内容: 選んだ部分の設計情報と参考のコード・構造・スクリーンショット・変数を、エージェントが読む。
    ツールの一覧は [testing/facts/scenario-sources.md](../../testing/facts/scenario-sources.md#figma-mcp-サーバー)
  - 出典: [Get started with the Figma MCP server](https://help.figma.com/hc/en-us/articles/32132100833559-Get-started-with-the-Figma-MCP-server)
- **Code Connect**
  - 内容: Figma の部品とコードの部品を対応づける。
    MCP が出すコードで**本物の部品を使わせる**
  - 出典: [Code Connect and MCP](https://help.figma.com/hc/en-us/articles/42495296821911-Code-Connect-and-MCP)
- **Code to Canvas（`generate_figma_design`）**
  - 内容: ブラウザで動いている画面を、Figma の**編集できるレイヤー**にする。
    文字は文字、ボタンは部品、オートレイアウトつき。
    2026-02-17 に Figma と Anthropic が発表。
    リモートの MCP サーバーだけで使え、Claude Code のほか Codex・Cursor・VS Code・Warp などが対応。
    取り込んだものは平らなレイヤーで、ライブラリの部品とはつながらない（色などの変数は、ファイルにライブラリがあれば自動で結び付く）
  - 出典: [Code to canvas（Figma 開発者向け）](https://developers.figma.com/docs/figma-mcp-server/code-to-canvas/)、[Agents, meet the Figma canvas](https://www.figma.com/blog/the-figma-canvas-is-now-open-to-agents/)
- **Figma のスキル**
  - 内容: `/figma-generate-design`（既存の部品と変数で新しいデザインを作る）など。
    Claude Code・Cursor などで使える
  - 出典: [Figma skills for MCP](https://help.figma.com/hc/en-us/articles/39166810751895-Figma-skills-for-MCP)
- `use_figma`
  - 内容: エージェントが Figma のファイルに直接書き込む
  - 出典: [Figma MCP server FAQs](https://help.figma.com/hc/en-us/articles/39252411778583-Figma-MCP-server-FAQs)
- **Figma Specs**
  - 内容: 仕様の文書をキャンバスの横に置き、MCP でコーディングエージェントが仕様とつながったデザインを読む
  - 出典: [figma/facts/products.md](../../figma/facts/products.md#figma-specs)

- Code to Canvas は、フォーラムで「Claude Code のセッションで使えなくなった」という報告がある（[フォーラム](https://forum.figma.com/report-a-problem-6/generate-figma-design-not-available-in-claude-code-connector-51173/index3.html)）。
  公式の説明では、デスクトップ版の MCP サーバーの設定が残っていることが、いちばん多い原因（[Code to canvas](https://developers.figma.com/docs/figma-mcp-server/code-to-canvas/)）

### コード・デザインシステムから

- **Storybook MCP**
  - 内容: 部品の説明・ストーリー・API をエージェントに渡し、新しい部品を作らせずに**既存の部品を使わせる**。
    ストーリーの生成とテストの実行もできる。
    10.3 で React 向けに始まり、今は Vue 3・Angular・Svelte・Web Components・SolidJS でも使える。
    Storybook 11 では、同じことができる**スキル**（CLI で動く）が勧められていて、MCP サーバーは代わりの方法。
    Chromatic で MCP サーバーを公開できる
  - 出典: [Connect your agent](https://storybook.js.org/docs/ai/connect)、[Storybook MCP overview](https://storybook.js.org/docs/ai/mcp/overview)、[Storybook MCP for React](https://storybook.js.org/blog/storybook-mcp-for-react/)
- **ガイドラインのファイル**
  - 内容: Atlassian は、複数のファイルに分けた指示を AI の道具が読めなかったので `guidelines.md` 1 つにした。
    ロゴやナビゲーションは JSON の設定に
  - 出典: [Turning handoffs into handshakes（Atlassian）](https://www.atlassian.com/blog/design/turning-handoffs-into-handshakes-integrating-design-systems-for-ai-prototyping-at-scale)
- **Claude Design のデザインシステム**
  - 内容: コードとデザインのファイルから作る。
    複数持てて、あとから直せる
  - 出典: [The New Stack](https://thenewstack.io/anthropic-claude-design-launch/)
- **Builder.io の文脈**
  - 内容: デザインシステムのリポジトリを文脈に足す。
    部品のパターン・コードの決まりを教える
  - 出典: [Key concepts Builder Code](https://www.builder.io/c/docs/key-concepts-builder-code)

### 要件・議論から

- DeNA は、Notion の要件と Slack の議論を MCP で AI に取り込み、PRD を磨く（[company-cases.md](company-cases.md#dena-職種をまたいで-claude-code-を使う)）
- メルカリの ASDD は、PRD・Figma の UI・既存のコードを材料に、AI 向けの仕様を作る（[company-cases.md](company-cases.md#メルカリ-ai-native-化と-asdd)）
- 公式の MCP サーバーは Atlassian（Jira・Confluence）・GitHub・GitLab などにもある（[cross-tool-knowledge/facts/search-and-ai.md](../../cross-tool-knowledge/facts/search-and-ai.md)）

### 動いているアプリから

- Playwright MCP・Chrome DevTools MCP で、エージェントが既存のアプリを操作して画面と状態を確かめられる（[testing/facts/e2e-tools-and-architectures.md](../../testing/facts/e2e-tools-and-architectures.md)）
- Code to Canvas で、既存の画面を Figma に取り込める（上記）

---

## 3. 見せる・守る仕組み

- **Figma のプロトタイプの共有**
  - 内容: リンク・招待。
    View の席は無料。
    パスワード・プロトタイプだけのリンクは有料プラン
  - 出典: [figma/facts/prototyping.md](../../figma/facts/prototyping.md#3-共有)
- **Figma のスマホのミラー**
  - 内容: パソコンで選んだ画面をスマホに映す。
    同じアカウントでログイン
  - 出典: [View prototypes on a mobile device](https://help.figma.com/hc/en-us/articles/360040321093-View-prototypes-on-a-mobile-device)
- **Figma のオフラインの再生**
  - 内容: デスクトップでオフラインのまま見せる
  - 出典: [Present prototypes offline](https://help.figma.com/hc/en-us/articles/26463081577367-Present-prototypes-offline)
- **Figma Make の公開**
  - 内容: 専用の URL で**誰でも開ける**のが基本。
    パスワードを付けられる。
    Organization と Enterprise は、公開先を組織の中だけにもできる（ゲストと組織の外の人は開けない）。
    Full の席なら非公開で共有もできる
  - 出典: [Publish, update, or unpublish a Figma Make file](https://help.figma.com/hc/en-us/articles/31304586129559-Publish-update-or-unpublish-a-Figma-Make-file)、[Figma Make Is Now Available to All Users](https://www.figma.com/blog/figma-make-general-availability/)
- **Vercel の Deployment Protection**
  - 内容: Vercel Authentication（全プラン・既定）・共有リンク（チームの外の人に見せる）・パスワード（Enterprise は込み。Pro は保護するプロジェクトごとに月 $20。Hobby は使えない）。
    認証とパスワードは同時に使える。
    SAML SSO は Enterprise
  - 出典: [Deployment Protection](https://vercel.com/docs/deployment-protection)、[Methods to protect deployments](https://vercel.com/docs/deployment-protection/methods-to-protect-deployments)
- **Storybook の公開**
  - 内容: Chromatic で Storybook と MCP サーバーを公開できる
  - 出典: [Storybook MCP overview](https://storybook.js.org/docs/ai/mcp/overview)

- Vercel のパスワードの「月 $150」は、前からの追加機能（Advanced Deployment Protection）を使っている Pro のチームだけの料金（[Password Protection](https://vercel.com/docs/deployment-protection/methods-to-protect-deployments/password-protection)）

---

## 4. 会社が AI と共有を管理する仕組み

### Figma の管理者の設定

- **AI の機能をまとめて止める**
  - 内容: 組織の管理者が管理設定の AI の項目で切り替える。
    止めると code layers なども止まる
  - 出典: [Manage AI settings and content training](https://help.figma.com/hc/en-us/articles/17725942479127-Manage-AI-settings-and-content-training-for-your-team-or-organization)
- **agent・Make の MCP コネクタ**
  - 内容: 用意されたコネクタと独自のコネクタを切り替える。
    独自のコネクタを作れるのは、既定では管理者だけ（メンバーにも許可できる）
  - 出典: [Manage MCP connectors for the Figma agent and Figma Make](https://help.figma.com/hc/en-us/articles/36343926263703-Manage-MCP-connectors-for-the-Figma-agent-and-Figma-Make)
- **OAuth のアプリと MCP のクライアント**
  - 内容: Cursor・Claude Code などを「すべて許可（既定）」か「管理者が承認したものだけ」にする
  - 出典: [Manage OAuth apps and MCP clients for your organization](https://help.figma.com/hc/en-us/articles/44716871463319-Manage-OAuth-apps-and-MCP-clients-for-your-organization)
- **MCP の認可を会社で管理**
  - 内容: Okta などで Figma MCP へのアクセスをまとめて管理。
    SAML SSO が前提。
    Claude から自動でつなぐ方法（β）は、Okta などが対応していなくても使える
  - 出典: [Set up enterprise-managed authorization for Figma MCP](https://help.figma.com/hc/en-us/articles/41992841175959-Set-up-enterprise-managed-authorization-for-Figma-MCP)
- **AI の通信を Figma の AWS の中に限る**
  - 内容: Enterprise の Governance+ の追加機能
  - 出典: [Manage AI hosting controls](https://help.figma.com/hc/en-us/articles/45181724424215-Manage-AI-hosting-controls)
- **Government**
  - 内容: Figma Make は MCP コネクタで外の道具につなげない
  - 出典: [Figma for Government](https://help.figma.com/hc/en-us/articles/22932461365015-Figma-for-Government)

- MCP サーバーだけを止めるスイッチ（AI の機能は残す）があるかは、確かめられなかった

### Claude Code を自社のクラウドの契約で使う

- 環境変数で切り替える: `CLAUDE_CODE_USE_BEDROCK=1`（Amazon Bedrock）、
  `CLAUDE_CODE_USE_VERTEX=1`（Google Cloud）、
  `CLAUDE_CODE_USE_FOUNDRY=1`（Microsoft Foundry）
- これらの経路では Anthropic の管理画面の制御は効かないので、管理者は managed settings（配る設定ファイル）を使う
- 管理者は、モデルの版ごとに使うクラウドの資源（推論プロファイルなど）を決められる
- 出典: [Claude Code on Amazon Bedrock](https://code.claude.com/docs/en/amazon-bedrock)、[Set up Claude Code for your organization](https://code.claude.com/docs/en/admin-setup)、[Model configuration](https://code.claude.com/docs/en/model-config)

### 社内の AI のルール

- IPA は 2026-07 に「生成 AI および AI エージェントを安全に活用するための手引書」を出した（[IPA](https://www.ipa.go.jp/jinzai/ics/core_human_resource/final_project/2026/rcu1hd0000018kkn-att/rcu1hd0000019kwj.pdf)）
- 社内のガイドラインの例: 使える道具を「全社標準（会社契約・学習に使わせない設定）」「個別に承認」「禁止」に分ける。
  入力するデータを機密の度合いで分ける。
  情シスはアクセス制御、法務は個人情報と秘密保持を見る（[AI 利用ガイドラインのテンプレート（マネーフォワード Admina）](https://admina.moneyforward.com/jp/blog/ai-usage-guideline-template)、[Zenn: 社内 AI ガイドラインで決めておきたいこと](https://zenn.dev/linkedge/articles/1ebe85f104726c)）
- ある調査では、回答者の 34.8% が組織の管理の外の AI を使った経験がある。
  禁止だけでは効きにくいという指摘（[@IT](https://atmarkit.itmedia.co.jp/ait/articles/2602/22/news004.html)）
- 「プロトタイプの URL を社外に共有することを禁止する」という明文の規定の公開例は、見つからなかった
