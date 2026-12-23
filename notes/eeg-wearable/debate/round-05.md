# 討論ラウンド 5: 元の動機に立ち返る

> - **結論**: 作って学ぶ段を、筋電からニット帽の脳波までつなぎ、外の操作は R1 リングに任せた。
> - **読むとき**: 最初の夢（ニット帽の脳波）とのつながりを見るとき。
> - **判断ガイド**: [PC・デバイス](../../../guides/devices.md)

2026-12-22 9:47 からのラウンド 5 の記録。
本人の元の言葉「ちょっと一個くらいは自作デバイス作ってみたいよね」と、最初の夢「ニット帽の脳波で G2 やモニターを操作する」に立ち返った。
ラウンド 4 までで自作が「筋電 1ch で却下・確定を比べる」に縮んでいたので、それが小さすぎないか、G2 の場面が抜けていないかを確かめた。

> **考察（推測を含む）**。
> 各役は Claude のサブエージェントで、根拠は WebSearch の検索結果の要約と、npm の SDK の文書による。
> 価格は 2026-12-22 に検索で確かめた公式ストアなどの記載で、1 ドル = 162 円で円にした。
> 確かめた日: 2026-12-22

## 加えた役

| 加えた役 | 理由 |
|---|---|
| メイカー・プロトタイピング | 目的 E（作って学ぶ）を、本人の動機に合う大きさで設計し直すため |
| スマートグラスの UI | これまで手薄だった、G2 を使う場面（外の C と自宅の B）を詰めるため |

BCI・脳波役が、E の題材として脳波をもう一度評価した。
懐疑役が 3 役に反論した。

## 各役の主張

### メイカー・プロトタイピング

- **E を広げる**。
  ラウンド 4 の「筋電 1ch で却下・確定し、ペダルと比べる」は比べるだけの実験で、毎日使う形にならない
- 新しい E の案:
  - 操作は手首の筋電（3ch・3 種の動き）が担う
  - 同じ基板で、脳波（目を閉じたときのアルファ波）を 1 回は見る
  - 基準は「1 か月で G2 の操作を毎日担う（1 日 10 回以上・週 5 日以上）」と「日をまたいで 90% 以上」
- 段階の案:
  1. 1 週目: 信号を見る（Chords-Web ならブラウザだけで見える、[1]）
  2. 2 週目: G2 の自動送りの「確定」を、R1 から筋電に替えて毎日使う
  3. 3〜4 週目: 3ch で「次へ・戻る・確定」
  4. 2 か月目以降: ニット帽でアルファ波が見えるかを試すだけ
- 手首の筋電を推す根拠: Meta が 6,500 人超のデータで、個人の較正なしの筋電の腕輪をスマートグラスの入力として報告した（Nature 2025、[2]、[3]）
- ほかの候補を外す理由:
  - SSVEP は乾式 1 電極・4 択で 75.8% と低く（[4]）、点滅の発作の注意もある
  - アルファ波は切り替わりに 2〜3 秒かかり、操作には遅い（[5]）
  - 眼電位は顔に貼るので外で使いにくく、噛みしめは話す・食べるで誤作動する
  - 布の電極のニット帽は雑音が乗りやすい（[6]）
- 初めての自作が完成までいく率の研究は見つからなかった（未確認）

### 脳波（BCI 役）

- **「筋電のあとに脳波を足す」を推す**。
  E を脳波だけにする案も、脳波をやめる案も推さない
- BioAmp EXG Pill は初期設定が脳波・眼電位で、もう 1 枚足せば脳波 1ch になる（[7]）。
  マイコン・電池・BLE は筋電と同じものを使える（推定）
- 市販の脳波の価格（公式の記載、2026-12-22）:
  - Muse 2: $249.99（約 40,500 円、[8]）。
    電極は TP9・AF7・AF8・TP10 で後頭部がない（[9]）
  - OpenBCI Ganglion: $624.99（約 101,250 円、売り切れの表示、[10]）
  - PiEEG-8: $315〜350（[11]）。
    絶縁回路がなく、電極を付けている間はモニターも電池で動かすよう求めている
- 最初の週末に見えるのは、目を閉じたときのアルファ波（いちばん確実）とまばたき。
  ニット帽の押す力で乾式電極の接触が足りるかは未確認で、足りないと推定する
- 本人の傾向を学ぶ使い道はどれも弱い:
  - 目を閉じて休んだ時間の記録は、安価な機器で 7 秒の窓なら 78〜92%（[12]、数字と出典の対応は未確認）
  - 睡眠は、製品の Muse S が終夜の検査と比べて κ 0.76（56 人・1 晩、[13]）。
    自作で同じ質は出ないと推定
  - 集中のニューロフィードバックは、メタ分析で効果が支持されていない（[14]）
- 操作には今も使えない（×）。
  目を閉じて G2 の通知を却下する案は、反応に 2〜3 秒かかり、自然に目を閉じたときに誤作動する

### スマートグラスの UI

- **前提の訂正**: G2 は単眼ではなく両眼の表示で、緑一色（[15]）。
  SDK で使える画面は 576×288 で 10 行まで（[16]、[17]）
- **R1 で「押している間だけ話す」が作れる**。
  SDK は長押しの開始と終了を別のイベントで出し、来源がリングと分かる（[17]）。
  マイクの音も受け取れる
- プラグインから BLE の機器に直接つなぐ API はない（[17]）
- 同じことをする既製品がある:
  - 公式の Even Terminal（[18]、[19]）
  - 個人の CodeAside（[20]）・GlanceCode（[21]）・g2_claude_rc（[22]）
  - どれも G2 から承認でき、討論の決まり（G2 からは取り消せない操作を通さない）より緩い
- 研究からの設計値（推定）:
  - 歩行中は 3 行・1 行 14 字以内、選択肢は 3 つまで
  - R1 のスワイプが主で、自動送りは予備
  - 根拠は、歩きながら読むときは行を送る方式のほうが理解がよい（Rzayev ほか 2018、[23]）ことなど
- 待ちを出す画面は 3 行:
  1. 窓の名前と待ちの種類
  2. コマンドの原文の先頭
  3. 「却下」「PC で見る」
- 位置づけ: 外（C）では、G2 は「待ちに気づき、止めるか後に回す」装置で、承認の装置ではない

## 懐疑役の反論

1. **E を広げるのは大きすぎる**。
   本人の言葉は「一個くらいは」で、筋電 3ch・脳波・帽子の 3 段は 1 か月の計画として大きい（推定）
2. **外で筋電を G2 に届ける経路が立っていない**。
   Even Hub のプラグインからは BLE を直接使えず、要望の issue も出荷されていない（[24]、[25]）。
   外では「マイコン → テザリング → 自宅の PC → プラグイン」と往復するしかない
3. **筋電は日をまたぐと精度が落ちる**。
   日をまたいだ評価で多くが 60% 未満に落ちたという報告（[26]）や、電極が 1cm ずれると平均 25% 下がるという報告がある（[27]）。
   「3 種・90%・1 か月」は根拠が弱い
4. **部品の入手を無視している**。
   BioAmp は Tindie の $34.49 が約 1 年前の記載で、DigiKey は在庫 0（[28]、[29]）。
   ラウンド 3 で「国内の MyoWare 2.0 を 1 つ買う」と決めた点を、メイカー役の案は黙って戻している
5. **腕と頭に同時に電極を付けると、体を横切る電流の道ができる**。
   Pill は絶縁がない（利用者の指摘で、公式の記載ではない）
6. **既製品と比べていない**。
   GlanceCode は承認と押して話す機能をすでに持つ（[21]）。
   Mudra Link は $499 という報道だが、対応表に G2 はない（[30]）

根拠が一番弱いものとして、次の 3 つを挙げた。

- メイカー役の「3 種・90%・1 か月」
- 外で筋電が G2 を毎日担う、という前提
- G2 役の「スマートフォンより 50% 短い」と「3 行・14 字」（別の機器の少人数の研究からの当てはめ）

## 対立と決着

| 論点 | 対立 | 決着 |
|---|---|---|
| E の大きさ | メイカー役は 3ch・脳波・帽子、懐疑役は「一個くらい」に大きすぎる | 段を分ける。1 か月目は自宅で「確定」1 種と、誤作動を止めるロック。3 種は 2 か月目 |
| 毎日使うか | メイカー役は毎日 G2 を担う、懐疑役は比べるだけでは使われない | 毎日使う形にする。ただし自宅（B）だけで、外は R1 に任せる |
| 外への経路 | 懐疑役はプラグインから BLE を使えない | 筋電は自宅で「マイコン → PC → プラグイン」の経路だけにする。外の筋電は保留 |
| 部品 | メイカー役は BioAmp、ラウンド 3 は MyoWare | 国内の MyoWare 2.0 を 1 つで始める。毎朝 30 秒の較正を許す |
| 脳波 | BCI 役は筋電のあと、懐疑役は電気安全 | 筋電のあとに足す。筋電の電極を外した別の日に、電池だけで目を閉じたアルファ波を見る |
| G2 の土台 | G2 役は本人のプラグイン、懐疑役は既製品と比べる | 既製品を 1 日試し、足りない所だけ自作のプラグインに足す。既製品の承認の機能は使わない |
| ニット帽 | メイカー役は 2 か月目以降の任意 | 残す。最初の夢として、アルファ波が帽子でも見えるかを試す段にする |

## 変わった結論

- **E を毎日使う形にした**。
  1 か月目は自宅で、筋電 1ch の「確定」とロックで G2 や PC の候補を選ぶ
- **E の段を、最初の夢（ニット帽の脳波）までつないだ**。
  筋電 1 種 → 筋電 3 種 → 脳波でアルファ波を見る → ニット帽で見る
- **G2 では R1 の長押しで話す**。
  SDK で長押しの開始と終了を受け取れることが分かった
- **外（C）の操作は R1 が担う**。
  筋電を外で G2 に届ける経路がないため

## 決着していない点

- 本人の OS、声をクラウドで文字にしてよいか、同居人がいる場で声を出せるか
- 1 か月目の「確定」1 種の合格の基準（誤作動・毎日の回数）
- 既製の G2 アプリを試すときの安全（承認の機能を切れるか、通信がどこを通るか）
- 筋電の「ロック」の動きを何にするか

## 出典

1. [Chords-Web の文書（写し）](https://neurojai0504.github.io/docs.upsidedownlabs.tech/software/chords/chords-web/index.html)
2. [A generic non-invasive neuromotor interface（Nature 2025）](https://repository.cshl.edu/id/eprint/42049/)
3. [IEEE Spectrum: Meta の腕輪](https://spectrum.ieee.org/meta-wristband-interface)
4. [乾式の SSVEP の比較（PMC6168577）](https://pmc.ncbi.nlm.nih.gov/articles/PMC6168577)
5. [アルファ波のスイッチ（IEEE）](https://www.infona.pl/resource/bwmeta1.element.ieee-art-000007839045)
6. [布だけで作った脳波の層（Frontiers 2023）](https://pmc.ncbi.nlm.nih.gov/articles/PMC10250743/)
7. [BioAmp EXG Pill の脳波の手引き](https://www.crowdsupply.com/upside-down-labs/bioamp-exg-pill/updates/electroencephalography-eeg-walkthrough)
8. [Muse 2（公式ストア）](https://choosemuse.com/products/muse-2)
9. [Muse 2 の仕様](https://ifelldh.tec.mx/sites/g/files/vgjovo1101/files/Muse_2_Specifications.pdf)
10. [OpenBCI Ganglion（公式ストア）](https://shop.openbci.com/products/ganglion-board)
11. [PiEEG の公式ストア](https://pieeg.com/shop)
12. [安価な機器で目の開閉を分類](https://www.springerprofessional.de/effect-of-time-windows-in-lstm-networks-for-eeg-based-bcis/23231722)
13. [Muse S の睡眠の検証](https://pure.etsmtl.ca/en/publications/assessing-the-performance-of-a-portable-electroencephalographic-s/)
14. [一般向けニューロフィードバックと瞑想のメタ分析](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12046271/)
15. [heise: Even Realities G2](https://heise.de/-11076939)
16. [npm: @evenrealities/pretext](https://www.npmjs.com/package/@evenrealities/pretext)
17. [npm: @evenrealities/even_hub_sdk](https://www.npmjs.com/package/@evenrealities/even_hub_sdk)
18. [Even Realities: Terminal](https://evenrealities.com/terminal)
19. [Digital Trends: Terminal Mode](https://www.digitaltrends.com/wearables/even-realities-smart-glasses-bring-the-coding-terminal-to-your-eyeball/)
20. [npm: @gwro/codeaside](https://www.npmjs.com/package/@gwro/codeaside)
21. [GlanceCode（GitHub）](https://github.com/sousyllc/glancecode)
22. [g2_claude_rc（GitHub）](https://github.com/atillasaadat/g2_claude_rc)
23. [Rzayev ほか（CHI 2018）](https://teaching.vda.univie.ac.at/hci/20s/materials/Lit-Tests/LT2-Rzayev2018.pdf)
24. [Even Hub の BLE の要望（issue #28）](https://github.com/even-realities/everything-evenhub/issues/28)
25. [Even Hub: Architecture](https://hub.evenrealities.com/docs/get-started/architecture)
26. [筋電の日をまたぐ適応（arXiv 2601.04181）](https://arxiv.org/html/2601.04181v1)
27. [電極のずれ（arXiv 2401.02773）](https://arxiv.org/pdf/2401.02773)
28. [Tindie: BioAmp EXG Pill](https://www.tindie.com/products/upsidedownlabs/bioamp-exg-pill-sensor-for-ecg-emg-eog-or-eeg/)
29. [DigiKey: BioAmp EXG Pill](https://www.digikey.com/en/products/detail/upside-down-labs/0047/19525716)
30. [mixed: Mudra Link](https://mixed-news.com/en/mudra-link-499-emg-wristband-bluetooth-hid-xreal-rokid/)

関連:

- [討論の入口](README.md)
- [ラウンド 4](round-04.md)
- [安全面](../design/safety.md)
