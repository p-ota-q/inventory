# 考察: 最初の小さな目標

まばたき・噛みしめ・目を閉じる（アルファ波）の 3 つで、G2 とモニターの「次へ」「決定」「戻る」を動かす。
最初の 1 か月ほどで終わる大きさに絞った案と、その手順・ソフト。

> **考察（推測を含む）**。
> 書いた日: 2026-12-20

## まとめ

- 機材は **案 A（Muse 2）** で始める。
  帽子づくりと信号処理を同時にやると、うまくいかないときに原因が分からない
- 「集中」は目を開けたまま判定するのが難しいので、最初は **「目を 2 秒閉じる」** に置き換える。
  集中度は、あとで画面に出す連続値として試す
- 判定は PC の Python（BrainFlow）で行い、**モニターから先に** 動かす
- G2 は、このリポジトリの [G2 Watch リモコン](../../../lab/g2-watch-remote/README.md) の Hub アプリに、**脳波を入力元の 1 つとして足す**。
  Hub アプリは R1・テンプル・Watch の操作を同じ処理で扱い、カーソルの自動送りもある
- 自動送りを使えば、**噛みしめ（決定）1 つだけでも** G2 のメニューを回れる。
  これを最初の到達点にする
- 合格の目安: 意図した操作の 9 割が 2 秒以内に効き、誤動作は 10 分に 1 回以下

## 3 つの操作の割り当て

| 操作 | 体の動き | Hub アプリの入力 |
|---|---|---|
| 次へ | 強いまばたき 2 回 | `scroll_down` |
| 決定 | 0.5 秒の噛みしめ | `tap` |
| 戻る | 目を 2 秒閉じる | `double_tap` |

- まばたきは額（AF7・AF8）、噛みしめは耳の後ろ（TP9・TP10）で測る
- 目を閉じたかは、アルファ波（8〜13Hz）の強さで見る
- Hub アプリの入力の名前（`tap` など）は、R1 と Watch で使っているものに合わせる

誤動作を防ぐ決まり:

- **自然なまばたきと分ける**: 0.6 秒以内に 2 回、しかも普段より大きい振幅のときだけ「次へ」にする
- **ロック**: 2 秒の長い噛みしめで、受け付けの開始と停止を切り替える
- **休み**: 1 つ操作を受けたら、1 秒は次を受け付けない
- **戻る**: 目を閉じている間に噛みしめが入ったら取り消す

## 全体の形

```mermaid
flowchart TB
  M["Muse 2"] -->|"BLE"| P["PC の Python<br>BrainFlow"]
  P --> J["判定<br>本人の設定"]
  J -->|"キー入力"| D["モニター"]
  J -->|"POST"| V["PC の開発サーバー<br>の /api"]
  V -->|"問い合わせ"| H["Hub アプリ<br>（Even アプリ内）"]
  H -->|"SDK"| G["G2"]
```

- モニターは、判定の結果を矢印キー・Enter・Esc として OS に送る
- G2 は、判定の結果を PC の開発サーバーの `/api` に送り、Hub アプリが取りに行く
- Hub アプリは WebView なので、外から押し込めない。
  G2 Watch リモコンは、スマホのブリッジへの問い合わせ（ロングポーリング）でこれを解いている
- Hub アプリは PC の開発サーバーから読み込まれ、同じオリジンの `/api` を呼べている（Tailscale 経由・合言葉つき）。
  同じ形で、脳波の操作の口を足せる

## 手順

### 1. 波形を見る（1 週目）

- Muse 2 を BrainFlow でつなぎ、5 分ずつ記録する（何もしない・まばたき・噛みしめ・目を閉じる）
- MNE-Python で波形と周波数を見て、どのチャンネルにどう出るかを確かめる

```python
from brainflow.board_shim import (
    BoardIds, BoardShim, BrainFlowInputParams,
)

board_id = BoardIds.MUSE_2_BOARD.value
board = BoardShim(board_id, BrainFlowInputParams())
board.prepare_session()
board.start_stream()

fs = BoardShim.get_sampling_rate(board_id)
names = BoardShim.get_eeg_names(board_id)  # TP9, AF7, AF8, TP10
chans = BoardShim.get_eeg_channels(board_id)
data = board.get_current_board_data(fs * 5)  # 直近 5 秒

board.stop_stream()
board.release_session()
```

### 2. 本人の設定を作る（2 週目）

- 各動作を 20〜30 回ずつ、合図に合わせて記録する
- 特徴量を決める（例）
  - まばたき: 額の 1〜10Hz の振幅の山
  - 噛みしめ: 耳の後ろの 30Hz 以上の RMS
  - 目を閉じる: 8〜13Hz の強さと、目を開けたときの比
- まずはしきい値で分け、足りなければ LDA かロジスティック回帰にする
- 設定は本人ごとのファイル（JSON など）に保存する

### 3. 判定を動かし続ける（3 週目）

- 0.1 秒ごとに直近 1〜2 秒の窓で特徴量を計算し、上の決まりで操作に変える
- 使い始めに 1 分、何もしない状態としきい値を取り直す
- 判定の結果を、まずはログとターミナルに出すだけにする

### 4. モニターを動かす

- 判定の結果を pynput でキー入力にする（次へ→右、決定→Enter、戻る→Esc）
- スライドや写真の閲覧ソフトで、10 分間使って数える
  - 意図した操作が効いた割合
  - 意図しない操作の回数
  - 体を動かしてから効くまでの時間

### 5. G2 を動かす（4 週目）

G2 Watch リモコンの Hub アプリに、脳波の入力元を足す。

- PC 側の API（`hub/server`）に、操作を受ける口と、新しい操作を待って返す口を足す。
  例: `POST /api/eeg/input`・`GET /api/eeg/events?after=<番号>&wait=<ミリ秒>`
- Hub アプリ（`hub/src`）で、ブリッジと同じようにその口に問い合わせ続け、届いた操作を同じ処理に渡す
- 入力の出どころ（`InputSource`）に `eeg` を足し、ログで見分けられるようにする
- 最初は自動送りをオンにして、噛みしめ（`tap`）だけで回れるかを確かめる。
  次に、まばたきと目を閉じる操作を足す

PC の Python からは、判定のたびに次のように送る。

```python
import json
import urllib.request

API = 'http://127.0.0.1:5173/api/eeg/input?pc=<合言葉>'


def send(action: str) -> None:
    body = json.dumps({'input': action}).encode()
    req = urllib.request.Request(
        API, data=body, headers={'Content-Type': 'application/json'},
    )
    urllib.request.urlopen(req, timeout=2)


send('tap')  # 噛みしめ＝決定
```

- 口の名前と形は案で、まだ作っていない
- 合言葉は、G2 Watch リモコンの PC 側の API と同じものを使う

## 使うソフト

PC（Python 3）:

- BrainFlow: Muse・OpenBCI などから波形を取る
- NumPy・SciPy: フィルターと周波数の計算
- MNE-Python: 波形の確認
- scikit-learn: 本人専用の分類
- 標準の `urllib`: PC 側の API に操作を送る
- pynput: モニター向けのキー入力

G2（Node.js 20 以上）:

- G2 Watch リモコンの Hub アプリ（`lab/g2-watch-remote/hub`）
- `@evenrealities/even_hub_sdk`: 眼鏡の表示と入力
- `@evenrealities/evenhub-cli`: 作成・シミュレーター

## 次の段階

- 案 B（Ganglion のニット帽）に替え、同じ判定のプログラムが動くかを見る
- 後頭部の電極で、モニターの SSVEP（3〜4 択）を試す
- 運動想像は、電極を増やす案 C を考えるときにまとめて試す

関連:

- [作り方の選択肢と費用](build-options.md)
- [安全面](safety.md)
- [機材の仕様と価格](../facts/hardware-and-prices.md)
