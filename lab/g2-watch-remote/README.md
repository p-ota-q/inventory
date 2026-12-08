# G2 Watch リモコン（技術検証）

Even Realities G2 の自作 Hub アプリを、Pixel Watch から操作するための最小構成。
R1 リングと同じ 5 種類の操作（タップ・ダブルタップ・上下スワイプ・長押し）を、Watch から送る。

## まとめ

- **作ったもの**: Watch アプリ（`android/wear`）→ スマホのブリッジ（`android/phone`、127.0.0.1 の HTTP）→ Hub アプリ（`hub`）
- **Watch の操作**: ダブルピンチ＝タップ、手首の回転＝戻る（ダブルタップ）、リューズ＝上下。画面のボタンでも送れる
- **Hub アプリ**: R1・テンプル・Watch のどこから来た操作も、同じ処理で扱う。違いは「一番上の画面での終了」だけ（G2 からだけ受け付ける）
- **確かめたこと**（2026-12-08、エミュレーターとシミュレーター）: ブリッジ → Hub アプリ → G2 の画面までの流れ、Wear OS 7.1 でのジェスチャーの受け取り
- **まだのこと**: Watch → スマホの通信（ペアリングしたエミュレーターがないため）と、実機での動き（遅延、スマホの画面を消したときに Hub アプリが問い合わせを続けるか、G2 で日本語が出るか）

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
  G2["G2"]
  R1["R1 リング"]
  W -- "Data Layer（MessageClient）" --> B
  H -- "ロングポーリング<br>GET /events" --> B
  H -- "SDK（Bluetooth）" --> G2
  R1 -- "タップ・スワイプなど" --> H
```

- Watch → スマホは、Wear OS の Data Layer（`MessageClient`）。スマホと Watch のアプリは、`applicationId` と署名の鍵をそろえる（`android/debug.keystore` を共有）
- スマホ → Hub アプリは、Hub アプリからの問い合わせ（ロングポーリング）。Hub アプリは WebView なので、外から押し込めない。ブリッジは新しい操作が届くまで答えを待つ（最大 20 秒）ので、速く届き、問い合わせも少ない

## 操作の対応

| Watch | 画面のボタン | G2 での意味 | R1 での同じ操作 |
|---|---|---|---|
| ダブルピンチ | タップ | タップ（選ぶ） | タップ |
| 手首の回転 | 戻る | ダブルタップ（戻る） | ダブルタップ |
| リューズ | ▲ / ▼ | 上下スワイプ | スワイプ |
| — | 長押し | 長押し | 長押し |

- ジェスチャーは **Wear OS 7 以降で、画面がついていて、このアプリが前面にあるときだけ** 届く（Wear OS の仕様）。Pixel Watch 3 以降が対象
- アプリは常時表示（アンビエント）に対応させてある。画面が暗くなっても文字盤に戻らず、手首を上げればそのまま操作できる
- 手首の回転は、ふつうは「戻る」（アプリを閉じる）。このアプリの中では、G2 の「戻る」として使う

![Watch の画面](docs/images/watch-remote.png)

## Hub アプリの画面（テスト用のメニュー）

| メニュー | 日本語の表示の確認 | Watch からの終了は受け付けない |
|---|---|---|
| ![メニュー](docs/images/glasses-menu.png) | ![Font test](docs/images/glasses-font-test.png) | ![終了の案内](docs/images/glasses-exit-notice.png) |

（画像は Even の公式シミュレーター。実機とはフォントなどが違うことがある）

- 1 行目に、ブリッジにつながっているか（`bridge: OK` / `offline`）を出す
- 最後の行に、最後の操作と出どころ（`R1` / `Temple R` / `Watch` など）と、おおよその遅延を出す
- `Input log` で、直近 5 件の操作を出どころ付きで見られる。R1 と Watch で同じ動きになるかを比べる
- 一番上の画面のダブルタップは、Even の「終了しますか」を出す。この確認は Watch から答えられないので、Watch からのダブルタップでは終了せず、案内だけ出す

## 動かし方

### 必要なもの

- JDK 21、Android SDK（compileSdk 37）。`android/local.properties` に `sdk.dir` を書く（コミットしない）
- Node.js 22.12 以降
- Even アプリの開発者モード（hub.evenrealities.com に Even アプリと同じアカウントでログインし、Even アプリを再起動すると、Even Hub のタブに「Scan QR」が出る）

### 1. ビルドとテスト

```sh
cd android
./gradlew :protocol:test :phone:testDebugUnitTest :phone:assembleDebug :wear:assembleDebug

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
npx evenhub qr --url http://<PC のアドレス>:5173
```

Even アプリの Even Hub のタブで「Scan QR」を押して、表示された QR を読む。
スマホから PC に届けばよいので、PC の Tailscale のアドレスでもよい（家の外でも試せる）。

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

## ブリッジの HTTP

待ち受けは 127.0.0.1 だけ（スマホの外からは届かない）。答えには `Access-Control-Allow-Origin: *` を付ける（Hub アプリは別のオリジンから読むため）。

| 道 | 中身 |
|---|---|
| `GET /events?after=<番号>&wait=<ミリ秒>` | `after` より新しい操作を返す。なければ最大 `wait`（上限 25 秒）待つ。`after=-1` は「今の番号だけ」 |
| `GET /health` | `{"ok":true}` |

```json
{"next":2,"events":[{"seq":2,"input":"tap","origin":"watch","sentAt":1765170000000,"receivedAt":1765170000120}]}
```

- 3 秒より古い操作は渡さない（スマホが止まっていた間の操作を、あとからまとめて実行しないため）
- ブリッジが起動し直して番号が戻ったときは、今の番号を返して合わせ直す

## 確かめたこと（2026-12-08）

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

## 実機で確かめること

- [ ] Watch → スマホ → G2 が届くか。遅延（G2 の最後の行の ms。Watch とスマホの時計のずれの分だけ誤差がある）
- [ ] スマホの画面を消して、ポケットに入れたままでも届くか（ブリッジ画面の「Hub アプリの最終アクセス」が更新され続けるか）
- [ ] Even の公式の資料では、Even アプリが裏に回ると WebView が止まることがあるとされている。止まる場合は、ブリッジの側だけでは解決できない
- [ ] 開発サーバー（QR）で開いたときに、127.0.0.1 への通信が許されるか。前例（[g2_macrodroid](https://github.com/gpsnmeajp/g2_macrodroid)）は、配布の形（`app.json` の whitelist は空）で動いたと報告している
- [ ] G2 で日本語が出るか（`Font test`）。公式の対応言語には日本語がない。シミュレーターでは出た
- [ ] R1 のスワイプの向きと、Watch のリューズの向きが合っているか（合わなければ `wear/.../RemoteScreen.kt` の上下を入れ替える）。回す量の感覚（`ROTARY_STEP_PX` = 60px で 1 回）
- [ ] ダブルピンチが、意図せず反応しないか（手を使っているとき）

## 決めたこと

| 決めたこと | 理由 |
|---|---|
| HTTP はライブラリを使わずに書く | 必要なのはロングポーリングの GET だけ。依存を増やさない |
| 待ち受けの番号は 8787 | 前例の中継アプリ（GPS の 8765、GlassPort の 8770）とぶつからない |
| フォアグラウンド サービスの種類は `specialUse` | 個人で使う前提（Google Play には出さない）。出すときは見直す |
| ブリッジが止まっている間の Watch の操作は捨てる | あとからまとめて実行されると、意図しない操作になる |
| G2 の表示は英数字 | 内蔵フォントにない文字は消える。日本語は実機で確かめてから使う |
| 1 画面 7 行まで | 文字のコンテナでは、中身が収まっているときだけ、スワイプのたびにイベントが届く |
| Watch のアプリは常時表示に対応 | 手首を上げたら、文字盤に戻らずにそのまま操作するため |

## 次にやること

- 実機で上の項目を確かめる
- 届くことがわかったら、自作のランチャー（Claude Code・乗換・LINE の確認などを 1 つにまとめる）に広げる
- Watch のアプリに「進行中のアクティビティ」（Ongoing Activity）を付けて、文字盤から 1 回で戻れるようにする

## 参考

- [Even Hub の開発者向け資料](https://hub.evenrealities.com/docs/build/device-apis)（入力のイベント、ネットワーク、裏に回ったときの動き）
- [@evenrealities/even_hub_sdk](https://www.npmjs.com/package/@evenrealities/even_hub_sdk)（0.0.16）
- [One-handed gestures with Compose（Wear OS）](https://developer.android.com/training/wearables/compose/one-handed-gestures)
- [g2_macrodroid](https://github.com/gpsnmeajp/g2_macrodroid)・[GlassPort](https://github.com/MrDorachan/GlassPort)・[takemotions-gps-bridge](https://github.com/r-tkbyc/takemotions-gps-bridge)（127.0.0.1 でスマホのアプリと受け渡す前例）
