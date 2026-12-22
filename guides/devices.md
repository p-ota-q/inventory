# PC・デバイス

Windows PC の設定と、スマホ・時計・スマートグラスの使い方を、状況から選ぶための判断ガイドです。

## まとめ

- **外から PC を使う**: Tailscale でつなぎ、画面は RDP、Claude は Remote Control
- **キーボードの配列**: 既定を US にし、内蔵だけを JIS に上書きする
- **時計で操作する**: アプリを開くだけならタイル、G2 の操作ならリモコン

## 状況から選ぶ

| 状況・条件 | 案 | 文書 |
|---|---|---|
| 外から家の PC の画面を使う | Tailscale ＋ RDP | [リモート接続](../notes/windows/remote-access-with-tailscale.md) |
| スマホで Claude の続きをする | Remote Control の常駐 | [リモート接続](../notes/windows/remote-access-with-tailscale.md) |
| JIS と US のキーボードを使う | 内蔵だけ JIS に上書き | [キーボードの配列](../notes/windows/keyboard-layout-per-device.md) |
| 時計でアプリをすぐ開く | 1 枚のタイルに並べる | [watch-app-tiles](../apps/watch-app-tiles/README.md) |
| 時計のアプリの配り方に迷う | 自分用は CI の APK を使う | [状態と配り方](../apps/watch-app-tiles/docs/status-and-distribution.md) |
| 時計から G2 を操作する | G2 Watch リモコン | [G2 Watch リモコン](../lab/g2-watch-remote/README.md) |
| 作ったときのつまずきを見る | 日ごとの記録を読む | [開発メモ](../lab/g2-watch-remote/docs/devlog.md) |

## 詳細ページ

この分野の文書の一覧です。
どんなときに読むかは、各文書の冒頭にあります。

### watch-app-tiles

- [watch-app-tiles](../apps/watch-app-tiles/README.md)
- [今の状態と配り方のメモ](../apps/watch-app-tiles/docs/status-and-distribution.md)

### g2-watch-remote

- [G2 Watch リモコン（技術検証）](../lab/g2-watch-remote/README.md)
- [開発メモ（ブログ用の記録）](../lab/g2-watch-remote/docs/devlog.md)

### windows

- [Windowsでデバイスごとにキーボード配列を設定する方法](../notes/windows/keyboard-layout-per-device.md)
- [据え置き PC にスマホ・ノート PC からリモート接続する](../notes/windows/remote-access-with-tailscale.md)
