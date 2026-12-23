# 事実: プロトタイプの機能

> - **結論**: 見た目どおりなら Figma Design でつなぎ、入力やデータの保存まで動かすなら Make で作る。
> - **読むとき**: Figma のプロトタイプでできること・見せ方・プランごとの制約を確かめるとき。
> - **判断ガイド**: [デザインと上流工程](../../../guides/design.md)

> **事実のまとめ**。
> Figma でプロトタイプを作る方法（Figma Design・Figma Make・code layers・Figma Sites）と、プロトタイプの機能・見せ方・共有のしかた・プランごとの制約を並べる。
> どれを使うかの考察はここに書かない。
> 調べた日: 2026-12-11（ヘルプの記事は 2026-12-23 に全文で確かめ直した）

## まとめ

- **作り方は大きく 2 通り**
  - **Figma Design でつなぐ**: 描いた画面（フレーム）どうしを「きっかけ → 動作」でつなぐ。
    見た目は描いたとおり。
    変数と条件分岐で状態も持てる（有料プラン）
  - **Figma Make で生成する**: 文章とデザインの添付から、**コードで動く**プロトタイプを作る。
    入力・データの保存（Payload か Supabase）までできる。
    公開すると URL で開ける
  - ほかに、キャンバスにコードの部品を置く **code layers**（オープンβ）がある。
    Web サイトを公開する **Figma Sites** は 2027-02-01 に終わり、Make に移る（[製品](products.md#figma-sites)）
- **Figma Design のプロトタイプでできること**
  - きっかけ: クリック・タップ・ホバー・押す・ドラッグ・キー入力・時間の経過など
  - 動作: 画面の移動・オーバーレイ・スクロール・戻る・リンクを開く・変数を変える・条件分岐
  - アニメーション: スマートアニメート（同じ名前のレイヤーの差を動かす）。
    オーバーレイを開く動作には使えない
  - 状態: 変数・式・条件分岐・複数の動作・変数のモード（**Starter では使えない**）
- **見せ方**: ブラウザの再生画面・スマホのアプリ（再生とミラー）・オフラインの再生（デスクトップ）・Slides への埋め込み
- **共有**: View の席は無料なので、見るだけの人に料金はかからない。
  **パスワードとプロトタイプだけのリンクは有料プラン**
- **AI**: 「Add interactions」で画面どうしを自動でつなげる（1 回 20 クレジット）

```mermaid
flowchart TB
  Q{"何を確かめたいか"}
  Q -->|"見た目と画面の流れ"| D["Figma Design の<br/>プロトタイプ"]
  Q -->|"入力・データ・<br/>本物に近い動き"| M["Figma Make<br/>（コードで動く）"]
  Q -->|"Web サイトとして<br/>公開する"| M
  D -->|"AI: Add interactions<br/>で自動でつなぐ"| D
  D -->|"デザインを添付"| M
  M -->|"Copy design で<br/>Design に戻す"| D
  D --> V["再生・スマホ・Slides"]
  M --> P["公開 URL・埋め込み"]
```

（図は、公式の資料にある機能を並べたもの。どれを選ぶかの基準は公式には書かれていない）

---

## 1. Figma Design のプロトタイプ

### 基本の考え方

- **インタラクション = きっかけ（trigger）＋ 動作（action）**。
  つなぐ線を「接続（connection）」と呼ぶ
- **フロー**: プロトタイプの開始点。
  1 つのページに複数の開始点（フロー）を置ける
- **デバイス**: 再生するときの端末の枠（スマホなど）を選べる
- 出典: [Guide to prototyping in Figma](https://help.figma.com/hc/en-us/articles/360040314193-Guide-to-prototyping-in-Figma)、[Connect your prototype](https://help.figma.com/hc/en-us/articles/360040315773-Prototype-interactions-and-animations)、
  [Create and manage prototype flows](https://help.figma.com/hc/en-us/articles/360039823894-Set-prototype-starting-frame-and-device)、[Set prototype device and background settings](https://help.figma.com/hc/en-us/articles/21158597546391-Set-prototype-device-and-background-settings)

### きっかけと動作

- **きっかけ**: クリック（タップ）・ドラッグ・ホバー中・押している間・キー（ゲームパッド）・マウスが入る・出る・押す・離す・時間の経過
- **動作**: 画面に移動・オーバーレイを開く・オーバーレイを入れ替える・スクロール・戻る・オーバーレイを閉じる・リンクを開く・変数を設定する・条件分岐・（インタラクティブコンポーネントで）別のバリアントに変える

- Plugin API の名前では、きっかけは `ON_CLICK`・`ON_HOVER`・`AFTER_TIMEOUT`・`ON_KEY_DOWN` など。
  動作の移動の種類は `NAVIGATE`・`OVERLAY`・`SWAP`・`SCROLL_TO`・`CHANGE_TO`（[testing/facts/scenario-sources.md](../../testing/facts/scenario-sources.md#plugin-api)）
- 出典: [Connect your prototype](https://help.figma.com/hc/en-us/articles/360040315773-Prototype-interactions-and-animations)、[Plugin API: Trigger](https://developers.figma.com/docs/plugins/api/Trigger/)、[Plugin API: Action](https://developers.figma.com/docs/plugins/api/Action/)

### アニメーション

- **スマートアニメート**: 前後の画面で同じ名前のレイヤーを対応させ、違い（位置・大きさ・色など）を動かす
- オーバーレイは新しいフレームとして扱うので、開くときにスマートアニメートは使えない。
  オーバーレイどうしの入れ替えでは、同じ名前のレイヤーがあれば使える
- 時間軸のアニメーションは Figma Motion（オープンβ）で作る（[製品](products.md#figma-motion)）
- 出典: [Smart animate layers between frames](https://help.figma.com/hc/en-us/articles/360039818874-Create-advanced-animations-with-smart-animate)

### インタラクティブコンポーネント

- コンポーネントのバリアントどうしをつなぐと、そのコンポーネントを置いた場所ではどこでも同じ動き（ボタンのホバーなど）をする
- 出典: [Design an interactive button component](https://help.figma.com/hc/en-us/articles/20953528101783-Design-an-interactive-button-component)

### 変数・式・条件分岐（いわゆる「高度なプロトタイプ」）

- **変数を設定する**: きっかけで変数の値を変える。
  変数は文字・大きさ・表示の有無などにつなげられる
- **式（expressions）**: 変数の値に足し算などの簡単な計算をする
- **条件分岐**: if / else で、条件によって動作を変える
- **複数の動作**: 1 つのきっかけに動作を複数並べる。
  **上から順に実行する**ので、順番で結果が変わる（変数を変える前に条件を見ると失敗する）
- **変数のモード**: ライト・ダーク、言語などを切り替える。
  1 コレクションあたり Professional 10・Organization 20・Enterprise 無制限

- **使えるプラン**: Professional・Education・Organization・Government・Enterprise（**Starter は不可**）
- 1 つのコレクションに変数は 5,000 個まで
- 例: カートの個数、ログインの状態、オンボーディングの進み具合。
  [Advanced prototyping examples](https://help.figma.com/hc/en-us/articles/17146044893591-Advanced-prototyping-examples)、[Create an onboarding flow with advanced prototyping](https://help.figma.com/hc/en-us/articles/18888057155991-Create-an-onboarding-flow-with-advanced-prototyping)
- 出典: [Use variables in prototypes](https://help.figma.com/hc/en-us/articles/14506587589399-Use-variables-in-prototypes)、[Use expressions in prototypes](https://help.figma.com/hc/en-us/articles/15253194385943-Use-expressions-in-prototypes)、
  [Multiple actions and conditionals](https://help.figma.com/hc/en-us/articles/15253220891799-Multiple-actions-and-conditionals)、[Variable modes in prototypes](https://help.figma.com/hc/en-us/articles/15253268379799-Variable-modes-in-prototypes)、[Modes for variables](https://help.figma.com/hc/en-us/articles/15343816063383-Modes-for-variables)

### AI でつなぐ

- **Add interactions**: 画面どうしをつないで、操作できるプロトタイプにする。
  1 回 20 クレジット
- Figma の agent に頼むこともできる（クレジットは作業しだい）
- 出典: [Get started with Figma AI](https://help.figma.com/hc/en-us/articles/23870272542231-Get-started-with-Figma-AI)、[How Figma AI credits work](https://help.figma.com/hc/en-us/articles/33459875669015-How-Figma-AI-credits-work)

---

## 2. 見せ方（再生）

- **再生画面（presentation view）**
  - 内容: ブラウザ・デスクトップアプリで、フローの開始点から再生する
  - 出典: [Play your prototypes](https://help.figma.com/hc/en-us/articles/360040318013-Adjust-Presentation-View-settings)
- **スマホのアプリで再生**
  - 内容: ファイルのメニューの「View prototypes」。
    画面を 2 回タップして長押しすると、フローの切り替え・最初から・拡大の方法・ホットスポットの表示などのメニューが出る
  - 出典: [View prototypes on a mobile device](https://help.figma.com/hc/en-us/articles/360040321093-View-prototypes-on-a-mobile-device)
- **ミラー**
  - 内容: パソコンで選んだフレームを、スマホのアプリの Mirror のタブに映す。
    **同じ Wi-Fi でなくてよい**。
    同じアカウントでログインする。
    アプリが使えない端末は、スマホのブラウザで `figma.com/mirror`
  - 出典: 同上、[Guide to the Figma mobile app](https://help.figma.com/hc/en-us/articles/1500007537281-Guide-to-the-Figma-mobile-app)
- **オフラインで再生**
  - 内容: デスクトップでオフラインのまま見せる。
    つながっている間に先に読み込み、再生画面のタブを開いたままにする。
    **スマホではオフラインで再生できない**
  - 出典: [Present prototypes offline](https://help.figma.com/hc/en-us/articles/26463081577367-Present-prototypes-offline)
- **Slides に埋め込む**
  - 内容: スライドの中でプロトタイプを操作できる
  - 出典: [Add interactive prototypes to slides](https://help.figma.com/hc/en-us/articles/24290046072727-Add-interactive-prototypes-to-slides)

- スマホの記事は 2026-10-28 に更新されたもので確かめた

---

## 3. 共有

- **見る人の料金**
  - 内容: View の席は無料。
    見るだけの人に席を買う必要はない
  - プラン: 全プラン
- **リンクで共有**
  - 内容: ツールバーの「Share prototype」。
    リンクを知っている人・招待した人などを選ぶ
  - プラン: 全プラン
- **プロトタイプだけのリンク**
  - 内容: デザインのファイルを見せずに、プロトタイプだけを共有する
  - プラン: 有料プラン
- **パスワード**
  - 内容: 共有の設定で「Anyone」にし、「Password required」を選ぶ。
    **設定したパスワードはあとから見られない**
  - プラン: 有料プランと Education
- **公開リンクの管理**
  - 内容: 組織の管理者が、公開リンクでの共有を制限できる
  - プラン: Organization・Enterprise

- 出典: [Share files and prototypes](https://help.figma.com/hc/en-us/articles/360040531773-Share-files-and-prototypes)、[Add password protection to files and prototypes](https://help.figma.com/hc/en-us/articles/5726720100247-Add-password-protection-to-files-and-prototypes)、
  [Manage public link sharing and open sessions](https://help.figma.com/hc/en-us/articles/5726756336791-Manage-public-link-sharing-and-open-sessions)、[Compare Figma plans and features](https://help.figma.com/hc/en-us/articles/360040328273-Compare-Figma-plans-and-features)
- 共有の記事は 2026-10-28 に更新されたもので確かめた

---

## 4. Figma Make のプロトタイプ

- **作り方**: プロンプトを書く。
  既存のデザイン・コンポーネントを添付すると、実際の部品から始められる
- **動き**: コードで動く。
  入力・画面の状態・（Payload か Supabase のバックエンドを足せば）データの保存
- **Design との行き来**: 「Copy design」で Design に貼る（編集できるレイヤー）→ 直したものを Make に添付し直す
- **見せ方**: プレビュー・公開 URL・Design・FigJam・Slides への埋め込み
- **公開**: 公開版は**誰でも開ける**のが基本。
  Organization・Enterprise は組織の中だけに絞れる。
  パスワードも付けられる
- **検索エンジン**: 既定では載らない
- **共有・公開できる人**: Full の席。
  Starter はチームに 3 つまで共有できる（一般提供の時点）
- **コード**: 見て直せる・ダウンロードできる。
  Dev の席でも書き出せる
- **クレジット**: 指示ごとに使う。
  量は変動（画面を操作できるようにする 75 以上、アプリをゼロから 100 以上）

- 出典: [Explore Figma Make](https://help.figma.com/hc/en-us/articles/31304412302231-Explore-Figma-Make)、[Preview a functional prototype or web app](https://help.figma.com/hc/en-us/articles/31304548273047-Preview-a-functional-prototype-or-web-app)、
  [Publish, update, or unpublish a Figma Make file](https://help.figma.com/hc/en-us/articles/31304586129559-Publish-update-or-unpublish-a-Figma-Make-file)、[Figma Make Is Now Available to All Users](https://www.figma.com/blog/figma-make-general-availability/)、
  [AI credit updates FAQ](https://help.figma.com/hc/en-us/articles/42614902212887-AI-credit-updates-FAQ)
- 製品としての詳しい説明は [製品](products.md#figma-make)

---

## 5. プランごとの制約（プロトタイプに関係するもの）

Starter と Professional:

| 機能 | Starter | Professional |
|---|---|---|
| フレームをつなぐ・スマートアニメート・再生 | ✓ | ✓ |
| 変数・式・条件分岐・複数の動作 | — | ✓ |
| 変数のモード（1 コレクション） | — | 10 |
| パスワード・プロトタイプだけのリンク | — | ✓ |
| チームのライブラリ（コンポーネントの共有） | — | ✓ |
| ファイル数・ページ数 | Design 3・1 ファイル 3 ページ | 無制限 |
| Make | クレジットの範囲で（月 500・1 日 150） | Full の席で 3,000／月 |
| Make の Web への公開 | コミュニティにも公開するなら | Full の席 |
| Sites の公開（2027-02-01 に終了） | 不可（有料が要る） | ✓（独自ドメイン 10 まで） |

Organization と Enterprise:

| 機能 | Organization | Enterprise |
|---|---|---|
| フレームをつなぐ・スマートアニメート・再生 | ✓ | ✓ |
| 変数・式・条件分岐・複数の動作 | ✓ | ✓ |
| 変数のモード（1 コレクション） | 20 | 無制限 |
| パスワード・プロトタイプだけのリンク | ✓ | ✓ |
| チームのライブラリ（コンポーネントの共有） | ✓（組織全体） | ✓（組織全体） |
| ファイル数・ページ数 | 無制限 | 無制限 |
| Make | 3,500／月 | 4,250／月 |
| Make の Web への公開 | Full の席 | Full の席 |
| Sites の公開（2027-02-01 に終了） | ✓ | ✓ |

- 出典は [プランと料金](plans-and-pricing.md#5-プランごとの主な違い) と、この文書の各節
