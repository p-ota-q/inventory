# 事実: Figma の製品

> - **結論**: プロトタイプに関係が深いのは、Figma Design・Make・code layers の 3 つ。
>   Figma Sites は 2027-02-01 に終わり、Make に移る。
> - **読むとき**: Figma の製品が多くて、どれが何をするものか知りたいとき。
> - **判断ガイド**: [デザインと上流工程](../../../guides/design.md)

Design・FigJam・Make など

> **事実のまとめ**。
> Figma の中にある製品と、それぞれで何ができるかを並べる。
> AI の機能は [AI 機能とクレジット](ai-tools.md)、プロトタイプの細かい機能は [プロトタイプの機能](prototyping.md) に分ける。
> 調べた日: 2026-12-11（ヘルプの記事は 2026-12-23 に全文で確かめ直した）。
> β（ベータ）の製品が多く、名前や中身がよく変わる

## まとめ

- **Figma は 1 つのアカウントと席で、10 個ほどの製品を使い分ける形になっている**。
  Full の席ならすべて使える
- **プロトタイプに関係が深いのは 3 つ**
  - **Figma Design**: 画面を描き、フレームどうしをつないでクリックできるプロトタイプにする（従来の方法）
  - **Figma Make**: 文章（プロンプト）から、**コードで動くプロトタイプや Web アプリ**を作る。
    2025-07-24 に一般提供
  - **code layers**: キャンバスの上にコードで動く部品を置く。
    2026-10 に全プランでオープンβ
- **Figma Sites（β）は 2027-02-01 に終わる**。
  新しいサイトはもう作れず、今あるサイトは Make に移す
- **話し合いと計画**には FigJam（ホワイトボード）と Figma Specs（Markdown の文書、オープンβ）
- **見せる**には Figma Slides（スライド）。
  Make のプロトタイプをスライドに埋め込める
- **作り込み**には Figma Draw（イラスト）・Figma Motion（時間軸のアニメーション、オープンβ）・Figma Weave（AI で画像・動画を作る、2025-10 に買収）
- **開発への受け渡し**は Dev Mode と Code Connect、AI エージェントには MCP サーバー

```mermaid
flowchart LR
  subgraph think["考える・決める"]
    FJ["FigJam<br/>ホワイトボード"]
    SP["Figma Specs<br/>Markdown の文書"]
  end
  subgraph make["作る"]
    D["Figma Design<br/>画面とプロトタイプ"]
    MK["Figma Make<br/>コードで動くプロトタイプ"]
    CL["code layers<br/>キャンバスの上のコード"]
    DR["Draw・Motion・Weave<br/>絵・動き・画像"]
  end
  subgraph show["見せる・公開する"]
    SL["Figma Slides"]
    BZ["Figma Buzz<br/>販促の素材"]
  end
  subgraph hand["開発に渡す"]
    DM["Dev Mode<br/>Code Connect"]
    MCP["MCP サーバー"]
  end
  think --> make --> show
  make --> hand
```

---

## 1. 製品の一覧

- **Figma Design**
  - 何をするか: 画面・コンポーネント・デザインシステムを作る。
    プロトタイプもここで作る
  - 状態（2026-12）: 一般提供
  - 使える席: Full（Dev・Collab は見る・コメント）
  - 出典: [What is Figma?](https://help.figma.com/hc/en-us/articles/14563969806359-What-is-Figma)、[Plans & Pricing](https://www.figma.com/pricing/)
- **FigJam**
  - 何をするか: ホワイトボード。
    付箋・図・テンプレート・投票・タイマー
  - 状態（2026-12）: 一般提供
  - 使える席: Full・Dev・Collab
  - 出典: [FigJam](https://www.figma.com/figjam/)、[Run voting sessions in FigJam](https://help.figma.com/hc/en-us/articles/9359912208663-Run-voting-sessions-in-FigJam)
- **Dev Mode**
  - 何をするか: 開発者向けの表示。
    寸法・変数・コード・注釈を見る
  - 状態（2026-12）: 一般提供（有料プランだけ）
  - 使える席: Full・Dev
  - 出典: [Guide to Dev Mode](https://help.figma.com/hc/en-us/articles/15023124644247-Guide-to-Dev-Mode)
- **Figma Slides**
  - 何をするか: スライド。
    複数人で同時に編集する。
    プロトタイプを埋め込める
  - 状態（2026-12）: 一般提供
  - 使える席: Full・Dev・Collab
  - 出典: [Explore Figma Slides](https://help.figma.com/hc/en-us/articles/24170630629911-Explore-Figma-Slides)、[Add interactive prototypes to slides](https://help.figma.com/hc/en-us/articles/24290046072727-Add-interactive-prototypes-to-slides)
- **Figma Make**
  - 何をするか: プロンプトから、コードで動くプロトタイプ・Web アプリを作る。
    既存のデザインを添付できる
  - 状態（2026-12）: 一般提供（2025-07-24）
  - 使える席: Full（ほかの席は下書きの中で試せる）
  - 出典: [Figma Make Is Now Available to All Users](https://www.figma.com/blog/figma-make-general-availability/)、[Explore Figma Make](https://help.figma.com/hc/en-us/articles/31304412302231-Explore-Figma-Make)
- **Figma Sites**
  - 何をするか: デザインから Web サイトを作り、公開する
  - 状態（2026-12）: **2027-02-01 に終了**。
    新しいサイトは作れない（Config 2025 でβとして発表）
  - 使える席: Full
  - 出典: [Figma Sites beta coming to a close](https://help.figma.com/hc/en-us/articles/45691199003799-Figma-Sites-beta-coming-to-a-close)、[Publish, update, or unpublish a site](https://help.figma.com/hc/en-us/articles/31242845959703-Publish-update-or-unpublish-a-site)
- **Figma Draw**
  - 何をするか: Figma Design の中のイラストの道具（ツールバーの Draw から開く）
  - 状態（2026-12）: 一般提供
  - 使える席: Full
  - 出典: [Explore Figma Draw](https://help.figma.com/hc/en-us/articles/31440394517143-Explore-Figma-Draw)
- **Figma Buzz**
  - 何をするか: SNS の投稿や広告など、ブランドに沿った静止画を作る。
    テンプレートとスプレッドシートからの一括作成
  - 状態（2026-12）: オープンβ
  - 使える席: βの間はすべての席
  - 出典: [Guide to Figma Buzz](https://help.figma.com/hc/en-us/articles/31271566667543-Guide-to-Figma-Buzz)
- **Figma Motion**
  - 何をするか: 時間軸（タイムライン）とキーフレームのアニメーション
  - 状態（2026-12）: オープンβ（Config 2026）
  - 使える席: 全プラン。
    一部は有料プランの Full
  - 出典: [Introducing Figma Motion](https://www.figma.com/blog/introducing-figma-motion/)、[Use the Figma Motion timeline](https://help.figma.com/hc/en-us/articles/41405906446999-Use-the-Figma-Motion-timeline)
- **Figma Specs**
  - 何をするか: Markdown の文書をキャンバスの横に置く。
    フレームや FigJam を埋め込める
  - 状態（2026-12）: オープンβ
  - 使える席: Full・Dev・Collab
  - 出典: [Introducing Specs](https://www.figma.com/blog/introducing-figma-specs/)、[Guide to Specs in Figma](https://help.figma.com/hc/en-us/articles/44049066011671-Guide-to-Specs-in-Figma)
- **Figma Weave**
  - 何をするか: ノードをつないで AI で画像・動画を作る・直す。
    もとは Weavy
  - 状態（2026-12）: 単独の製品（`weave.figma.com`）。
    一部は Weave tools として Design に入った
  - 使える席: 別の料金
  - 出典: [Introducing Figma Weave](https://www.figma.com/blog/welcome-weavy-to-figma/)、[Figma Weave FAQ](https://help.figma.com/hc/en-us/articles/35965787376919)

---

## 2. プロトタイプに関係する製品の詳細

### Figma Design のプロトタイプ

- フレームどうしをつなぎ、「きっかけ（クリックなど）」と「動作（画面の移動など）」を決める。
  変数・条件分岐で状態を持たせられる
- 詳しくは [プロトタイプの機能](prototyping.md)

### Figma Make

- **何を作るか**: プロンプトから、コードで動くプロトタイプや Web アプリ。
  生成したコードを見て直せる。
  コードをダウンロードできる
- **材料**: 既存の Figma のデザイン・コンポーネント・コミュニティの素材・ファイルをプロンプトに添付できる
- **Design との行き来**: 「Copy design」でプレビューの見た目を Figma Design に貼る（編集できるレイヤーになる）。
  Design で直したものを Make に添付し直せる
- **埋め込み**: Make のプロトタイプを Figma Design・FigJam・Figma Slides に埋め込める
- **バックエンド**: 標準は **Payload**（オープンソースの CMS・アプリの枠組み）。
  チャットで頼むと、データベース・ファイルの保存・認証・管理画面を作り、Figma が動かす。
  2026-10-15 の発表で標準になった
- **Supabase**: 外部の連携として、設定から手でつなげる。
  今はキーと値の保存で、本格的な SQL のテーブルは作らない
- **公開**: 公開すると専用の URL で**誰でも開ける**のが基本。
  Organization・Enterprise は組織の中だけに絞れる。
  パスワードも付けられる
  検索エンジンには既定で載らない。
  チャットと元の Make ファイルは見えない
- **席**: 公開・共有は Full の席。
  Dev の席は下書きで試してコードを書き出せる。
  Collab・View の席は下書きで試すだけ
- **Starter**: ファイル数の上限はなく、AI クレジットで制限される。
  チームのライブラリは使えない。
  Web に公開するにはコミュニティにも公開する必要がある

- 出典: [Explore Figma Make](https://help.figma.com/hc/en-us/articles/31304412302231-Explore-Figma-Make)、[Figma Make FAQs](https://help.figma.com/hc/en-us/articles/31722591905559-Figma-Make-FAQs)、[Publish, update, or unpublish a Figma Make file](https://help.figma.com/hc/en-us/articles/31304586129559-Publish-update-or-unpublish-a-Figma-Make-file)、
  [Add a backend to a functional prototype or web app](https://help.figma.com/hc/en-us/articles/32640822050199-Add-a-backend-to-a-functional-prototype-or-web-app)、[Show Don't Tell: Embed Make Prototypes](https://www.figma.com/blog/introducing-figma-make-embeds/)
- 公開の制限は資料で食い違う。
  Make FAQs は「公開版のアクセスは制限できない」と書くが、公開の手順の記事には、組織の中だけの公開とパスワードの設定がある
- 一般提供の発表（2025-07-24）の時点では、公開はまだβだった（[Figma Make Is Now Available to All Users](https://www.figma.com/blog/figma-make-general-availability/)）
- Figma のブログは「不確かなことが多い・制約がはっきりしない」ときに Make を勧めている（[Prototypes Are the New PRDs](https://www.figma.com/blog/prototypes-are-the-new-prds/)）
- 利用者からは「Make は手元のデザインに見た目を寄せきれない」という声がある（コミュニティ: [Figma Make should bridge the gap for hi-fi prototyping](https://forum.figma.com/share-your-feedback-26/figma-make-should-bridge-the-gap-for-hi-fi-prototyping-44082)）

### code layers

- **何か**: キャンバスの上でコードを扱うレイヤー。
  Figma Make の仕組みで動く。
  案を出す・比べる・チームで話すのに使う
- **始め方**: Web ページから取り込む（Chrome の拡張機能）・デザインのフレームから・つないだ GitHub のリポジトリから・手元のフォルダーから・プロンプトから
- **フレームから**: フレームを選んで Code → Build selection。
  プロトタイプの矢印をつないでおくと、エージェントが動きを作りやすい。
  複数のフレームをまとめて選べる
- **MCP から**: AI エージェントに取り込みを頼める。
  Full 席が要り、10 分以上かかることがある。
  取り込み自体はクレジットを使わず、そのあとのエージェントの変更は使う
- **別案と戻し方**: 複製して並べて比べられる。
  エージェントに 2 つの案をまぜてもらえる。
  Extract designs でふつうのレイヤーに戻し、直してから戻せる
- **見せ方**: Play で動かせる。
  複数の code layer をまとめて Play できる
- **GitHub**: リポジトリの写し（clone）を取り込み、プルリクエストで元のリポジトリに戻せる
- **状態**: Config 2026（2026-06）で「近日」として発表。
  Config India 2026（2026-10-15）で全プランのオープンβ
- **クレジット**: 有料プランでは 2026-11-04 まで無料。
  今は AI クレジットを使う

- 出典: [Code layers in Figma Design](https://help.figma.com/hc/en-us/articles/44193259600535-Code-layers-in-Figma-Design)（2026-12-23 に確かめた）、[What's new from Config India 2026](https://help.figma.com/hc/en-us/articles/43663368947863-What-s-new-from-Config-India-2026)、[Figma Deepens Investment in India](https://www.figma.com/blog/figma-deepens-investment-in-india/)

### Figma Sites

**βは 2027-02-01 に終わる**（ヘルプの告知。2026-12-23 に確かめた）。

- 新しいサイトはもう作れない。
  Web サイトは Figma Make で作る
- 2027-02-01 までに移さないと、サイトは公開が止まり、ファイルも編集できなくなる。
  そのあとでも Make には移せるが、移して公開するまでサイトは止まったまま
- 移行の道具で Make に作り直せる。
  移行は無料で、AI クレジットを使わない。
  移したあとの Make への指示はクレジットを使う
- 移行のあとも、独自ドメインや `figma.site` のアドレスは自分で移す操作が要る
- 大きいサイトは移行に問題が出ることがある（2026-12-15 の時点の既知の問題）
- 出典: [Figma Sites beta coming to a close](https://help.figma.com/hc/en-us/articles/45691199003799-Figma-Sites-beta-coming-to-a-close)、[Migrate Figma Sites files to Figma Make](https://help.figma.com/hc/en-us/articles/45703522523287-Migrate-Figma-Sites-files-to-Figma-Make)

終わるまでの条件は次のとおり。

- **公開**: 実際のドメインに公開するには有料プランが要る
- **独自ドメイン**: Professional・Organization・Enterprise。
  Professional は 10 個まで（Make と合わせた数）
- **Education**: サイトを 1 つ公開できる。
  独自ドメインは使えない
- **ドメインの形**: ルートのドメインかサブドメイン。
  パスの下には置けない

- 出典: [Manage a custom domain for your site](https://help.figma.com/hc/en-us/articles/31414274019863-Manage-a-custom-domain-for-your-site)、[Publish, update, or unpublish a site](https://help.figma.com/hc/en-us/articles/31242845959703-Publish-update-or-unpublish-a-site)
- 独自ドメインの記事は「2025 年までは無料。上限は 2025 年のあとに変わることがある」と書いたままで、2026 年の扱いは書かれていない。
  Make で公開したサイトは、ホスティングも独自ドメインも今は無料で、有料になる前に告知がある（[Migrate Figma Sites files to Figma Make](https://help.figma.com/hc/en-us/articles/45703522523287-Migrate-Figma-Sites-files-to-Figma-Make)）

### Figma Motion

- ツールバーで Motion に切り替えると、画面の下にタイムラインが出る。
  単位はミリ秒（アプリ・Web 向け）かフレーム（動画向け）。
  新しいアニメーションの長さは既定で 2,000 ミリ秒
- 位置・拡大縮小・回転・不透明度を別々にキーフレームにできる。
  プリセットのアニメーションもある
- アニメーションつきのコンポーネントの公開、agent でのアニメーションの生成、高解像度の動画の書き出しは、**有料プランの Full の席**が要る。
  Starter は書き出しに制限がある
- 開発者への受け渡しの方法もある
- 出典: [Use the Figma Motion timeline](https://help.figma.com/hc/en-us/articles/41405906446999-Use-the-Figma-Motion-timeline)、[Hand off animations to development](https://help.figma.com/hc/en-us/articles/41296356954263-Hand-off-animations-to-development)、[What Figma features are in beta?](https://help.figma.com/hc/en-us/articles/4406787442711-What-Figma-features-are-in-beta)

---

## 3. 話し合い・計画の製品

### FigJam

- 付箋・図・テンプレート（スタンドアップ・ふりかえりなど）・投票・タイマー
- 投票は、終わるまで各人の選択が見えない。
  タイマーは投票を自動では終わらせない
- AI: プロンプトからテンプレート・図を作る、付箋を分類する・要約する（[AI 機能とクレジット](ai-tools.md)）
- 料金: Collab の席（Professional で月 $3）から。
  Starter なら編集できるファイル 3 つまで無料
- 出典: [FigJam](https://www.figma.com/figjam/)、[Run voting sessions in FigJam](https://help.figma.com/hc/en-us/articles/9359912208663-Run-voting-sessions-in-FigJam)、[FigJam AI](https://www.figma.com/figjam/ai/)

### Figma Specs

- キャンバス（Figma Design）やボード（FigJam）の横に置ける、共同編集の文書。
  Markdown のファイルを取り込める
- FigJam のファイル・フレーム・キャンバスのノードを文書に埋め込める
- Figma の agent が下書きを書き、コメントに返信できる（AI クレジットを使う）
- **Figma の MCP サーバーで、コーディングエージェントが仕様とそれにつながるデザインを読める**
- 状態: オープンβ。
  Starter・Professional・Education・Organization・Enterprise で使える
- 出典: [Introducing Specs: Markdown As a Medium](https://www.figma.com/blog/introducing-figma-specs/)、[Guide to Specs in Figma](https://help.figma.com/hc/en-us/articles/44049066011671-Guide-to-Specs-in-Figma)、[What's new from Config India 2026](https://help.figma.com/hc/en-us/articles/43663368947863-What-s-new-from-Config-India-2026)
- 同じ名前の、別の人が作ったプラグイン（Specs・Spectacular）と混同しない

---

## 4. 開発への受け渡し

- **Dev Mode**
  - 内容: 寸法・変数・コード・注釈を見る。
    デスクトップの MCP サーバーを有効にする場所でもある
  - 使える条件: Professional 以上、Full か Dev の席
  - 出典: [Guide to Dev Mode](https://help.figma.com/hc/en-us/articles/15023124644247-Guide-to-Dev-Mode)
- **Code Connect**
  - 内容: Figma のコンポーネントとコードのコンポーネントを対応づける
  - 使える条件: Professional・Education・Organization・Government・Enterprise、Full か Dev の席。
    Professional はライブラリ 1 つ・フレームワーク 1 つ
  - 出典: [Code Connect](https://help.figma.com/hc/en-us/articles/23920389749655-Code-Connect)、[Code Connect（開発者向け）](https://developers.figma.com/docs/code-connect/)
- **MCP サーバー**
  - 内容: AI エージェントがデザインを読む・キャンバスに書く
  - 使える条件: 席とプランで回数が違う（[AI 機能とクレジット](ai-tools.md#5-mcp-サーバー)）
  - 出典: [Get started with the Figma MCP server](https://help.figma.com/hc/en-us/articles/32132100833559-Guide-to-the-Figma-MCP-server)

---

## 5. 大きな発表の時期

- **2025-05**
  - 出来事: Config 2025。
    Figma Sites・Make・Draw・Buzz を発表
  - 出典: [Figma News（mean.ceo）](https://blog.mean.ceo/figma-news-december-2026/)
- **2025-07-24**
  - 出来事: Figma Make を一般提供。
    AI の機能をβから外す
  - 出典: [Figma Make Is Now Available to All Users](https://www.figma.com/blog/figma-make-general-availability/)
- **2025-10-30**
  - 出来事: Weavy を買収し、Figma Weave に。
    上場（2025-07）のあと最初の買収
  - 出典: [Introducing Figma Weave](https://www.figma.com/blog/welcome-weavy-to-figma/)、[TechCrunch](https://techcrunch.com/2025/10/30/figma-acquires-ai-powered-media-generation-company-weavy)
- **2026-05-20**
  - 出来事: Figma Design の agent をβで出し始める
  - 出典: [The Figma Design Agent is Here](https://www.figma.com/blog/the-figma-agent-is-here/)
- **2026-06-24 前後**
  - 出来事: Config 2026（サンフランシスコ）。
    Figma Motion・シェーダー・agent の拡張・Weave tools、code layers（近日）
  - 出典: [Everything announced at Config 2026](https://forum.figma.com/product-updates-3/everything-announced-at-config-2026-55221)
- **2026-10-06**
  - 出来事: Figma Design の agent と Weave tools を一般提供。
    AI クレジットを使うように
  - 出典: [AI credit updates FAQ](https://help.figma.com/hc/en-us/articles/42614902212887-AI-credit-updates-FAQ)
- **2026-10-15**
  - 出来事: Config India 2026。
    code layers・Specs・Guidelines をオープンβ。
    Payload を Make の標準のバックエンドに
  - 出典: [What's new from Config India 2026](https://help.figma.com/hc/en-us/articles/43663368947863-What-s-new-from-Config-India-2026)
- **2027-02-01（予定）**
  - 出来事: Figma Sites のβを終える
  - 出典: [Figma Sites beta coming to a close](https://help.figma.com/hc/en-us/articles/45691199003799-Figma-Sites-beta-coming-to-a-close)

- Config 2026 の日付は資料によって 06-23〜25 と 06-24〜26 がある。
  基調講演の 06-24 はどの資料でも同じ（[Figma の IR のページ](https://investor.figma.com/news-events/events-and-presentations/default.aspx)）
