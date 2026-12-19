# G2 Muse（技術検証）

Even Realities G2 で話しかけると、Meta の Muse が文字で答える Even Hub のプラグイン。
Meta のキーはアプリに入れず、自分の管理する中継サーバーにだけ置く。
G2 リモコン（[g2-watch-remote](../g2-watch-remote/README.md)）とは別のアプリ。

## まとめ

- **作ったもの**: G2 のプラグイン（`hub`）と、キーを持つ中継サーバー（`server`）
- **流れ**: G2 のマイク → プラグイン → 中継サーバー → Muse Voice Transcribe（文字に）→ Muse Spark（答え）→ G2 の画面
- **操作**: タップで話し始め、もう一度タップで送る。
  ダブルタップで取りやめ、長押しで新しい話題、上下で答えのページ送り
- **確かめたこと**（2026-12-19）: 単体テスト（中継サーバー 23 件・プラグイン 15 件）と、Even のシミュレーターでの通し。
  シミュレーターのマイク → プラグイン → 中継サーバー → Meta の代わり → G2 の画面、まで動いた
- **まだのこと**: 本物の Meta Model API（キーを取ってから）と、実機の G2 での確認

調べた結果は [docs/research.md](docs/research.md)、設計は [docs/design.md](docs/design.md) にある。

## 構成

```text
lab/g2-muse/
├── docs/
│   ├── research.md   Meta の API の調査（一次資料）
│   └── design.md     キーを置かない構成の設計
├── hub/              Even Hub のプラグイン（TypeScript・Vite）
│   ├── app.json      権限（G2 のマイク・通信先）
│   └── src/
│       ├── app.ts    状態と画面（テストあり）
│       ├── main.ts   SDK とのつなぎ（マイク・入力・描画）
│       └── relay-client.ts
└── server/           中継サーバー（Node・TypeScript）
    ├── src/
    │   ├── protocol.ts  プラグインとのやりとりの決まり
    │   ├── session.ts   1 台の G2 の流れ（テストあり）
    │   ├── asr.ts       Muse Voice Transcribe
    │   └── chat.ts      Muse Spark
    └── scripts/
        ├── new-token.mjs  端末の合言葉を作る
        └── fake-meta.mjs  Meta の代わり（キーなしで試す）
```

## 画面

シミュレーターで撮った G2 の画面（576×288）。

- **待ち**: 「タップして話しかけると、Muse が文字で答えます。」
- **準備中**: マイクを開けてから音が届くまでは「○ マイクを準備しています」
- **聞いている**: 「● 聞いています」と、話している途中の文字
- **答え**: 1 行目に問いかけ、その下に答え。
  長い答えは 5 行ずつのページに分ける

## 使い方

Node 22 以上が要る。

### 1. 中継サーバー

```bash
cd lab/g2-muse/server
npm install
cp .env.example .env
npm run new-token -- my-phone
```

`.env` に、次の 2 つを入れる。

- `MODEL_API_KEY`: dev.meta.ai の API keys で作ったキー
- `DEVICE_TOKENS`: `new-token` が出した「名前:ハッシュ」

```bash
npm run dev
```

TLS（`wss://`）は、前に置くリバースプロキシかトンネルで終える。
声を平文で送らないよう、プラグインは `wss://` にしかつながない（`npm run check-app` で確かめる）。

### 2. プラグイン

```bash
cd lab/g2-muse/hub
npm install
```

`app.json` の `network` の `whitelist` を、中継サーバーのオリジン（例: `https://relay.example.net`）にする。

```bash
VITE_RELAY_URL=wss://relay.example.net/v1/talk npm run pack
```

できた `g2-muse.ehpk` を Even Hub に上げ、自分にベータ版として配る。
Even アプリでプラグインを開き、スマホ側の画面に合言葉を貼って保存する。

### キーなしで試す

Meta の代わり（`fake-meta.mjs`）と、Even のシミュレーターで、通しで動かせる。

```bash
# 端末 1: Meta の代わり
cd lab/g2-muse/server && node scripts/fake-meta.mjs 9100
# 端末 2: 中継サーバー（DEVICE_TOKENS は new-token で作る）
META_API_BASE=http://127.0.0.1:9100/v1 MODEL_API_KEY=dummy \
  DEVICE_TOKENS=sim:<ハッシュ> npm run dev
# 端末 3: プラグインの開発サーバーと、シミュレーター
cd lab/g2-muse/hub && npm run dev
npm run sim  # URL に ?relay=ws://127.0.0.1:8787/v1/talk&token=<合言葉> を足して開く
```

`?relay=` と `?token=` は、開発サーバーで動かすときだけ読む。
ビルドしたもの（`.ehpk`）は読まない。

## テスト

```bash
cd lab/g2-muse/server && npm test && npm run typecheck
cd lab/g2-muse/hub && npm test && npm run typecheck
```

中継サーバーのテストは、Meta の代わりをその場で立てて、次を確かめる。

- 資料どおりの形（`PCM_16KHZ`・`PUSH_TO_TALK`・Bearer のキー）で Meta に送る
- 端末に返す文に、キーが入らない
- 合言葉が違えば、Meta につながずに閉じる

## 実機で確かめること

[設計の「8. 実機で確かめること」](docs/design.md) にまとめた。
主なものは次のとおり。

- `whitelist` に `https://…` を入れて、`wss://` の中継サーバーにつなげるか
- G2 のマイクを開けてから、音が届くまでの時間（シミュレーターでは約 2 秒）
- G2 のマイクで、日本語がどれだけ正しく文字になるか

## 参考

- [Meta Model API のドキュメント](https://dev.meta.ai/docs)
- [@evenrealities/even_hub_sdk](https://www.npmjs.com/package/@evenrealities/even_hub_sdk)（0.0.16）
- [@evenrealities/evenhub-simulator](https://www.npmjs.com/package/@evenrealities/evenhub-simulator)（0.9.5）
