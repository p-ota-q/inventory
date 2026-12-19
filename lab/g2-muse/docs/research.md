# Meta の Muse の API を調べた結果

G2 から Muse を呼ぶ前に、Meta Model API の公式資料（一次資料）を読んでまとめた。
読んだのは 2026-12-19 で、資料の最終更新は 2026-12-17 前後。
数字や対応は変わりうるので、作る前・公開する前に読み直す。

## まとめ

- **日本から使える見込み**: Meta の地域の規約で、日本は禁止の地域に入っていない。
  ただし規約は「Meta が有効にした地域だけ」と書くだけで、国の一覧はない。
  確実なのは、実際に dev.meta.ai に登録してキーが作れるかを試すこと
- **使うモデル**: 文字起こしは Muse Voice Transcribe、答えは Muse Spark 1.3。
  話して話し返す Muse Realtime Voice もあり、日本語に対応している
- **SDK**: Meta 専用の SDK はない。
  OpenAI・Anthropic の SDK か、HTTP・WebSocket をそのまま使う
- **認証**: キー（`LLM_` で始まる）を Bearer で送る。
  音声の WebSocket は、最初のフレームにキーを入れる
- **キーの置き場所**: 公式に「ブラウザやアプリに入れず、自分のサーバーで中継する」と書かれている
- **料金**: 従量課金（ドル建て・カード払い）。
  無料枠の記載は見つからなかった
- **年齢**: 使う人も、作ったアプリの利用者も 18 歳以上

## 1. 使えるモデル

G2 で使えそうなものだけを挙げる。

| モデル | ID | 使いどころ |
|---|---|---|
| Muse Spark | `muse-spark-1.3` | 答えを作る |
| Muse Ember | `muse-ember-1.1` | 安く速く答える |
| Muse Voice Transcribe | `muse-voice-transcribe-1.0` | 声を文字に |
| Muse Realtime Voice | `muse-realtime-voice-1.0` | 声で話し返す |

- Muse Spark 1.3 は、資料が新しい用途にすすめる版
- Muse Spark 1.3 は音声の入力も受けるが、資料に「1.3 の音声は十分に対応していない」とある。
  声は Muse Voice Transcribe で文字にしてから渡す
- Muse Ember 1.1 は、Muse Spark より桁違いに安い（下の料金）

## 2. 入口と認証

- **土台の URL**: `https://api.meta.ai/v1`
- **ヘッダー**: `Authorization: Bearer <キー>`
- **形式**: Chat Completions（OpenAI 互換）・Responses・Messages（Anthropic 互換）の 3 つ。
  モデル・料金はどれでも同じ
- **キーの形**: `LLM_` ＋ 数字の ID ＋ 秘密の部分
- **キーの作り方**: dev.meta.ai の API keys のタブで作る。
  作ったときに 1 回だけ表示される

音声の WebSocket は、HTTP のヘッダーではなく最初の JSON フレームにキーを入れる。
入れ方が 2 つで違うので気をつける。

- **Muse Voice Transcribe**: `authorization.accessToken` に `Bearer ` を付けて入れる
- **Muse Realtime Voice**: `authorization.access_token` に、`Bearer ` を付けずに入れる

## 3. SDK

Meta 専用の SDK はない。
資料は「OpenAI の SDK・Anthropic の SDK・OpenAI 互換のクライアント（LangChain・LiteLLM など）で使える」としている。
どの SDK も `MODEL_API_KEY` を自分では読まないので、キーを明示して渡す。

音声（WebSocket）の SDK はない。
資料の例は、Python の `websockets` で直接つないでいる。
この試作も、Node の `ws` で直接つなぐ。

## 4. 声の扱い

### Muse Voice Transcribe

声を文字にするだけのモデル。

- **入口**: `wss://api.meta.ai/v1/asr/realtime`（流しながら）と `POST /v1/asr/transcribe`（録音したもの）
- **音の形式**: 16 bit・モノラルの PCM で、24 kHz か 16 kHz。
  16 kHz はサーバー側で 24 kHz にそろえてくれる
- **送り方**: 音はバイナリのフレームで、実時間の速さで送る。
  速すぎても遅すぎても切られる（`1008`）
- **区切り**: `PUSH_TO_TALK` は、こちらが `endStream` で区切る。
  `ENDPOINTING` は、モデルが話の切れ目を見つける
- **途中経過**: 話している間も文字が届く（`transcript` の `final: false`）
- **言語**: 25 言語。
  日本語を含み、`languageBias` で日本語に寄せられる
- **上限**: 同時に 256 本、1 時間に 16,000 本まで

G2 のマイクの音は 16 kHz・16 bit・0.1 秒ごと（Even Hub のシミュレーターの資料）。
そのまま `PCM_16KHZ` で送れる。

### Muse Realtime Voice

声で話しかけると、声で話し返すモデル（2026-12-17 に公開）。

- **入口**: `wss://api.meta.ai/v1/voice/realtime`
- **言語**: 11 言語。
  日本語を含み、日本語の声が 11 種類ある（`andes`・`spring` など）
- **音の形式**: 24 kHz・16 bit の PCM を base64 にして、JSON のイベントで送る
- **返事**: 必ず声と、その文字起こし。
  文字だけの返事はない
- **調べものや操作**: 自分の仕組みか Muse のモデルに任せる（delegation）。
  任せないと、天気のような今の情報を作り話で答えることがある
- **上限**: 1 回の接続は 60 分まで。
  2 分ほど何も送らないと切れるので、黙っている間も無音を送り続ける
- **キー**: 公式に「キーを持つのは自分のサーバー。利用者の端末は中継を通す」とある。
  LiveKit・Pipecat を中継に使う例もある

## 5. 料金

従量課金で、最低額・前払いはない。
キーで使う Model API は Standard mode だけで、送った中身は Meta の学習に使われない。

| 使うもの | 単位 | 料金 |
|---|---|---|
| Muse Spark の入力 | 100 万トークン | $1.25 |
| Muse Spark の出力 | 100 万トークン | $4.25 |
| Muse Ember 1.1 の入力 | 100 万トークン | $0.07 |
| Muse Ember 1.1 の出力 | 100 万トークン | $0.35 |
| Muse Voice Transcribe | 1 時間 | $0.18 |
| Muse Realtime Voice | 1 分 | $0.02 |
| Web 検索 | 1,000 回 | $2.50 |

- Muse Realtime Voice は、話していない時間もつながっている間はかかる
- 支払いはカード。
  個人は、事業者名の代わりに本名と住所を入れる
- 使った額が一定に達するか、毎月 1 日に請求される
- 使いすぎの知らせ（spend limit alert）を設定できる

1 回の問いかけ（10 秒話し、200 字ほどの答え）の見積もり。

| 部分 | 見積もり |
|---|---|
| 文字起こし 10 秒 | 約 $0.0005 |
| Muse Spark | 約 $0.003 |
| 合計 | 約 $0.004（1 円弱） |

Muse Spark の分は、入力 600・出力 600 トークン（考える分を含む）として出した。
同じことを Muse Realtime Voice で 1 分話すと $0.02 になる。

## 6. 規約で気をつけること

Model API の利用規約と、地域の規約から、この試作と公開に関わる所だけを抜き出す。

- **禁止の地域**: 中国（香港・マカオを含む）・ロシア・北朝鮮など。
  日本は入っていない。
  公開するなら、この地域の利用者に使わせない
- **18 歳以上**: 作った人も利用者も。
  18 歳未満向けのアプリは作れない
- **転売・素通しの中継は禁止**: キーで Meta のモデルをそのまま他人に使わせる「API の中継・プロキシ」は禁止。
  利用者に使わせてよいのは、自分のアプリの機能として
- **AI の表示**: 法律が AI の表示を求める所では、作った側が表示する
- **商用の前提**: 規約は「商用の利用を前提とする」と書く。
  個人の試作は開発者としての利用だが、公開の前に読み直す

この試作の中継サーバーは、指示・モデル・上限をサーバーが決め、端末からは「話す・止める」しか送れない。
素通しの中継にならないようにしている（[設計](design.md)）。

## 7. 止まる点

作る前に止まる点は見つからなかった。
次の 2 つは、本人が登録してみないとわからない。

- dev.meta.ai に日本から登録でき、キーが作れるか
- 日本のカードで支払いを設定できるか

## 読んだ資料

- [Meta Model API のドキュメント（目次）](https://dev.meta.ai/llms.txt)
- [認証（Authentication）](https://dev.meta.ai/docs/authentication)
- [料金と上限（Pricing and rate limits）](https://dev.meta.ai/docs/pricing-rate-limits)
- [Muse Spark](https://dev.meta.ai/docs/muse-spark)
- [Muse Voice Transcribe（Speech to text）](https://dev.meta.ai/docs/speech-to-text)
- [Muse Voice Transcribe の realtime の API](https://dev.meta.ai/docs/api-reference/voice/realtime)
- [Muse Realtime Voice（Speech to speech）](https://dev.meta.ai/docs/muse-realtime-voice)
- [SDK とライブラリ](https://dev.meta.ai/docs/sdks)
- [使える国と地域（ヘルプ）](https://dev.meta.ai/help/accounts-and-login/supported-countries)
- [地域の規約（Geographic Use Policy）](https://dev.meta.ai/legal/geographic-use-policy)
- [利用規約（Terms of Service）](https://dev.meta.ai/legal/terms-of-service)
- [支払いの設定（ヘルプ）](https://dev.meta.ai/help/billing/set-up-billing)
- [Even Hub の SDK（npm）](https://www.npmjs.com/package/@evenrealities/even_hub_sdk)
- [Even Hub のシミュレーター（npm）](https://www.npmjs.com/package/@evenrealities/evenhub-simulator)
