# Even AI を外から起動できるか

> - **結論**: 外のアプリやウォッチから Even AI を起動する公式の API は見つからない。
>   公式の起動方法は、声と、G2 か R1 の操作だけ。
> - **読むとき**: Even AI を呼び出すボタンを、G2 と R1 の外に作れるか調べるとき。
> - **判断ガイド**: [PC・デバイス](../../../guides/devices.md)

> **事実（出典つき）**。
> 公式のヘルプ・SDK・開発者向け資料と、公開されたリポジトリの README で確かめたこと。
> 実機では何も試していない。
> 調べた日: 2026-12-30

## まとめ

- **公式の起動方法は 3 つ**: 「Hey Even」、メニュー（G2 か R1 で操作）、長押しのショートカット（G2 か R1）
- **Even Hub SDK に入口はない**: 呼べる命令の一覧に、Even AI を開くものがない
- **R1 の長押しには割り当てられる**: 公式の設定に「Wake Even AI」がある
- **R1 のふりをする機器はある**: M5Stack と Flipper Zero で動いた報告がある。
  ただし、Even AI を起動できたという報告は見つからない
- **Wear OS のリモコンの前例は faceclaw**: G2 のファームウェアの入れ替えが要り、Even AI ではなく独自のアシスタントを使う

## 公式の起動方法

[Even AI のヘルプ](https://support.evenrealities.com/hc/en-us/articles/14274515708559-Even-AI)と[ジェスチャーのヘルプ](https://support.evenrealities.com/hc/en-us/articles/17948162341391-Gesture-Customization)による。

| 方法 | G2・R1 に触るか | 条件 |
|---|---|---|
| 「Hey Even」と話す | 触らない | Silent Mode では不可 |
| メニューから選ぶ | 触る | なし |
| 長押しのショートカット | 触る | 2.3.2 以降 |

### Hey Even

- G2 の画面が消えていても使える
- Muse などのエージェントに切り替えても、呼びかけは「Hey Even」のまま。
  声の入力のしかたも変わらない
- 返事は G2 に文字で出る
- **Continuous listening** をオンにすると、返事のあとも聞き続ける。
  続きの質問に、呼びかけもタッチも要らない
- 会話は、選んだエージェントのメインの会話に入る

### 長押しのショートカット

- 設定の場所は、Even アプリの Settings > Gesture Customization > Long-press
- G2 と R1 に、別々の動作を割り当てられる。
  選べるものに **Wake Even AI**（Even AI を開く）がある
- R1 の長押しは、Dashboard が出ているときか、画面が消えているときに効く。
  ほかの機能が動いている間は、その機能の長押しになる
- 2.5.0 からは、インストール済みの Even Hub アプリも割り当てられる
- 開いたあと、すぐ聞き始めるか、「Hold to input」で待つかは書かれていない

## 公式の SDK・API

### Even Hub SDK

npm の [even_hub_sdk 0.0.16](https://www.npmjs.com/package/@evenrealities/even_hub_sdk) を取り、型定義を読んだ。

- 呼べる命令は 16 個で、ユーザー情報・保存・位置・写真・画面・マイク・IMU・終了だけ。
  Even AI・ほかの機能・ほかのアプリを開く命令はない
- マイクの音は受け取れるが、文字起こしは付いていない
- [公式の構成の説明](https://hub.evenrealities.com/docs/get-started/architecture)では、アプリは Even アプリの中の WebView で動く。
  入力は G2 からアプリに届くだけで、アプリから操作を送り込む口は書かれていない

### ほかのアプリからの入口

- 公式の [FAQ](https://hub.evenrealities.com/docs/reference/faq) では、deep link をブラウザーで開けるかが「TBD」のまま
- Even アプリが受け取る URL・Intent・ウィジェットの説明は、公式の資料に見つからない。
  APK の中身は調べていない
- [外のアプリを開く API の要望](https://github.com/even-realities/everything-evenhub/issues/36)は、オープンのまま（公式は「受け付けた」と返答）

### Enterprise SDK

[Enterprise SDK](https://hub.evenrealities.com/docs/enterprise/index) を使うと、自作の Android アプリから G2 に直接つなげる。

- 開発者アカウントに、開発とテスト用のライセンスが 3 台分、無料で付く
- できるのは、Even Hub のページの表示・入力・マイクなど。
  読んだページに、Even AI を起動する命令はない
- Even アプリと同時につなげるかは、読んだページに書かれていない

### Custom Agent は起動には使えない

[Custom Agent](https://support.evenrealities.com/hc/en-us/articles/18505639031055-Custom-Agent-Setup-Guide) は、Even AI で話した文の**送り先**を変える機能。
外から話しかけたり、G2 に文を出したりする口ではない。

## Android の音声アシスタント

- 公式の Even のヘルプに、Gemini などのアシスタントとの連携は見つからない。
  ウォッチで Gemini に聞いた答えが G2 に出る、という説明もない
- Muse を Android の既定のアシスタントにする[個人のツール](https://github.com/rootsongjc/android-assistant-switcher)はある（検索結果の抜粋で確認）。
  Meta の公式の説明は見つからなかった
- どちらも、Even AI を起動するものではない

## Muse の Wear OS アプリ

- Meta の[日本語の発表](https://about.fb.com/ja/news/2026/12/introducing-muse-ai-voice-expressive-avatars/)では、ウォッチから Muse にタスクを頼み、進み具合を見られる
- 答えを G2 に出す公式の説明は見つからない
- 起動の方法（タイル・ボタン）と、スマホに通知が出る条件は、公式の説明では確かめられなかった

### 通知を G2 に出す公式の機能

[通知のヘルプ](https://support.evenrealities.com/hc/en-us/articles/14274501482639-Notifications)による。

- スマホに来た通知は、G2 に自動で出る。
  出すアプリは選べる
- スマホから G2 へは Bluetooth で直接送り、インターネットを通らない
- 表示できる文字数は書かれていない

## Meta Model API

自作のアプリから Muse のモデルを呼ぶための API。
Muse アプリの会話や記憶とはつながらない。

- **形**: [OpenAI 互換](https://dev.meta.ai/docs/authentication)で、API キーを付けて HTTPS で呼ぶ
- **検索**: [`web_search`](https://dev.meta.ai/docs/search-grounding) を付けると、Web の情報で答える
- **料金**: [従量課金](https://dev.meta.ai/docs/pricing-rate-limits)。
  Muse Spark 1.3 は 100 万トークンあたり入力 1.25 ドル・出力 4.25 ドル、検索は 1,000 回で 2.5 ドル
- **鍵の扱い**: 公式は、モバイルのコードに鍵を入れず、自分のサーバーを通すように勧めている
- **使える国**: [Meta AI が使えて、支払いに対応している国の多く](https://dev.meta.ai/help/accounts-and-login/supported-countries)。
  日本のアカウントで使えるかは確かめていない

## 試した事例

### R1 のふりをする

R1 は、G2 のほうからつなぎに来る Bluetooth の機器。
同じ形で応える機器を作ると、G2 はリングとして扱う。

- [even-r1-m5stopwatch](https://github.com/timit3-github/even-r1-m5stopwatch)（日本語、更新 2026-12-28）: M5Stack の StopWatch を、公式の Even アプリに R1 として登録する。
  タップ・スワイプ・長押しを送れる。
  確かめた組み合わせは iPhone・Even アプリ 2.5.1・G2 2.5.12
- [g2-remote](https://github.com/ivanlime11/g2-remote)（更新 2026-12-28）: Flipper Zero を使う。
  長押しで Conversate が開いた。
  作者は「Even AI を直接呼ぶキーはない」と書いている
- [g2-controller](https://github.com/Pseudosance/g2-controller): プロトコルの記録が詳しい。
  G2 の 2.4.1 系の版では、[スマホがつながっている間は長押しのショートカットが効かない](https://github.com/Pseudosance/g2-controller/blob/master/docs/R1-EMULATION.md)と書いている。
  Even アプリにリングが登録されていないと、つなぐたびに割り当てが消えるため

3 つめの作者は、短く押してから長押しする操作で、設定に関係なくメニューが開くことも確かめている。

#### スマホやウォッチだけでできるか

g2-controller の作者は、Android アプリの版を作ったが、実機では一度も試していない。
「動かないかもしれない」理由を 2 つ書いている。

- Android は、変わり続けるアドレスで電波を出す。
  G2 は、覚えたアドレスのリングを探す
- G2 が期待する内部の番号（GATT の handle）を、Android のアプリからは選べない

Wear OS も Android の Bluetooth の API を使う。
Pixel Watch が R1 のふりをした事例は見つからなかった。

### Wear OS をリモコンにする

- [faceclaw](https://github.com/jimrandomh/faceclaw)（更新 2026-12-29）: [Wear OS 用のアプリ](https://github.com/jimrandomh/faceclaw/blob/main/wear/README.md)がある。
  ウォッチのマイクで質問でき、答えは G2 とウォッチの両方に出る
- 中継サーバーは要らず、スマホから AI の API を直接呼ぶ
- G2 に**独自のファームウェア**を入れる必要がある。
  公式の Even AI と Muse の連携は使わず、自分の API キーで動かす

### G2 と Muse をつなぐ

- [EvenG2-Muse-Hub-M5](https://github.com/GOB52/EvenG2-Muse-Hub-M5)（日本語）: 起動は「Hey Even」。
  起動の方法は変えていない
- [Muse Relay](https://github.com/3mintimer/muse-relay): Even Hub のアプリから Muse に送る。
  GitHub Gist か、自分で用意する中継が要る

「ウォッチのボタンで公式の Even AI を起動した」という事例は、日本語でも英語でも見つからなかった。

## 規約

[Even アプリの利用規約](https://support.evenrealities.com/hc/en-us/articles/14270548833551-Even-Realities-App-Terms-of-Service)は、サービスのリバースエンジニアリングを禁じている。
R1 のふりをする機器を名指しで許す・禁じる記述は見つからなかった。

## 確かめ方の補足

- Even のヘルプは、Web のページが自動の読み取りを受け付けない。
  本文は、ヘルプセンターの公開 API で読んだ
- 個人のリポジトリは、README と資料を読んだだけで、コードは動かしていない
- X・Reddit・Discord の投稿は、検索結果に出た範囲だけを見た
