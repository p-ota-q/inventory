# 脳波で操作する自作デバイス

ニット帽に乾式電極を入れ、本人の脳波・まばたき・噛みしめで、スマートグラスの Even G2 やモニターを操作する自作デバイスを作るための調べ物。
作り方の選択肢・費用・最初の目標・安全面をまとめた。
**事実（facts/）と考察（design/）を分けている**。

## まとめ

- **入力の確実さは、まばたき・噛みしめ ＞ 目を閉じたときのアルファ波 ＞ SSVEP ＞ 運動想像** の順（考察）。
  まばたきと噛みしめは脳波ではなく、目と筋肉の電気
- **進め方**: 市販のヘッドバンド（Muse 2、約 4.5〜5 万円）で波形の癖とソフトを作ってから、OpenBCI の Ganglion（4ch）と乾式電極をニット帽に縫い込む（約 12〜16 万円）
- **最初の目標**: まばたき 2 回＝次へ、噛みしめ＝決定、目を 2 秒閉じる＝戻る。
  モニターから先に動かし、G2 は既存の [G2 Watch リモコン](../../lab/g2-watch-remote/README.md) の Hub アプリに、脳波を入力元として足す
- **費用**（2026-12-20 時点、1 ドル = 162 円）: 市販のヘッドバンドだけなら約 5 万円、Ganglion の帽子まで進めて約 17〜21 万円。
  G2（99,800 円）と R1（41,800 円）は別
- **輸入**: 個人で使うものは小売価格の 60% に消費税などがかかる。
  技適の無い Bluetooth の機器は、総務省の特例制度に届け出れば 180 日まで実験に使える
- **安全**: 頭側は電池だけで動かし、体と商用電源がつながる道を作らない

## 文書

事実:

- [facts/hardware-and-prices.md](facts/hardware-and-prices.md): 機材の仕様と価格（Muse・OpenBCI・PiEEG・BioAmp・G2 と Even Hub の SDK）
- [facts/import-and-radio-law.md](facts/import-and-radio-law.md): 輸入・電波法・医療機器（関税と消費税・技適の特例制度・薬機法）
- [facts/signals-and-accuracy.md](facts/signals-and-accuracy.md): 信号の種類と精度（SSVEP の乾式電極・運動想像の向き不向き）

考察:

- [design/build-options.md](design/build-options.md): 作り方の選択肢と費用（4 つの案・本人専用の学習）
- [design/first-goal.md](design/first-goal.md): 最初の小さな目標（3 つの操作・手順・ソフト）
- [design/safety.md](design/safety.md): 安全面（電源と絶縁・電池・電極と肌・帽子）

出典: [references.md](references.md)

## 読む順番

1. 何を作るかをつかむ: [作り方の選択肢と費用](design/build-options.md)
2. 買う前に: [機材の仕様と価格](facts/hardware-and-prices.md) → [輸入・電波法・医療機器](facts/import-and-radio-law.md)
3. 作る前に: [安全面](design/safety.md)
4. 作る: [最初の小さな目標](design/first-goal.md)

## 調べ方の限り

- 価格は 2026-12-20 に、公式ストアの記載を検索で確かめた。
  この調べ物の環境からは公式ページを直接開けなかったので、買う前にストアでもう一度確かめる
- OpenBCI・BrainFlow のドキュメントと Even Hub の SDK は、GitHub と npm に公開されている元の文書を読んだ
- 送料・関税率・機材ごとの技適の有無は確かめられなかった（文書の中で「未確認」と書いた）
