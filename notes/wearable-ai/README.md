# G2 とウォッチから AI と会話を続ける

> - **結論**: Claude Duet の会話をそのまま使うなら、スマホの通知を読み、通知の返信で送る方法が一番近い。
>   中継サーバーは要らない。
> - **読むとき**: Even G2 や Pixel Watch から、スマホや PC と同じ AI の会話を続けたいとき。
> - **判断ガイド**: [PC・デバイス](../../guides/devices.md)

Even G2（スマートグラス）と Pixel Watch（Wear OS）から、Claude・Muse・Gemini・ChatGPT と会話を続けている事例の調べ物。
調べた日は 2026-12-30。
**事実（facts/）と考察（design/）を分けている**。

## まとめ

- **Claude Duet に公式の入口はない**: G2 にも Wear OS にも公式のアプリや連携がなく、公開された API も見つからない
- **通知を使う実例がある**: [claude-duet-watch](https://github.com/danmano411/claude-duet-watch) は、
  公式アプリの通知を読み、通知の返信ボタンで送る。
  サーバーも API キーも使わず、会話は Duet の本物の会話に残る
- **Muse は状況が変わった**: 12/4 の Even アプリ 2.5.0 から、G2 で公式に選べる。
  中継サーバーは要らず、Muse には無料枠がある。
  Wear OS の公式アプリもある
- **Claude Code の事例が一番多い**: ただし、ほぼ全部が自分の PC で動かし続けるプログラムが要る
- **API キーで作ったアプリは別の会話になる**: Claude アプリや Duet の会話・記憶とはつながらない
- **ウォッチから Even AI を起動する公式の API は見つからない**。
  G2 にも R1 にも触らないなら「Hey Even」が一番近い

## おすすめ

中継サーバーなしで Duet の会話をそのまま使う、という条件に近い順。
理由と試し方は [おすすめの 3 つ](design/recommendations.md) にある。

| 順 | 方法 | Duet の会話 | 中継サーバー |
|---|---|---|---|
| 1 | Duet の通知と返信を使う | そのまま | なし |
| 2 | Muse の公式対応を使う | 別（Muse の会話） | なし |
| 3 | Claude Code を G2 で開く | 別（Claude Code） | 自分の PC |

## 文書

- [公式の対応と料金](facts/official-support.md): 事実: 4 つのサービスの G2・Wear OS 対応、Muse の今の状況、料金、規約
- [個人開発の事例](facts/personal-projects.md): 事実: 会話の共有のしかた・声の入力・中継サーバーの有無
- [Even AI を外から起動できるか](facts/even-ai-trigger.md): 事実: 公式の起動方法・SDK・R1 のふりをする機器・Wear OS の事例
- [おすすめの 3 つ](design/recommendations.md): 考察: 条件に近い順のおすすめと、試す順番
- [ウォッチから Even AI を呼ぶボタン](design/watch-button.md): 考察: G2 Watch リモコンに足すならどう作るか

## 確かめられていないこと

- どの方法も、手元の G2 と Pixel Watch ではまだ試していない
- Even Realities の公式ヘルプは、本文のページを直接開けなかった（自動の読み取りが止められる）。
  検索結果に出た本文の抜粋で確かめた
- Reddit では、参考になる投稿が見つからなかった。
  X の投稿は、検索結果に出た範囲だけを見た
