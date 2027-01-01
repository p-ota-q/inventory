# PC・デバイス

Windows PC の設定と、スマホ・時計・スマートグラスの使い方を、状況から選ぶための判断ガイドです。

## まとめ

- **外から PC を使う**: Tailscale でつなぎ、画面は RDP、Claude は Remote Control
- **キーボードの配列**: 既定を US にし、内蔵だけを JIS に上書きする
- **時計で操作する**: アプリを開くだけならタイル、G2 の操作ならリモコン
- **G2 や時計から AI と話す**: Claude Duet は通知と返信、Muse は公式の対応を使う
- **自作の生体信号デバイス**: 作って学ぶことが目的で、最初の試作は眼電位 1ch

## 状況から選ぶ

| 状況・条件 | 案 | 文書 |
|---|---|---|
| 外から家の PC の画面を使う | Tailscale ＋ RDP | [リモート接続](../notes/windows/remote-access-with-tailscale.md) |
| スマホで Claude の続きをする | Remote Control の常駐 | [リモート接続](../notes/windows/remote-access-with-tailscale.md) |
| JIS と US のキーボードを使う | 内蔵だけ JIS に上書き | [キーボードの配列](../notes/windows/keyboard-layout-per-device.md) |
| 時計でアプリをすぐ開く | 1 枚のタイルに並べる | [watch-app-tiles](../apps/watch-app-tiles/README.md) |
| 時計のアプリの配り方に迷う | 自分用は CI の APK を使う | [状態と配り方](../apps/watch-app-tiles/docs/status-and-distribution.md) |
| 時計から G2 を操作する | G2 Watch リモコン | [G2 Watch リモコン](../lab/g2-watch-remote/README.md) |
| G2 から作業を割り振る | オーケストレーター | [オーケストレーター](../lab/g2-watch-remote/orchestrator/README.md) |
| G2 や時計で Duet の会話を続ける | 通知と返信を使う | [おすすめの 3 つ](../notes/wearable-ai/design/recommendations.md) |
| G2 や時計で使える AI を比べる | 両方に公式対応は Muse だけ | [公式の対応と料金](../notes/wearable-ai/facts/official-support.md) |
| 時計から Even AI を呼びたい | まず Hey Even を試す | [ウォッチから Even AI を呼ぶボタン](../notes/wearable-ai/design/watch-button.md) |
| 作ったときのつまずきを見る | 日ごとの記録を読む | [開発メモ](../lab/g2-watch-remote/docs/devlog.md) |
| 脳波や生体信号のデバイスを自作する | 眼電位 1ch から段ごとに | [討論の最終結論](../notes/eeg-wearable/conclusion.md) |
| 自作の機材と費用を見る | BioAmp EXG Pill と XIAO ESP32S3 | [機材と価格](../notes/eeg-wearable/facts/hardware-and-prices.md) |
| 電極を付けて測る前 | 電池だけで動かす | [安全面](../notes/eeg-wearable/design/safety.md) |
| 海外の機材を個人輸入する | 税と技適を先に確かめる | [輸入・電波法](../notes/eeg-wearable/facts/import-and-radio-law.md) |

## 詳細ページ

この分野の文書の一覧です。
どんなときに読むかは、各文書の冒頭にあります。

### watch-app-tiles

- [watch-app-tiles](../apps/watch-app-tiles/README.md)
- [今の状態と配り方のメモ](../apps/watch-app-tiles/docs/status-and-distribution.md)

### eeg-wearable

- [脳波で操作する自作デバイス](../notes/eeg-wearable/README.md)
- [3 日間の討論の最終結論](../notes/eeg-wearable/conclusion.md)
- [研究者役の討論](../notes/eeg-wearable/debate/README.md)
- [ラウンド 1: 文字入力をやめるか](../notes/eeg-wearable/debate/round-01.md)
- [ラウンド 2: 目的を先に決める](../notes/eeg-wearable/debate/round-02.md)
- [ラウンド 3: 明日から動ける計画にする](../notes/eeg-wearable/debate/round-03.md)
- [ラウンド 4: 在宅を前提に見直す](../notes/eeg-wearable/debate/round-04.md)
- [ラウンド 5: 元の動機に立ち返る](../notes/eeg-wearable/debate/round-05.md)
- [ラウンド 6: 本人の訂正を受けて目的を組み直す](../notes/eeg-wearable/debate/round-06.md)
- [ラウンド 7: 自作でしかできない操作は残るか](../notes/eeg-wearable/debate/round-07.md)
- [ラウンド 8: 自作の段と脳波の置き場所](../notes/eeg-wearable/debate/round-08.md)
- [ラウンド 9: 最初の試作と E の基準](../notes/eeg-wearable/debate/round-09.md)
- [機材の仕様と価格](../notes/eeg-wearable/facts/hardware-and-prices.md)
- [輸入・電波法・医療機器](../notes/eeg-wearable/facts/import-and-radio-law.md)
- [信号の種類と精度](../notes/eeg-wearable/facts/signals-and-accuracy.md)
- [脳波で文字を打つ方式と速さ](../notes/eeg-wearable/facts/spellers.md)
- [作り方の選択肢と費用（見直し前の案）](../notes/eeg-wearable/design/build-options.md)
- [キー入力までの道のり（見直し前の案）](../notes/eeg-wearable/design/roadmap.md)
- [安全面](../notes/eeg-wearable/design/safety.md)
- [参考文献](../notes/eeg-wearable/references.md)

### g2-watch-remote

- [G2 Watch リモコン（技術検証）](../lab/g2-watch-remote/README.md)
- [オーケストレーター（G2 から話しかける司令塔）](../lab/g2-watch-remote/orchestrator/README.md)
- [開発メモ（ブログ用の記録）](../lab/g2-watch-remote/docs/devlog.md)

### wearable-ai

- [G2 とウォッチから AI と会話を続ける](../notes/wearable-ai/README.md)
- [公式の対応と料金](../notes/wearable-ai/facts/official-support.md)
- [個人開発の事例](../notes/wearable-ai/facts/personal-projects.md)
- [Even AI を外から起動できるか](../notes/wearable-ai/facts/even-ai-trigger.md)
- [おすすめの 3 つ](../notes/wearable-ai/design/recommendations.md)
- [ウォッチから Even AI を呼ぶボタン](../notes/wearable-ai/design/watch-button.md)

### windows

- [Windowsでデバイスごとにキーボード配列を設定する方法](../notes/windows/keyboard-layout-per-device.md)
- [据え置き PC にスマホ・ノート PC からリモート接続する](../notes/windows/remote-access-with-tailscale.md)
