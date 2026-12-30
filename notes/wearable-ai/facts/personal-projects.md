# 個人開発の事例

> - **結論**: 公式アプリと同じ会話を使えて、サーバーも要らない事例は、スマホの中で完結する 2 つだけだった。
> - **読むとき**: G2 やウォッチと AI をつなぐ仕組みを、自分で作る前や選ぶ前。
> - **判断ガイド**: [PC・デバイス](../../../guides/devices.md)

> **事実（出典つき）**。
> README と記事に書かれている内容。
> 手元では動かしていない。
> 調べた日: 2026-12-30

## まとめ

会話の共有のしかたは、5 つに分かれる。

| 方式 | 公式アプリと同じ会話 | 動かし続けるもの |
|---|---|---|
| スマホの通知を使う | はい | スマホのアプリ |
| スマホの中で Web 版を操作する | はい | スマホのアプリ |
| PC の Claude Code につなぐ | はい（Claude Code） | 自分の PC |
| MCP や Gadget でつなぐ | はい | 中継サーバーか機器 |
| API キーで自作する | いいえ | なし〜サーバー |

## 1. スマホの通知を使う

### claude-duet-watch

[danmano411/claude-duet-watch](https://github.com/danmano411/claude-duet-watch)（Wear OS、MIT ライセンス、更新 2026-12-28）。
調べた中で、Claude Duet の会話をそのままウォッチで使える唯一の実例。

- **会話の共有**: スマホ側のアプリが Duet の通知を読んでウォッチに渡す。
  話した文は、通知の返信ボタンで Duet に送る
- **声**: ウォッチで話すと文字になる。
  返事は画面で読むか、読み上げで聞く
- **サーバー**: なし。
  スマホのアプリがネットにつなぐのは更新の確認だけで、ウォッチのアプリはネットに出ない
- **費用**: Duet のプランのほかに、API の料金などの記載はない

README と[通知の調査メモ](https://github.com/danmano411/claude-duet-watch/blob/main/docs/duet-rich-output.md)にある制限:

- **スマホがロック中だと送れない**: Duet が返信を断るので、ロックを解くまで待つ
- **長い返事は途中まで**: 通知に入るのは約 170 字まで。
  短く答えるよう Duet に頼んで補う
- **通知が 1 つもないと送れない**: 再起動のあとなどは、先にスマホの Duet で 1 回送る
- **Duet をスマホで開いている間は通知が出ない**
- **送信前の確認が要る下書き**は、通知に出ない
- **確かめた機種**は Galaxy Watch7 と Redmagic 10 Pro だけ。
  Pixel Watch の記載はない
- Duet のアプリの作りが変わると、動かなくなることがある

## 2. スマホの中で Web 版を操作する

### g2-chatgpt-relay

[gugupig/g2-chatgpt-relay](https://github.com/gugupig/g2-chatgpt-relay)（G2、Android 専用、更新 2026-11-16）。

- **会話の共有**: スマホの中のブラウザーで chatgpt.com を開き、スクリプトで操作する。
  話した内容は、ChatGPT のふつうの履歴に残る
- **声**: G2 のマイクの音を、ChatGPT の音声入力に流す。
  返事は G2 に文字で出る
- **サーバー**: 外部にはなし。
  G2 のアプリとは、スマホの中の `127.0.0.1` で通信する
- **注意**: 作者自身が、OpenAI の規約に触れ、アカウントが止まるおそれがあると書いている

## 3. PC の Claude Code につなぐ

会話の実体は、PC で動く Claude Code のセッション。
どれも、PC をつけたままにして、外からは Tailscale などでつなぐ。

### G2 の事例

- [GlanceCode](https://github.com/sousyllc/glancecode): PC・スマホ・G2 が同じ 1 つのセッションを見る。
  長押しで話し、文字起こしは PC の whisper.cpp がする
- [Claude Remote](https://github.com/ThatCrispyToast/g2-claude-remote): Remote Control のセッションを G2 で開く。
  bridge を自分のマシンで動かす
- [cc-g2](https://github.com/wmoto-ai/cc-g2): 承認・拒否と、声の短い返事に絞る。
  作者は[長文を読むのには向かない](https://zenn.dev/wmoto_ai/articles/claude-code-even-g2-glasses)と書いている
- [xangi-even-g2](https://github.com/karaage0703/xangi-even-g2): 自作のアシスタントに、G2 から 3 通りの方法でつなぐ。
  作者は[普通に PC やスマホを使うのがよい](https://zenn.dev/karaage0703/articles/2d61434fceb867)とも書いている
- [Even Terminal](https://www.npmjs.com/package/@evenrealities/even-terminal): 個人開発ではなく、Even Realities の公式。
  `--resume` でセッションの続きを G2 と PC の両方で開ける

### Wear OS の事例

- [ClaudeWear](https://github.com/The3DFella/ClaudeWear): デスクトップ版の Claude Code の会話に、ウォッチから声で返事する。
  PC の bridge に直接つなぐ
- [Agent Watch](https://github.com/gabrielmarcano/agent-watch): 承認と質問への返事が中心。
  Pixel Watch 2 で毎日使われているが、中継サーバー（VPS）が要る

## 4. MCP や Gadget でつなぐ

- [Dots Lens for G2](https://github.com/keenranger/dot-cloud-g2): ChatGPT の Dot に、MCP で G2 をつなぐ。
  中継サーバーは作者が動かしているので、質問と返事の文が作者のサーバーを通る。
  Dot の返事が実機の G2 に届くことは、まだ確かめられていない
- [Dots Bridge Kit](https://github.com/Corvelis/dots-bridge-kit): Mac の Chrome で開いた Dot につなぐ。
  Mac を起動したままにする
- [Muse G2](https://github.com/TheSethRose/muse-g2): Muse Gadget SDK を使う。
  つけたままの Linux マシンが要る。
  G2 の会話は、スマホのメインの会話とは別の side chat に入る
- [EvenG2-Muse-Hub-M5](https://github.com/GOB52/EvenG2-Muse-Hub-M5): 小さな M5Stack を中継役にし、PC もサーバーも使わない。
  既定では Muse のメインの会話に入る

Muse の 2 つは、公式の G2 対応より前からある作り方。
今は[公式の対応](official-support.md#muse-の今の状況)で足りることが多い。

## 5. API キーで自作する

仕組みは単純だが、Claude アプリや Duet の会話・記憶とはつながらない。
API の料金も、プランとは別にかかる。

- [Pixel Claude](https://github.com/garrett-reynolds/pixel-claude): Pixel Watch 2 から Claude API に直接つなぐ。
  サーバーなし。
  作者は API の支出に月 10 ドルの上限をかけている
- [Claude for Wear OS](https://github.com/Vynnsounet/Claude-WearOS): ウォッチだけで動く。
  声とキーボードで話せる
- [Duet（rickndanger-ctrl）](https://github.com/rickndanger-ctrl/duet): G2 で声の会話を続ける。
  名前は似ているが、Anthropic の Claude Duet とは別物。
  自分のサーバーが要り、会話は 30 分だけ覚える
- [wear-agent-port](https://github.com/Slorks/wear-agent-port): 自分のエージェント用の Wear OS アプリを作る、Claude Code のスキル

## 声の入力と返事の出し方

| 入口 | 文字起こし | 返事 |
|---|---|---|
| Even AI（Hey Even） | Even の側 | G2 に文字 |
| Even Hub の自作アプリ | 自分で用意する | G2 に文字 |
| ウォッチの音声入力 | ウォッチの側 | 画面か読み上げ |

- G2 にはスピーカーがないので、返事は文字で出る
- Even Hub の自作アプリでは、whisper.cpp を自分で動かすか、Soniox・Groq・Deepgram などの API を使う例が多い
- 自作アプリが動くのは、[G2 で開いている間だけ](https://github.com/sousyllc/glancecode#limitations)

## ほかの事例を探すとき

[Awesome Even Realities G2](https://github.com/pangoleen/awesome-even-realities-g2) に、公開された G2 のアプリが分野ごとに並んでいる。
