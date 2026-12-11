# G2 Watch リモコン（技術検証）

Even Realities G2 の自作 Hub アプリを、Pixel Watch から操作するための最小構成。
R1 リングと同じ 5 種類の操作（タップ・ダブルタップ・上下スワイプ・長押し）を、Watch から送る。

作った経過（何を作ったか・どう確かめたか・Claude Code にどこまで任せたか）は [docs/devlog.md](docs/devlog.md) に書いている。

## まとめ

- **作ったもの**: Watch アプリ（`android/wear`）→ スマホのブリッジ（`android/phone`、127.0.0.1 の HTTP）→ Hub アプリ（`hub`）。読むものは PC 側の API（`hub/server`、Vite の開発サーバーに足してある）から取る
- **Watch の操作**: ダブルピンチ＝決定、手首の回転＝戻る（Pixel Watch 本来の意味のまま。モードはない）。カーソルは G2 のアプリが自動で送るので、片手なら「待って、ピンチで決定」だけで回れる。リューズ・画面の 5 分割（真ん中・上・下・左・右）でも操作できる
- **Hub アプリ**: R1・テンプル・Watch のどこから来た操作も、同じ処理で扱う。違いは「一番上の画面での終了」だけ（G2 からだけ受け付ける）
- **実機で動いた**（2026-12-08、Pixel Watch 5 / Pixel 9a / G2・R1）: Watch のボタン・ダブルピンチ・手首の回転・リューズで G2 のメニューが動く。R1 と同じ動きになる。G2 で日本語も出る
- **スマホの画面を消してポケットに入れたままでも動いた**。遅延は、時計のずれを除くと 0.1 秒前後（下の「遅延の数字について」）
- **通知を G2 で読める**（2026-12-09 に追加、実機では未確認）: ブリッジが LINE の通知と Google Maps の道案内を受け取り、G2 のメニューの「通知」「道案内」に出す。通知の中身はスマホの中だけで渡し、合言葉で守る
- **ブリッジは自動で始まる**（2026-12-09 に追加）: スマホの起動時と、ブリッジのアプリを入れ直したとき
- **Claude Code・ニュース・GitHub を G2 で読む**（2026-12-11 に追加、シミュレーターまで確認）: PC の開発サーバーに足した API から読む
  - Claude Code: 会話を最初から全部読める（公式の Even Terminal は直近 10 件まで）。承認・質問への答え・中断を Watch の操作で送れる（PC で `even-terminal claude` として始めたセッション）
  - ニュース: はてブ IT・Zenn・Qiita・Publickey の記事を、本文だけ取り出して読む
  - GitHub: 自分のリポジトリ・スター付きのリポジトリのコードを読む
- **まだのこと**: Claude Code・ニュース・GitHub と、通知・道案内・自動起動を実機で確かめる。ダブルピンチ・手首の回転の誤反応、長く使ったときの電池

## 構成

```mermaid
flowchart LR
  subgraph Watch["Pixel Watch（wear）"]
    W["ダブルピンチ・手首の回転<br>リューズ・ボタン"]
  end
  subgraph Phone["スマホ"]
    B["ブリッジ（phone）<br>フォアグラウンド サービス<br>127.0.0.1:8787"]
    subgraph Even["Even アプリ"]
      H["Hub アプリ（hub）<br>WebView"]
    end
  end
  subgraph PC["PC"]
    V["Vite の開発サーバー<br>Hub アプリ ＋ PC 側の API（/api）"]
    ET["Even Terminal<br>127.0.0.1:3456"]
    T["Claude Code の会話の記録<br>~/.claude/projects"]
  end
  G2["G2"]
  R1["R1 リング"]
  N["スマホの通知<br>（LINE・Google Maps）"]
  Web["ニュースのフィード・記事<br>GitHub の API"]
  W -- "Data Layer（MessageClient）" --> B
  N -- "通知へのアクセス<br>（NotificationListenerService）" --> B
  H -- "ロングポーリング<br>GET /events" --> B
  H -- "2 秒ごと<br>GET /notifications（合言葉）" --> B
  H -- "Tailscale<br>GET・POST /api（合言葉）" --> V
  V -- "読む" --> T
  V -- "承認・質問・中断" --> ET
  V -- "読む" --> Web
  H -- "SDK（Bluetooth）" --> G2
  R1 -- "タップ・スワイプなど" --> H
```

- Watch → スマホは、Wear OS の Data Layer（`MessageClient`）。スマホと Watch のアプリは、`applicationId` と署名の鍵をそろえる（`android/debug.keystore` を共有）
- スマホ → Hub アプリは、Hub アプリからの問い合わせ（ロングポーリング）。Hub アプリは WebView なので、外から押し込めない。ブリッジは新しい操作が届くまで答えを待つ（最大 20 秒）ので、速く届き、問い合わせも少ない
- Hub アプリは PC の開発サーバーから読み込むので、PC 側の API は同じオリジンの `/api` で読める（CORS が要らない。スマホのアプリの入れ直しも要らない）。詳しくは「PC 側の API」

## 操作の対応

操作の意味は、どこから来ても同じ（モードはない。覚えることを増やさないため）。

| 意味 | Watch のジェスチャー | Watch の画面 | R1 |
|---|---|---|---|
| 決定 | ダブルピンチ | 真ん中 | タップ |
| 戻る | 手首の回転 | 左 | ダブルタップ |
| 上下に動かす | リューズ（時計回りで上） | 上・下 | スワイプ |
| 自動送りのオン・オフ | — | 右 | 長押し |

### 自動送り（片手での「次へ」）

- メニューのカーソルは、一定の間隔（最初は 1.5 秒）で自動で次の項目へ進む。末尾の次は先頭
- 選びたい項目に来たら、決定する（Watch ならダブルピンチ）
- 下の階層のメニューは、先頭に「← 戻る」がある。自動送りで回ってきたときに決定すれば戻れる（急ぐときは手首の回転）
- ページ（読むだけの画面）では止まる。決定で次のページ、最後のページで決定するとメニューに戻る
- 自動送りで動いた直後（0.5 秒以内）の決定は、動く前の項目に当てる（ジェスチャーの判定に少し時間がかかるので、1 つ先に進みすぎないように）
- リューズや R1 で手で動かしたあとは、4 秒止まる（手の操作とぶつからないように）
- オン・オフと速さ（1・1.5・2・3 秒）は、G2 のメニューの「設定」で変える。オン・オフは、長押し（Watch の右・R1 の長押し）でも切り替わる。設定は覚えておく
- 戻ったときは、前にいた位置にカーソルが戻る

### Watch の画面

画面を見ずに操作できるよう、真ん中・上・下・左・右の 5 つに大きく分けてある。押すと振動する（真ん中だけ強め）。

![Watch の画面](docs/images/watch-pad.png)

- ジェスチャーは **Wear OS 7 以降で、画面がついていて、このアプリが前面にあるときだけ** 届く（Wear OS の仕様）。Pixel Watch 3 以降が対象
- アプリは常時表示（アンビエント）に対応させてある。暗いままでも、ダブルピンチと手首の回転は届く（実機で確かめた）
- アプリは「進行中のアクティビティ」も出す。Watch を「操作がなければすぐ文字盤に戻る」設定にしていても、リモコンは画面が消えても前面に残る（実機で、画面を消して 12 秒たっても前面にあり、ピンチが届いた）
- **閉じるときは、右へスワイプする**（ほかの Watch のアプリと同じ）。進行中のアクティビティも消える。通知の「終了」でも閉じられる
- **リューズを押すと、閉じずに文字盤に戻る**。文字盤の進行中のアイコンを押すと、リモコンに戻れる
- 手首の回転は、ふつうは「戻る」（アプリを閉じる）。このアプリの中では、G2 の「戻る」に使う。手首の回転がシステムの「戻る」として来たとき（指の動きの途中経過がない「戻る」）も、閉じずに G2 の「戻る」を送る。右へのスワイプ（途中経過がある「戻る」）だけで閉じる

## Hub アプリの画面

一番上のメニューは「Claude Code」「ニュース」「GitHub」「設定」「使い方」「通知」「道案内」「確認用」（入力ログ・ブリッジの状態・文字の種類・長い文）。

| 一番上のメニュー（承認待ちあり） | 設定 |
|---|---|
| ![メニュー](docs/images/glasses-root.png) | ![設定](docs/images/glasses-settings.png) |

（画像は Even の公式シミュレーター。実機とはフォントなどが違うことがある）

- 表示は日本語（実機の G2 で出ることを確かめた）。記号は実機で出ないと消えるので、カーソルは ASCII の「>」にしている。「<」は「く」に見えるので、戻るは「←」にした
- 1 行目に、いまのメニューの名前、ブリッジにつながっているか（OK / 接続中 / なし）、自動送りがオンなら「自動」を出す
- 最後の行に、最後の操作と出どころ（R1 / 右テンプル / Watch など）を出す。ナビ中は、代わりに道案内（「ナビ: 200 m …」）を出す
- 「入力ログ」で、直近 5 件の操作を出どころ付きで見られる。R1 と Watch で同じ動きになるかを比べる
- 一番上の画面の戻る（ダブルタップ）は、Even の「終了しますか」を出す。この確認は Watch から答えられないので、Watch からの戻るでは終了せず、案内だけ出す

## Claude Code（読む・承認する）

PC の Claude Code の会話を、G2 で最初から全部読める。承認・質問への答え・中断は、Watch の操作で PC の Even Terminal に送る。

| セッションの一覧 | セッション（承認待ち） | 承認 | 許可したあと |
|---|---|---|---|
| ![一覧](docs/images/glasses-cc-sessions.png) | ![セッション](docs/images/glasses-cc-session.png) | ![承認](docs/images/glasses-cc-approve.png) | ![許可したあと](docs/images/glasses-cc-allowed.png) |

| 指示の一覧 | 会話を読む |
|---|---|
| ![指示の一覧](docs/images/glasses-cc-turns.png) | ![会話](docs/images/glasses-cc-read.png) |

（画像は、作り物の会話と偽の Even Terminal で撮った。`hub/scripts/demo-claude.mjs`）

| メニュー | 中身 |
|---|---|
| セッションの一覧 | 新しい順に 30 件。承認待ちは `[承認]`、作業中は `[作業中]` が付く（Even Terminal に聞くのは新しい 10 件だけ）。名前は、付けた名前 → Claude が付けた名前 → 最初の指示の順 |
| 承認待ち: ツール名 | 許可する / 今後も許可する / 許可しない。選ぶとセッションのメニューに戻り、一番下に「許可しました」などが出る |
| 質問に答える | Claude からの質問（AskUserQuestion）の選択肢。2 問目からは PC で答える |
| 最新を読む | 会話の終わりを出す。開いている間に会話が増えると、終わりについていく |
| 指示から選ぶ | 自分の指示の一覧（新しい順）。選ぶと、その指示を画面の一番上にして読む |
| 最初から読む | 会話の最初から |
| 中断する | 作業中だけ出る。確認のあと、Claude の作業を止める |

- 承認待ちは、一番上のメニュー（「Claude Code（承認待ち 1）」）と、どの画面でも一番下の行（「Claude: 承認待ち（プロジェクト名）」）に出る
- セッションのメニューの 2 行目は、会話の直近の動き（「直近: Bash: git push origin main」）
- 会話は、自分の指示を「【指示 12/11 9:08】」、Claude が使ったツールを「・Bash: npm test」、失敗したツールを「× …」で出す。ツールの結果・考えている途中・サブエージェントの中身は出さない
- 承認・質問・中断ができるのは、PC で `even-terminal claude` として始めたセッションだけ。ふつうの `claude` で始めたセッションは、読むだけ（メニューの名前に「読むだけ」と出る）
- 指示を送ることはできない（音声入力の土台ができてから）

## ニュース・GitHub

| ニュース | コード |
|---|---|
| ![ニュース](docs/images/glasses-news.png) | ![コード](docs/images/glasses-code.png) |

- ニュースは、はてなブックマークの IT の人気・Zenn のトレンド・Qiita の人気・Publickey。記事を選ぶと、広告やメニューを除いた本文を読める（取り出せないときは、フィードの要約を出す）
- GitHub は「自分のリポジトリ」（最近 push した順に 40 件）と「スター付き」。フォルダを順に開き、ファイルを選ぶとコードを読める。見出しに「ファイル名 何行目から何行目」を出す
- 長い文（記事・コード・会話）は、決定で 5 行ずつ進む。上下で 5 行ずつ戻る・進む。端で先頭に戻らない
- 行の頭に句読点・閉じかっこを置かない。英数字の単語の途中では、なるべく折り返さない

## PC 側の API

ニュース・GitHub・Claude Code は、PC の Vite の開発サーバーに足した API（`hub/server/`）から読む。

- **Hub アプリと同じオリジン**: Hub アプリは QR で PC の開発サーバーから読み込むので、`/api` をそのまま読める。スマホのブリッジは使わない
- **重いものは PC で縮める**: Claude Code の会話の記録は 1 件で数 MB〜90 MB ある。PC で読む文だけにして渡す（92 MB の記録が 0.2 MB になった）。2 回目からは、増えた分だけを読む
- **鍵は PC から出さない**: Even Terminal の合言葉は `~/.even-terminal/config.json` から、GitHub の鍵は `gh auth token` から、PC の中で読む
- **合言葉**: PC の外からは、合言葉（`~/.g2remote/pc-token`）がないと答えない。`npm run dev` で出る URL に `?pc=<合言葉>` が付いているので、その URL を QR にして読むと、Hub アプリが覚える。PC の中（シミュレーター）からは合言葉なしで読める
- **外への問い合わせを絞る**: 記事の本文は、フィードに載っていた URL だけ読む。GitHub は読むだけ

| 道 | 中身 |
|---|---|
| `GET /api/news/feeds` | フィードの一覧 |
| `GET /api/news/feeds/:id` | 記事の一覧（10 分ためておく） |
| `GET /api/news/article?url=` | 記事の本文（Readability で取り出す） |
| `GET /api/github/repos?kind=mine\|starred` | リポジトリの一覧 |
| `GET /api/github/tree?repo=&path=` | フォルダの中身（フォルダが先） |
| `GET /api/github/file?repo=&path=` | ファイルの中身（400 KB まで。バイナリは読まない） |
| `GET /api/claude/sessions` | セッションの一覧と、Even Terminal での状態（承認待ちなど） |
| `GET /api/claude/sessions/:id?after=<件数>` | 会話（`after` から先だけ）と、いまの状態 |
| `POST /api/claude/sessions/:id/permission` | 承認（`{"decision":"allow\|allowAlways\|deny"}`） |
| `POST /api/claude/sessions/:id/question` | 質問への答え |
| `POST /api/claude/sessions/:id/interrupt` | 中断 |

環境変数で変えられるもの: `G2_PC_TOKEN`（合言葉）、`G2_ET_URL`・`G2_ET_TOKEN`（Even Terminal のつなぎ先）、`CLAUDE_CONFIG_DIR`（会話の記録の場所。Claude Code と同じ）。

## 通知（LINE・Google Maps の道案内）

ブリッジがスマホの通知を受け取り、G2 のアプリが 2 秒ごとに読む。いまは使っていないが、残してある（メニューの下の方）。

| 道案内が一番下に出たメニュー | 通知の一覧 | 通知 1 件 | 道案内 |
|---|---|---|---|
| ![メニュー](docs/images/glasses-menu.png) | ![通知の一覧](docs/images/glasses-notes.png) | ![通知 1 件](docs/images/glasses-note.png) | ![道案内](docs/images/glasses-nav.png) |

（エミュレーターのブリッジに adb で出したテストの通知。メニューは、通知が一番上だったころのもの）

| メニュー | 中身 |
|---|---|
| 通知（件数） | LINE の通知の一覧（新しい順に 20 件まで）。決定すると、その通知を折り返して読める（長いときはページ送り） |
| 道案内 | Google Maps のナビ中に出る通知（「200 m」「○○通りを右折」など）。開いている間も、案内が変わると書き換わる。ナビ中は、メニューの一番下の行にも出る |

### 使えるようにする（1 回だけ）

1. スマホのブリッジの画面で「通知へのアクセスを許可する」を押し、「G2 Watch リモコン」を許可する
2. 同じ画面の「G2 アプリとの合言葉」の「コピー」を押す
3. Even アプリで G2 のアプリ（スマホ側の画面）を開き、「ブリッジとの合言葉」に貼り付けて「保存」を押す

開発中は、G2 のアプリのページの URL に `?token=<合言葉>` を付けても渡せる（シミュレーターで使う）。

### 決めごと

- 受け取るのは、LINE（`jp.naver.line.android`）と Google Maps（`com.google.android.apps.maps`）のナビ中の通知だけ。adb の `cmd notification post` の通知（シェル）は、確かめる用に「テスト」として受け取る（タグが `nav` で始まると道案内）
- 通知の中身は、スマホの中のメモリにだけ置く（保存も、スマホの外への送信もしない）
- 127.0.0.1 はスマホの中のほかのアプリからも読めるので、`/notifications` は合言葉がないと答えない（合言葉はブリッジが作る 8 文字。紛らわしい文字は使わない）
- LINE の通知は、スマホで消されても残す（G2 であとから読めるように）。道案内は、ナビが終わって通知が消えたら消す
- LINE の会話形式の通知は、直近 5 件のメッセージを「名前: 本文」で並べる。まとめ用の通知（同じ内容の重複）は使わない
- 既読は付かない。返信はできない（音声入力の土台ができてから）

## ブリッジの自動起動

スマホの起動時と、ブリッジのアプリを入れ直したときに、ブリッジを自動で開始する（ブリッジの画面のスイッチでオフにできる）。
フォアグラウンド サービスの種類が specialUse なので、起動時に始めてよい（Android 15 で起動時に始められなくなったのは dataSync・camera・mediaPlayback・phoneCall・mediaProjection・microphone）。

## 動かし方

### 必要なもの

- JDK 21、Android SDK（compileSdk 37）。`android/local.properties` に `sdk.dir` を書く（コミットしない）
- Node.js 22.12 以降
- Even アプリの開発者モード（hub.evenrealities.com に Even アプリと同じアカウントでログインし、Even アプリを再起動すると、Even Hub のタブに「Scan QR」が出る）

### 1. ビルドとテスト

```sh
cd android
./gradlew :protocol:test :phone:testDebugUnitTest :wear:testDebugUnitTest :phone:assembleDebug :wear:assembleDebug

cd ../hub
npm install
npm test
npm run build
```

### 2. スマホにブリッジを入れる

```sh
adb install android/phone/build/outputs/apk/debug/phone-debug.apk
```

アプリを開いて「開始」を押す（通知に「G2 Watch リモコン」が出ている間は動いている）。
画面を消しても止まらないよう、アプリ情報 →「アプリのバッテリー使用量」→「制限なし」にする。

### 3. Watch にアプリを入れる

Pixel Watch の開発者向けオプションで「ワイヤレス デバッグ」をオンにして、PC とペアリングしてから入れる。

```sh
adb pair <Watch のアドレス>:<ペア設定用のポート>
adb connect <Watch のアドレス>:<ポート>
adb -s <Watch のアドレス>:<ポート> install android/wear/build/outputs/apk/debug/wear-debug.apk
```

### 4. Hub アプリを G2 で開く（開発サーバー）

```sh
cd hub
npm run dev
```

起動すると、Even アプリで読む URL（PC の Tailscale のアドレスと、PC 側の API の合言葉 `?pc=` 付き）と、その QR を出すコマンドが表示される。

```sh
npm run qr -- --url "http://<PC の Tailscale のアドレス>:5173/?pc=<合言葉>" --external --scale 12
```

Even アプリの Even Hub のタブで「Scan QR」を押して、表示された QR を読む。スマホの Tailscale もつないでおく（家の外でも使える）。
合言葉は 1 回読めば Hub アプリが覚える。合言葉を変えたいときは `~/.g2remote/pc-token` を消して `npm run dev` し直し、QR を読み直す。

### 5. Claude Code を Watch から承認できるようにする

```sh
npm install -g @evenrealities/even-terminal
even-terminal --tailscale        # Even Terminal を動かす（PC 側の API は 127.0.0.1 から読む）
even-terminal claude             # 承認したいセッションは、claude の代わりにこれで始める
```

- PC 側の API は、Even Terminal の合言葉を `~/.even-terminal/config.json` から読む（環境変数 `G2_ET_TOKEN` でも渡せる）
- `--expose`（Tailscale の外に出す）と `--dangerously-skip-permissions` は使わない。承認の手前の守りは、Claude Code の `deny` の設定で持つ
- Even Terminal が動いていなくても、会話は読める（承認などはできない）

開発サーバーなしで使うときは、`npm run pack` で `.ehpk` を作り、Even Hub に上げてベータ版として自分に配る（`evenhub create` / `evenhub promote --to beta` / `evenhub testers add`）。

### PC だけで Hub アプリを確かめる（シミュレーター）

Even の公式シミュレーターで、G2 の画面と R1 の操作を再現できる。
スマホ（またはエミュレーター）のブリッジに `adb forward` でつなぐと、ブリッジの「テスト入力」から Hub アプリまでを PC で確かめられる。

```sh
adb forward tcp:8787 tcp:8787   # PC の 127.0.0.1:8787 → スマホのブリッジ
cd hub
npm run dev
npm run sim                      # 自動操作の口: http://127.0.0.1:9898
curl -X POST -H 'Content-Type: application/json' -d '{"action":"down"}' http://127.0.0.1:9898/api/input
curl http://127.0.0.1:9898/api/screenshot/glasses -o glasses.png
```

Claude Code の画面を、本物の会話を出さずに確かめるときは、作り物の会話と偽の Even Terminal（承認を 1 件待っている）を使う。

```sh
cd hub
node scripts/demo-claude.mjs <作業用のフォルダ>   # 偽の Even Terminal（127.0.0.1:3499）。動かしたままにする
# 別の窓で
CLAUDE_CONFIG_DIR=<作業用のフォルダ> G2_ET_URL=http://127.0.0.1:3499 G2_ET_TOKEN=demo npm run dev
npm run sim
```

## ブリッジの HTTP

待ち受けは 127.0.0.1 だけ（スマホの外からは届かない）。答えには `Access-Control-Allow-Origin: *` を付ける（Hub アプリは別のオリジンから読むため）。

Hub アプリからは **`http://localhost:8787`** で読む。Even アプリ（2.5.0）では、同じブリッジでも `http://127.0.0.1:8787` は通信ごと止められ、`localhost` は通った（2026-12-08、Pixel 9a で確かめた）。

| 道 | 中身 |
|---|---|
| `GET /events?after=<番号>&wait=<ミリ秒>` | `after` より新しい操作を返す。なければ最大 `wait`（上限 25 秒）待つ。`after=-1` は「今の番号だけ」 |
| `GET /health` | `{"ok":true}` |
| `GET /notifications?token=<合言葉>` | 受け取った通知（`version`・`messages`・`navigation`）。合言葉が違えば 401 |

```json
{"next":2,"events":[{"seq":2,"input":"tap","origin":"watch","sentAt":1765170000000,"receivedAt":1765170000120}]}
```

- 3 秒より古い操作は渡さない（スマホが止まっていた間の操作を、あとからまとめて実行しないため）
- ブリッジが起動し直して番号が戻ったときは、今の番号を返して合わせ直す

## エミュレーターとシミュレーターで確かめたこと（2026-12-08）

| 項目 | 方法 | 結果 |
|---|---|---|
| ブリッジのロングポーリング | スマホのエミュレーター（API 36）＋ `adb forward` ＋ curl | 操作を押すとすぐ返る。待ち時間を過ぎると空で返る。3 秒より古い操作は返らない |
| ブリッジ → Hub アプリ → G2 の画面 | エミュレーターのブリッジ＋公式シミュレーター 0.9.5 | テスト入力でメニューが動く。シミュレーターの操作（R1 相当）でも同じように動く |
| Watch からの終了の防止 | 同上 | 一番上の画面で、テスト入力のダブルタップでは終了せず、案内が出る |
| ダブルピンチ・手首の回転 | Wear OS 7.1 のエミュレーター（`IWearGestureService gesture DoublePinch` / `WristTurn`） | それぞれ「タップ」「戻る」が送られる。手首の回転のあともアプリは前面のまま |
| リューズ | 同上（`input rotaryencoder scroll`） | 「上」「下」が送られる |
| 丸い画面の見た目 | Wear OS の大きい丸型 | ボタンと文字が収まる |
| 単体テスト | Gradle / Vitest | Android 15 件、Hub アプリ 17 件が通る |

Wear OS 7.0 のエミュレーターには、ジェスチャーを試す仕組み（`IWearGestureService`）がなかった。7.1 にはある。

### 2026-12-09（通知・自動起動）

| 項目 | 方法 | 結果 |
|---|---|---|
| 通知の受け取り | スマホのエミュレーター（API 36）で「通知へのアクセス」を adb で許可（`cmd notification allow_listener`）し、`cmd notification post` でテストの通知を出す | 受け取れる。日本語も崩れない |
| 合言葉 | `adb forward` ＋ curl で `/notifications` を読む | 合言葉なし・違う合言葉は 401。合う合言葉で通知が返る |
| G2 の画面 | 公式シミュレーターで、URL に `?token=` を付けて開く | 通知の一覧、通知 1 件（折り返し）、道案内が出る。道案内の通知を 200 m → 100 m に変えると、開いたまま書き換わる |
| 自動起動 | ブリッジを入れ直す／エミュレーターを電源を切ってから起動し直す | どちらも、ブリッジが自動で始まり、`/health` に答える |
| 単体テスト | Gradle / Vitest | Android 28 件、Hub アプリ 40 件が通る |

### 2026-12-11（Claude Code・ニュース・GitHub）

| 項目 | 方法 | 結果 |
|---|---|---|
| ニュース | 本物のフィード 4 つ | どれも記事の一覧が読める。Zenn・Qiita・Publickey の記事は本文が取り出せる（スライドの埋め込みだけの記事は、ほとんど取り出せない） |
| GitHub | 本物の自分のリポジトリ・スター付き | 一覧・フォルダ・ファイルが読める |
| Claude Code の記録 | この PC の本物の記録（中身はリポジトリに載せない） | 一覧 30 件が 63 ms。92 MB の記録が 1774 件・0.21 MB になり、389 ms。2 回目は 0 ms（増えた分だけ読む） |
| 承認 | 作り物の会話と偽の Even Terminal ＋ 公式シミュレーター | 承認待ち → 「許可する」→ 偽の Even Terminal に `allow` が届き、承認待ちが消えて「許可しました」が出る |
| 読む画面 | 同上 | 最新を読む・指示から選ぶ・最初から読む・記事・コードが 7 行に収まる |
| 単体テスト | Vitest | Hub アプリと PC 側の API で 101 件が通る |

## 実機で確かめたこと（2026-12-08、Pixel Watch 5 / Pixel 9a / G2・R1、Even アプリ 2.5.0）

| 項目 | 結果 |
|---|---|
| QR（開発サーバー）で開いた Hub アプリ → ブリッジ | `localhost` なら届く。`127.0.0.1` は止められる |
| R1 | 動く |
| Watch のボタン → スマホ → G2 | 動く。G2 の最後の行に遅延が出る |
| ダブルピンチ | 動く |
| 手首の回転 | 最初の版では、アプリが閉じた。起動直後に、手首の回転の受け取りが登録されないことがあり、システムの「戻る」に回っていた（`dumpsys IWearGestureService` の記録で確かめた）。受け取りを画面の切り替えで外さないようにし、システムの「戻る」も受けるようにして直した。直したあと、起動直後・続けて 2 回・画面が暗いときのどれでもアプリに届く |
| リューズ | 動く。向きが本人の好みと逆だったので、時計回りを上にした |
| G2 の日本語 | 出る（`Font test`） |
| 手首の回転（直したあと） | アプリが閉じずに、G2 で「戻る」になる。画面が暗いときも動く |
| リューズ（向きを逆にしたあと） | 本人の好みに合った |
| スマホの画面を消してポケットに入れたまま | Watch から G2 のメニューを動かせた |
| 遅延 | G2 の表示は 3289〜3309 ms。ほとんどが Watch とスマホの時計のずれで、実際は 0.1 秒前後（下を参照） |

### 遅延の数字について

G2 に出る遅延は「スマホの時計での受け取り時刻 − Watch の時計での送信時刻」なので、2 つの時計のずれがそのまま入る。
adb で測ると、PC に対して Watch は 2.1〜2.3 秒遅れ、スマホは 0.9〜1.2 秒進んでいた（adb の往復の分、±0.3 秒ほどの誤差がある）。
スマホは Watch より 3.0〜3.4 秒進んでいるので、表示の 3.3 秒から引くと、実際の遅延は 0.1 秒前後になる。
3 回の値がほとんどばらつかない（20 ms の幅）ことも、時計のずれが大部分であることと合う。

```sh
# 端末の時計と PC の時計の差（ms）を測る（-s には adb devices の名前を入れる）
b=$(date +%s%3N); t=$(adb -s <端末> shell 'date +%s%N' | tr -d '
'); a=$(date +%s%3N)
echo $(( t/1000000 - (a+b)/2 ))
```

### 実機で試すときにつまずいたこと

- スマホが Tailscale につながっていないと、QR で開いたまま読み込み中で止まる（QR の URL が PC の Tailscale のアドレスのとき）
- Even アプリの「Scan QR」は、hub.evenrealities.com に Even アプリと同じアカウントでログインし、Even アプリを完全に終了して開き直すと、Even Hub のタブの右上に出る
- 開発サーバーの自動更新でページを読み込み直すと、G2 の最初の画面を作り直せない（作れるのは 1 回だけ）。作れなかったときは、作り直し（`rebuildPageContainer`）に切り替える
- Even アプリの中のページは、外から調べられない（WebView のデバッグが無効）。ブリッジに届かないときは、スマホ側のページに出る診断（cors / no-cors / localhost）で切り分ける

### まだ確かめていないこと

- [ ] 実機の Even アプリから PC 側の API を読めるか（Tailscale・合言葉）
- [ ] 本物の Even Terminal での承認・質問への答え・中断
- [ ] ダブルピンチ・手首の回転が、意図せず反応しないか（手を使っているとき・画面が暗いとき）
- [ ] 長く使ったときの電池（ブリッジのフォアグラウンド サービス、Watch の常時表示）
- [ ] リューズを回す量の感覚（`ROTARY_STEP_PX` = 60px で 1 回）
- [ ] 正確な遅延（時計に頼らない測り方。たとえば、スマホから Watch へ受け取りの知らせを返し、Watch で往復の時間を測る）

## 決めたこと

| 決めたこと | 理由 |
|---|---|
| HTTP はライブラリを使わずに書く | 必要なのはロングポーリングの GET だけ。依存を増やさない |
| 待ち受けの番号は 8787 | 前例の中継アプリ（GPS の 8765、GlassPort の 8770）とぶつからない |
| フォアグラウンド サービスの種類は `specialUse` | 個人で使う前提（Google Play には出さない）。出すときは見直す |
| ブリッジが止まっている間の Watch の操作は捨てる | あとからまとめて実行されると、意図しない操作になる |
| G2 の表示は日本語 | 最初は、内蔵フォントにない文字は消えるため英数字にした。実機で日本語が出ることを確かめてから日本語にした |
| モードをなくし、ジェスチャーは Pixel Watch 本来の意味（ピンチ＝決定、手首＝戻る） | モードで意味が変わると覚えるのが面倒（本人の意見）。手首の回転は疲れるので、たまに使う「戻る」にした |
| 片手での「次へ」は、カーソルの自動送り | Pixel Watch がアプリに渡すジェスチャーは 2 つだけで、シングルピンチは取れない。ピンチの回数で分ける案は、遅れとピンチの回数が増えるのでやめた |
| 自動送りは G2 のアプリ側で動かす | G2 のアプリは、メニューかページかを知っている（ページでは止める）。Watch からは、決まった 5 種類の操作を送るだけにした |
| Watch の画面は 5 分割 | 画面を見ずに、だいたいの位置で押せるように（本人の希望） |
| Hub アプリからは `localhost` で読む | Even アプリが `127.0.0.1` への通信を止めるため |
| Watch のジェスチャーは、画面が暗い間も受け取る | 受け取りを外すと、手首の回転がシステムの「戻る」に回り、アプリが閉じる |
| 1 画面 7 行まで | 文字のコンテナでは、中身が収まっているときだけ、スワイプのたびにイベントが届く |
| Watch のアプリは常時表示に対応 | 手首を上げたら、文字盤に戻らずにそのまま操作するため |
| Watch のアプリは「進行中のアクティビティ」を出す | 本人は Watch を「操作がなければすぐ文字盤に戻る」設定にしている。リモコンだけは前面に残したい |
| 一番上のメニューは Claude Code・ニュース・GitHub | 本人が実際に使うもの。通知・道案内は使わないが、消さずに下に残す（本人の希望） |
| Claude Code の会話は、Even Terminal ではなく記録のファイルから読む | Even Terminal の履歴は直近 10 件まで（`MAX_HISTORY_ITEMS`）。さかのぼれる量に限りがあるのは嫌（本人の意見） |
| ニュース・GitHub・Claude Code は PC の開発サーバーから読む | 記録が大きい（数 MB〜90 MB）ので PC で縮めたい。Hub アプリと同じオリジンなので CORS が要らず、スマホのアプリも入れ直さなくてよい |
| 長い文は行で位置を持つ（ページ番号ではなく） | 「指示から選ぶ」で、選んだ指示を画面の一番上から出すため |
| 通訳は作らない | 公式の Translate を使う |

## 次にやること

- Claude Code・ニュース・GitHub を実機で確かめる（Tailscale 経由で PC 側の API が読めるか、本物の Even Terminal で承認できるか）
- 自動起動と、自動送りの設定が覚えられているかを、実機で確かめる
- 音声入力の土台（G2 のマイク → スマホで文字に）。そのあと、Claude Code への指示、検索（作る前に本人に聞く）

## 参考

- [Even Hub の開発者向け資料](https://hub.evenrealities.com/docs/build/device-apis)（入力のイベント、ネットワーク、裏に回ったときの動き）
- [@evenrealities/even_hub_sdk](https://www.npmjs.com/package/@evenrealities/even_hub_sdk)（0.0.16）
- [One-handed gestures with Compose（Wear OS）](https://developer.android.com/training/wearables/compose/one-handed-gestures)
- [g2_macrodroid](https://github.com/gpsnmeajp/g2_macrodroid)・[GlassPort](https://github.com/MrDorachan/GlassPort)・[takemotions-gps-bridge](https://github.com/r-tkbyc/takemotions-gps-bridge)（127.0.0.1 でスマホのアプリと受け渡す前例）
