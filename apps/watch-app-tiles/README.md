# watch-app-tiles

> - **結論**: 1 枚のタイルに 4〜7 個のアプリを並べ、通信も権限もなしで、タップで開ける。
> - **読むとき**: Pixel Watch でよく使うアプリをすぐ開きたいときや、時計に入れる手順を見るとき。
> - **判断ガイド**: [PC・デバイス](../../guides/devices.md)

Pixel Watch（Wear OS）で、よく使うアプリを 1 枚のタイルに並べるアプリです。
文字盤から横にスワイプしてタイルを出し、アイコンをタップするとアプリが開きます。
標準のタイルでは 1 つずつスクロールしないと目当てのアプリに届かないので、作りました。

![タイル](docs/images/tile.png)

## まとめ

- **1 枚に 5 個**: 3 個と 2 個の 2 行に並べる。
  1 枚に並べる数は 4・5・6・7 個から選べ、7 個は 2・3・2 の 3 行になる
- **タイルは 3 枚まで**: 1 枚に入りきらない分は、2 枚目・3 枚目に続く
- **アプリは時計で選ぶ**: インストール済みのアプリの一覧から選び、並び替える
- **広告・通信・権限なし**: インターネットにつながず、権限も求めない
- **入れ方**: Wi-Fi のワイヤレス デバッグで、PC から時計に入れる（[時計に入れる](#時計に入れる)）。
  PC の代わりに、スマホの Termux の adb からも入れられる（[今の状態と配り方のメモ](docs/status-and-distribution.md)）
- **確かめた範囲**: エミュレーター（Wear OS 7.1）で確かめた。
  実機でも、CI の APK を入れて動くのを確かめた（[今の状態と配り方のメモ](docs/status-and-distribution.md)）

## 画面

時計のアプリ一覧の「アプリタイル」が、設定の画面です。
選んだアプリは、タイルごとに分けて表示されます。

| 設定 | アプリを選ぶ | 並び替え |
|---|---|---|
| ![設定](docs/images/settings.png) | ![アプリを選ぶ](docs/images/picker.png) | ![並び替え](docs/images/edit.png) |

並べるアプリがないタイルには、案内と設定へのボタンを出します。
下は、小さい画面での 3 枚目の例です。

![空のタイル](docs/images/tile-empty.png)

## 使い方

1. 時計で「アプリタイル」を開き、「アプリを選ぶ」から並べるアプリを選ぶ
2. 文字盤を横にスワイプしてタイルを出し、タイルを長押しする
3. 「＋」から「よく使うアプリ 1」を選んで足す
4. 1 枚に入りきらないときは、「よく使うアプリ 2」も同じように足す

並び替えは、設定の画面でアプリをタップし、「前へ」「後ろへ」で動かします。
「外す」でタイルから外します。
時計からアプリを消したときは、タイルからもすぐ外れ、後ろのアプリが詰まります。

## 時計に入れる

PC でビルドした APK を、Wi-Fi のワイヤレス デバッグで時計に入れます。
手順は Android Developers の [Wi-Fi 経由で Wear OS をデバッグする](https://developer.android.com/training/wearables/get-started/debug-wifi?hl=ja) に沿っています。
Bluetooth 経由のデバッグは、Wear OS 3 から使えません。

### 用意するもの

- **PC**: JDK 21 と Android SDK（SDK Platform 37.2、Platform-Tools）
- **adb**: 30.0.0 以上（Platform-Tools に入っている）
- **ネットワーク**: PC と時計を同じ Wi-Fi につなぐ

Android Studio は要りません（コマンドラインだけでビルドできます）。

### 1. APK を作る

```bash
cd apps/watch-app-tiles

# SDK の場所を教える（local.properties はコミットしない）
echo "sdk.dir=/path/to/Android/Sdk" > local.properties

./gradlew :app:assembleRelease
```

APK は `app/build/outputs/apk/release/app-release.apk` にできます。
R8 で小さくした版（約 3 MB）で、リポジトリの中の鍵（`app/debug.keystore`）で署名します。
どの PC でビルドしても、消さずに上書きで入れ直せます。

ビルドしない場合は、GitHub Actions の実行の成果物（`watch-app-tiles-apk`）から同じ APK を取れます。

### 2. 開発者向けオプションを出す

1. 時計の「設定」→「システム」→「デバイス情報」→「バージョン」を開く
2. 「ビルド番号」を 7 回タップする

英語の表示では、Settings → System → About → Versions → Build number です。
開発者向けオプションは、自分で無効にするまで残ります。

### 3. ワイヤレス デバッグをオンにする

1. 「設定」→「開発者向けオプション」（Developer options）を開く
2. 「ADB デバッグ」（ADB debugging）をオンにする
3. 「ワイヤレス デバッグ」（Wireless debugging）をオンにする
4. 確かめる画面が出たら、許可する（Allow か Always allow on this network）

かっこの中は、英語の表示の名前です。
日本語の表示の名前は、時計のバージョンで少し違うことがあります。

### 4. PC とペア設定する

ペア設定は、最初の 1 回だけです。

1. 「ワイヤレス デバッグ」の画面で、新しいデバイスのペア設定（Pair new device）を選ぶ
2. 時計に出たペア設定コード・IP アドレス・ポートを控える
3. PC で `adb pair` を実行し、聞かれたらペア設定コードを入れる

```bash
# 時計に出た IP アドレスと、ペア設定のポート
adb pair 192.0.2.10:37199
```

`Successfully paired to ...` と出れば、ペア設定は済んでいます。

### 5. 接続して入れる

1. 「ワイヤレス デバッグ」の画面に出ている、IP アドレスとポートを見る
2. PC で `adb connect` を実行し、`adb devices` に時計が出るのを確かめる
3. APK を入れる

接続のポートは、ペア設定のポートとは別の番号です。
時計の再起動や Wi-Fi の切り替えのあとは、つなぎ直しが要ります。
ポートが変わることもあるので、つなぐたびに時計で確かめます。

```bash
# 接続のポート（ペア設定のポートとは別）
adb connect 192.0.2.10:41833
adb devices

adb -s 192.0.2.10:41833 install -r \
  app/build/outputs/apk/release/app-release.apk
```

つないでいる端末が時計だけなら、`./gradlew :app:installRelease` でもビルドから入れるまでを 1 回でできます。
入れ終わったら、ワイヤレス デバッグはオフにしておくと安心です。

### つながらないとき

- **同じ Wi-Fi か**: 会社や学校の Wi-Fi は、端末どうしの通信を止めていることがある。
  そのときは、PC と時計をスマホのテザリングにそろえて試す
- **adb を起動し直す**: `adb kill-server` のあと `adb start-server` を実行し、もう一度つなぐ
- **時計の側を切り替える**: ワイヤレス デバッグを一度オフにして、オンに戻す
- **ペア設定が切れた**: しばらく（Android の既定では 7 日）つながないと、承認が取り消される。
  そのときは、ペア設定からやり直す

## しくみ

設定の画面で選んだ並びを DataStore に保存し、3 枚のタイルに更新を頼みます。
タイルは保存された並びを読み、自分の受け持ちの分だけアイコンを並べます。

```mermaid
flowchart TB
  A["設定の画面<br/>（Compose）"] -->|並びを保存| B["DataStore"]
  A -->|更新を頼む| C["タイルのサービス<br/>（3 枚分）"]
  B -->|並びを読む| C
  C --> D["タイル<br/>（ProtoLayout）"]
  D -->|タップ| E["PendingIntent"]
  E --> F["選んだアプリ"]
```

```text
app/src/main/kotlin/io/github/otato/apptiles/
├── model/  タイルへの分け方・行の分け方・保存の形
├── data/   設定の保存・アプリの一覧・アイコンの画像
├── tile/   タイルのサービスとレイアウト
└── ui/     時計の設定の画面
```

## 決めたこと

- **タイルは 3 つのサービス**: タイルの枚数は、サービスの数で決まる。
  どれも最初からタイルの一覧に出るので、要る枚数だけ足す
- **アイコンの大きさは画面から計算する**: 丸い画面の縁にかからず、行が主な枠の高さに入る大きさ（40〜60 dp）にする。
  6 個までは、大きい画面（227 dp）で 60 dp、小さい画面（192 dp）で約 52 dp。
  7 個（3 行）は、大きい画面で約 52 dp、小さい画面で約 42 dp
- **7 個は 2・3・2 に並べる**: 丸い画面では真ん中の行がいちばん長くとれるので、3 個の行を真ん中に置く
- **アイコンはタイルに画像で埋め込む**: アプリのアイコンを丸く切り取り、PNG にして渡す。
  画像の登録と版の管理は、Tiles の `Material3TileService` に任せる
- **起動は PendingIntent**: ほかのアプリのランチャーの画面を開く。
  PendingIntent に対応しない古い時計では、`LaunchAction` に切り替える
- **端末の中だけで動く**: 権限はなく、インターネットにもつながない。
  アプリの一覧を読むため、`<queries>` にランチャーの intent だけを書いた
- **アプリが消されたら描き直す**: タイルは更新の間隔を持たないので、`PACKAGE_FULLY_REMOVED` を受けて描き直しを頼む
- **自動バックアップは止めていない**: 新しい時計に移したとき、並びが戻ることを期待している

## 使っているもの

| もの | 版 |
|---|---|
| Kotlin | 2.5.0 |
| Android Gradle Plugin | 9.5.3 |
| Compose for Wear OS（Material 3） | 1.7.2 |
| Tiles | 1.6.2 |
| ProtoLayout | 1.4.2 |
| Navigation 3 | 1.2.2 |
| DataStore | 1.3.0 |

compileSdk は 37.2、minSdk は 30（Wear OS 3）、targetSdk は 36 です。
Compose BOM 2026.12 が compileSdk 37.1 以上を求めるので、SDK Platform 37.2 を入れています。

## 開発

```bash
./gradlew :app:testDebugUnitTest   # ユニットテスト
./gradlew :app:lintDebug           # Lint
./gradlew :app:assembleDebug       # デバッグ版
```

タイルは、adb からも足せます（エミュレーターで試すとき）。

```bash
adb shell am broadcast \
  -a com.google.android.wearable.app.DEBUG_SURFACE \
  --es operation add-tile \
  --ecn component io.github.otato.apptiles/.tile.AppsTile1Service
```

エミュレーターが充電中の画面のままだと、スワイプでタイルに移れません。
`adb shell dumpsys battery unplug` で、電池で動いていることにします。

CI（`.github/workflows/watch-app-tiles.yml`）は、テスト・Lint・ビルドを確かめ、APK を成果物に置きます。

## まだ確かめていないこと

- 実機での細かい見た目（画面の大きさごとのアイコンの並び）
- 時計の言語が日本語のときの、開発者向けオプションの中の名前
- 新しい時計に移したときの、並びの復元
