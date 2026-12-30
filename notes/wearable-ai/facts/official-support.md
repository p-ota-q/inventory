# 公式の対応と料金

> - **結論**: G2 と Wear OS の両方に公式で対応しているのは Muse だけ。
>   Claude Duet はどちらにも公式の入口がない。
> - **読むとき**: G2 やウォッチで使う AI を、公式の対応・料金・規約で比べるとき。
> - **判断ガイド**: [PC・デバイス](../../../guides/devices.md)

> **事実（出典つき）**。
> 公式のヘルプ・料金ページ・規約と、報道で確かめたこと。
> 調べた日: 2026-12-30

## まとめ

| サービス | G2 | Wear OS | 無料枠 |
|---|---|---|---|
| Claude Duet | なし | なし | なし（有料プラン） |
| Claude アプリ | なし | なし | あり |
| Muse | あり | あり | あり |
| Gemini | なし | あり | 未確認 |
| ChatGPT（Dots） | なし | なし | なし（有料プラン） |

「なし」は、公式の案内が見つからなかったという意味。
Gemini のウォッチのヘルプには、料金の記述がなかった。

## Even G2 の側の入口

Even アプリ 2.5.0 は、[2026-12-04 に配信](https://totomaga.com/even-g2-muse/)された（個人ブログの記録）。
この版から、「Hey Even」で呼ぶ Even AI の中身を、誰でも切り替えられる。
次の内容は [Even AI のヘルプ](https://support.evenrealities.com/hc/en-us/articles/14274515708559-Even-AI)による。

- **そのまま選べるもの**: Muse・Grok Bot・Hark Pro。
  アプリが開くブラウザーの画面でログインするだけ
- **Custom Agent**: Claude Code や Codex などは、自分で用意した URL とトークンでつなぐ
- **会話の行き先**: 選んだエージェントのメインの会話に入る。
  Even AI の側で会話を作ったり切り替えたりはできない
- **履歴の表示**: Even AI に出るのは、Even AI で話した分だけ。
  スマホや PC で話した分は、Even AI の画面には出ない

Claude と Claude Duet は、そのまま選べるものに入っていない。

### Custom Agent の条件

[Custom Agent の設定ガイド](https://support.evenrealities.com/hc/en-us/articles/18505639031055-Custom-Agent-Setup-Guide)による。

- OpenAI 互換の `GET /v1/models` と `POST /v1/chat/completions` の 2 つを用意する
- 送られてくるのは**最新の 1 文だけ**で、履歴は付かない。
  会話の続きは、受ける側が同じセッションを再開して作る
- URL はスマホから届けばよい。
  `127.0.0.1` はスマホ自身を指す
- 声の文字起こしは Even の側がする

個人開発者の測定では、Even AI は[約 30 秒で待つのをやめる](https://github.com/GOB52/EvenG2-Muse-Hub-M5)。

## Claude

### Claude Duet

[Claude Duet のヘルプ](https://support.claude.com/en/articles/17631495-get-started-with-claude-duet)による。

- **使える所**: iPhone・Android・Mac のアプリと Web。
  ウォッチとスマートグラスの記述はない
- **会話**: メインのスレッドが 1 つあり、どの端末でも続きから話せる。
  話題ごとの channel も作れて、記憶は共有される
- **過去の会話**: Duet の会話と Claude の会話の両方を検索できる
- **Claude Code との関係**: Claude Code のセッションを始めたり、メッセージを送ったりできる
- **料金**: Pro・Max・Ultra・Team プランに含まれ、追加料金はない。
  使った分は、プランの利用上限に数える
- **地域**: 日本は対象に入っている

外から Duet に話しかけるための API は、公式の資料に見つからなかった。

### Claude アプリと Claude Code

- **Apple Watch には公式アプリがある**: [最近の会話を選んで、声で続けられる](https://support.claude.com/en/articles/18637277-use-claude-for-apple-watch)。
  全プランで使える
- **Wear OS にはない**: [Android Authority の記事](https://www.androidauthority.com/claude-apple-watch-3742134/)も、Wear OS 版はないと書いている
- **Remote Control**: Claude Code のセッションを、[スマホや Web から続ける公式の機能](https://code.claude.com/docs/en/remote-control)。
  PC の電源と `claude` のプロセスは、動いたままにしておく
- **カスタムコネクター**: 自作の MCP サーバーを Claude につなげる。
  サーバーは[インターネットに公開しておく必要がある](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)

## Muse の今の状況

「G2 から使うには中継サーバーが要り、無料枠もない」という以前の理解は、今は当てはまらない。

| 項目 | 今の状況 | 始まった日 |
|---|---|---|
| 日本での提供 | あり | 2026-10-23 |
| Wear OS のアプリ | あり | 2026-11-10 ごろ |
| G2 からの利用 | Even アプリで選ぶ | 2026-12-04 |
| 日本のボイスモード | あり | 2026-12-18 |

- **日本での提供**: [多くの基本的な機能は無料](https://about.fb.com/ja/news/2026/10/muse-personal-ai-agent-launches-in-japan/)と発表されている
- **無料枠**: [利用上限つきで無料](https://www.meta.com/help/superintelligence/1331373868832401/)。
  上限に達したら、枠が戻るのを待つか、有料プランにする
- **無料枠の大きさ**: 公式のヘルプに数字がない。
  報道やブログの数字は食い違っている
- **有料プラン**: [Power が月 20 ドル、Maximum が月 100 ドル](https://www.meta.com/help/subscriptions/1021145227643680/)（検索結果の抜粋で確認。日本円の価格は未確認）
- **Wear OS**: Meta の[日本語の発表](https://about.fb.com/ja/news/2026/12/introducing-muse-ai-voice-expressive-avatars/)に、Wear OS のウォッチからタスクを頼み、進み具合を見られるとある
- **会話の続き**: G2 で話した分は、Muse のメインの会話に入る（上の Even AI のヘルプ）。
  ウォッチで話した分が同じ会話に入るかを、はっきり書いた公式の説明は見つからなかった

### 無料枠がないのは API のほう

開発者向けの Meta Model API は[従量課金](https://dev.meta.ai/docs/pricing)で、料金ページに無料枠の記載がない。
Muse アプリの無料枠とは別のもの。

| モデル | 入力（100 万トークン） | 出力（100 万トークン） |
|---|---|---|
| Muse Ember 1.1 | 0.07 ドル | 0.35 ドル |
| Muse Spark 1.3 | 1.25 ドル | 4.25 ドル |

API で作ったアプリの会話は、Muse アプリの会話とは別になる。

## Gemini

- **Wear OS**: 公式に使える。
  [Wear OS 4 以降で、つないだスマホのアシスタントも Gemini にする](https://support.google.com/gemini/answer/16401122?hl=en)のが条件
- **会話の続き**: ウォッチの会話がスマホの Gemini アプリに出るか、前の会話を続けられるかは、公式のヘルプに書かれていない
- **G2**: Even アプリで選べるものに入っていない

## ChatGPT

- **Wear OS**: 公式アプリがない。
  [12/18 の時点で、対応の予定も示されていない](https://techbriefly.com/2026/12/18/openai-launches-first-chatgpt-app-for-apple-watch-with-dots/)
- **Apple Watch**: Dots（ChatGPT の常駐エージェント）だけに対応する。
  [ふつうの ChatGPT の会話は使えない](https://help.openai.com/en/articles/6825453-chatgpt-release-notes)
- **G2**: Even アプリで選べるものに入っていない
- **Dots の料金**: [Plus・Pro・Business などの有料プラン](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot)で使える

## 規約で気を付けること

### Claude

[Anthropic の利用規約](https://www.anthropic.com/legal/consumer-terms)は、API キーを使うときと、明示的に許しているときを除き、
bot やスクリプトなどの自動の手段でサービスを使うことを禁じている。

- claude.ai の画面をプログラムで操作する作りは、この条文に触れるおそれが大きい
- 通知の返信で送る作りを、名指しで許す・禁じる記述は見つからなかった

### ChatGPT

OpenAI の規約には、[出力をプログラムで自動的に取り出すことを禁じる条文](https://openai.com/policies/row-terms-of-use/)がある（検索結果の抜粋で確認）。
ChatGPT の画面を操作する [g2-chatgpt-relay](https://github.com/gugupig/g2-chatgpt-relay) の作者も、最悪の場合はアカウントが止まると書いている。

### Muse

公式の G2 対応と Wear OS アプリを使う分には、特別な注意は見つからなかった。
自作の機器をつなぐ Muse Gadget SDK は、[個人の非商用向け](https://github.com/iamaanahmad/everything-muse/blob/main/docs/01-what-is-muse.md)とされている（個人のまとめによる）。
