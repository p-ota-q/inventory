# 討論ラウンド 7: 自作でしかできない操作は残るか

> - **結論**: 自作でしかできない操作は、条件つきの眼電位による確定だけ。
>   AI・窓・検索はまず 0 円のソフトで試す。
> - **読むとき**: 自作でしかできない操作が残るかの議論を見るとき。
> - **判断ガイド**: [PC・デバイス](../../../guides/devices.md)

2026-12-22 21:47 からのラウンド 7 の記録。
ラウンド 6 の懐疑役の「今の根拠では、自作でしかできない直感的な操作は無い」に答える回である。
本人の方針（既存の機器でできることは作らない、声は扱わない）は変えていない。

> **考察（推測を含む）**。
> 各役は Claude のサブエージェントで、根拠は WebSearch の検索結果の要約による。
> この環境から hub.evenrealities.com・arxiv.org・pmc.ncbi.nlm.nih.gov などを開けず、本文を読めていない文献が多い。
> 価格は 2026-12-22 に検索で確かめた記載で、1 ドル = 162 円で円にした。
> 確かめた日: 2026-12-22

## 加えた役

| 加えた役 | 理由 |
|---|---|
| 眼の生理学・眼電位の計測 | 目配せが自作の本命候補になったが、誤作動の数字と、目の近くの電極の安全が詰まっていなかったため |

スマートグラスの UI 役・AI エージェントと意図予測役・懐疑役も加わった。

## 各役の主張

### G2 の頭の動きと眼電位（スマートグラスの UI 役）

- **自宅の机と、物を持っている場面は、G2 の頭の動きで足りる**
- SDK では `imuControl(true, ImuReportPace.P500)` で始めると、`IMU_DATA_REPORT` で x・y・z の値が届く（[1]、[2]）。
  うなずきなどの名前つきのイベントは無く、プラグインで見分ける。
  P500 が 500 ミリ秒ごとか 500 Hz か、値が加速度か角度か、遅れの長さは未確認。
  500 ミリ秒ごとなら、うなずきは見分けられないと推定
- 頭の研究:
  - うなずきでの選択は、手の空中ジェスチャー並みの時間で、疲れは手より少ない（[3]、[4]、[5]）。
    頭を保ち続けると首の筋に負担がかかる（[8]）
  - 市販でも、AirPods はうなずき・首振りで応答できる（[9]）
  - 選ぶ動作にはうなずきが好まれる（[6]、[7]）
  - 歩行中や日常での 1 時間あたりの誤検出の数字は見つからない（未確認）
- 眼電位:
  - VergeIO では、区切った時間ごとの誤作動が、歩きながら話すと 1.45%（[10]）。
    眉を上げる合図を先に入れると、ほぼ 0%
  - 会話中のまばたきは毎分約 32 回で（[11]）、まばたき 2 回は誤検出しやすいと推定
- 目と頭を組むと毎秒 5.0 ビット、頭だけでは 2.0 ビットという眼電位メガネの報告がある（[12]）。
  G2 では「眼電位の左右で動かし、うなずきで確定」が組めると推定
- **眼電位が要りそうなのは「頭を動かしにくい姿勢」と「人と話している最中」の 2 つだけ**（推定）。
  外を歩く場面は、どちらも誤作動に弱いうえ R1 で足りるので外した

### 眼の生理と誤作動（眼の生理学役）

- **目配せは候補として残すが、「まばたき 2 回で確定」では誤作動を 1 時間に 1 回以下に抑えられない見込み**（推定）。
  まばたき 3 回にするか、前置きの合図かロックを足すことを条件にする
- 画面作業中の自然なまばたきは毎分約 10〜15 回で、1 時間に 600〜900 回ある（[13]、[14]）
- 研究の休止中の誤作動は、まばたき 2 回で毎分 0.10 回（1 時間に 6 回、10 人）、3 回で毎分 0.01 回（[15]）。
  会話や食事を含めた 1 時間あたりの数字は未確認
- 信号:
  - 目の上の電極で、目が 1 度動くと約 12 μV（[16]）
  - 鼻あて（JINS MEME の方式）はまばたきの判定が 95% と強いが、左右の目の動きは 65% と弱い（[17]、[18]）。
    左右の目配せには、こめかみの電極が要る（推定）
  - 乾式の鼻の電極は、話す・かむ動きで大きく乱れる
- 目の疲れ:
  - 意図して完全に閉じるまばたきは、ドライアイをむしろ和らげる（[19]）
  - 頻繁なまばたきやウインクの入力では、主観の疲れの報告がある（[20]、[21]）。
    ウインクできない人もいる（[22]）ので、最初に確かめる
- 安全:
  - IEC 60601-1 の漏れ電流は、二次資料で、BF 形は普段 交流 100 μA・直流 10 μA、CF 形は 10 μA（[23]、[24]）。
    患者の間を流れる電流の表の値は未確認
  - 電池だけで動かし、付けている間は充電しない（[25]）
  - 研磨ジェルを目の周りに使わない。
    G2 の鼻あてと電極を重ねない
- 費用:
  - BioAmp EXG Pill は DigiKey で $38.75（約 6,278 円、[26]）、公式の店の 2 枚組が $69（約 11,178 円、[27]）
  - 2ch で約 1.5〜2 万円（推定）。
    ラウンド 6 の 5,590 円は確かめられなかった
- 週末の測り方:
  - 土曜はジェル電極で 3 時間。
    意図した 3 種を各 30 回と、普段の作業 90 分
  - 日曜は乾式の鼻あてとこめかみで、同じ手順
  - 続ける基準は、検出 90% 以上かつ誤作動が 3 時間に 0〜1 回。
    1 時間で 0 回でも 95% の上限は 1 時間に約 3 回なので、「1 時間に 1 回以下」と言うには 3 時間で 0 回が要る

### AI・窓・検索と生体信号（AI エージェントと意図予測役）

- **生体信号の数ビットが勝てるのは「何を」ではなく「いつ」**（推定）。
  候補はソフトで作れ、キーでも選べる。
  自作でしかできないのは、「区切りが来た」「誤りに気づいた」を押さずに伝える暗黙の入力だけ
- 根拠:
  - 時機の悪さは、自動の手助けが失敗する主な原因である（[28]）
  - 通知を作業の区切りまで遅らせると、作業に戻る時間が減る（[29]）
  - 瞳孔で測った負担は、区切りで下がる（研究室、[30]）
  - コードの AI の手助けを区切りで出すと、応答を理解する時間が減った（18 人、[31]）
- 弱い所:
  - 家庭の乾式で区切りや気づきを読める根拠は見つからない
  - ErrP で LLM のエージェントを直した査読つきの研究も見つからない（[32]、[33]）
  - AI 側の時機（作業の終わり・承認待ち）は、Claude Code の Stop と Notification のフックで取れる（[34]）
- 止める合図を体の反応で出すことは勧めない。
  誤検出の害が大きく、Esc より速い根拠も無い
- 3 つの作業の最小の試作（中止の基準の数値は推定）:
  - AI への指示: Stop のフックで次の指示を 3 つ出す。
    1 週目は数字キー、2 週目は筋電の確定と「違った」キーで選ぶ。
    3 つに当たりがある割合が 50% 未満なら中止
  - ウィンドウ切り替え: 2 週分の前面の窓の記録から、次の窓が当たる割合をあとで計算する（0 円、[35]）。
    1 位の当たりが 60% 未満なら、ホットキーに勝てないので作らない
  - ネット検索: キーとマウスが 5 秒止まったときに、検索語を 3 つ出す。
    打って調べるより 1 秒以上速くなければ中止
- 生体信号・窓の記録・時機の判定は PC の中で処理し、LLM には渡さない

## 懐疑役の反論

- **判定: ラウンド 6 の主張は保つ**。
  「いつ」は、自作でしかできない操作ではない
- **「いつ」へ**: Oasis（[29]）自体が、区切りを生体信号ではなく操作の流れから見つけている（[36]）。
  キー・マウスなどの簡単なセンサーで、割り込んでよいかを約 82% 当てた研究もある（[37]、[38]）
- **ErrP へ**: 1 回ごとの判定は 80% 前後で、気づいた後に Esc を押すのに勝つ根拠がない
- **眼電位の 2 場面へ**: どちらも R1 のタップ・スワイプ・長押しで足りる見込み（[39]、[40]、場面で使えるかは推定）。
  会話中はまばたきが増えるので、眼電位には一番不利
- **条件つきで 1 つだけ認める**: 「両手がふさがり、頭も動かしにくい」ときに、眼電位で確定する案。
  その場面が週 1 回以上あると、記録で示せたときに限る
- G2 の動きのセンサーの届く間隔が分かるまで、頭の動きと眼電位の比べ方が決まらない

## 対立と決着

| 論点 | 対立 | 決着 |
|---|---|---|
| 「いつ」は自作でしかできないか | AI 役は暗黙の入力として残す。懐疑役は操作の流れとフックで取れる | 先にフックとキー・マウスの止まりで時機を取る（0 円）。足りれば生体信号は使わない |
| 眼電位が要る場面 | UI 役は 2 場面を残す。懐疑役は R1 で足りる | 「両手がふさがり、頭も動かしにくい」場面が週 1 回以上あるときだけ作る |
| 目配せの確定の形 | まばたき 2 回は誤作動が多い | まばたき 3 回か、前置きの合図・ロックをつける。確定は頭のうなずきと組む案も残す |
| ErrP | 懐疑役は Esc に勝てない | 操作の目的からは外す方向。最終まとめで決める |

## 変わった結論

- **自作でしかできない操作は、条件つきで 1 つ**。
  「両手がふさがり、頭も動かしにくい」場面での、眼電位による確定である。
  場面の数を本人の記録で示せたときだけ作る
- **AI・窓・検索の 3 つの作業は、まず 0 円のソフトで試す**。
  候補を出す時機は、Claude Code のフックとキー・マウスの止まりで取る
- **目配せを作るときは、まばたき 3 回か前置きの合図をつけ、3 時間の誤作動 0〜1 回を続ける基準にする**
- G2 の頭の動きは、眼電位より先に試す。
  ただし、値の届く間隔を最初に確かめる

## 本人に 0 円で確かめてもらうとよいこと

- **G2 を操作したかったのに、R1 も頭の動きも使えなかった回数**を、1 日数える。
  ゼロなら F3（目配せ）は作らない
- **Stop のフックが鳴ったとき**に、キーとマウスが 5 秒止まっていたかを記録し、本人の「区切り」の感覚と比べる。
  8 割合えば、時機に生体信号は要らない（基準は推定）

## 決着していない点

- 主な目的を E（作って学ぶ）と書き直し、F1（ErrP）を操作の目的から外すか
- F3 を続ける条件を、場面の数と G2 の動きのセンサーの速さで決めるか
- G2 の動きのセンサーの届く間隔（P500 の意味）

## 出典

1. [Even Hub: Input Sources](https://hub.evenrealities.com/docs/guides/input-events)
2. [Even Hub: Device APIs](https://hub.evenrealities.com/docs/guides/device-apis)
3. [特許: Detecting head gestures using IMU signals](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11983329)
4. [HeadGesture（IMWUT 2018）](https://api.crossref.org/works/10.1145%2F3287076)
5. [Špakov・Majaranta（2012）](https://homepages.tuni.fi/oleg.spakov/publications/Spakov_PETMEI_12.pdf)
6. [視線の選択方法の比較（Frontiers in VR 2025）](https://www.frontiersin.org/articles/10.3389/frvir.2025.1576962/full)
7. [メガネで頭のジェスチャー（J. Imaging 2024）](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11122069/)
8. [頭を保つときの首の筋の負担（Frontiers in VR 2025）](https://www.frontiersin.org/articles/10.3389/frvir.2025.1682866/full)
9. [Apple: AirPods のジェスチャー](https://support.apple.com/guide/airpods/devb2c431317/web)
10. [VergeIO（arXiv 2507.02187）](https://arxiv.org/html/2507.02187v2)
11. [会話と読む間のまばたき（2023）](https://pmc.ncbi.nlm.nih.gov/articles/PMC9927758/)
12. [Dhuliawala ほか: Orbits（ICMI 2016）](https://perceptualui.org/publications/dhuliawala16_icmi/)
13. [In-situ の読書中のまばたき（medRxiv 2022）](https://medrxiv.org/content/10.1101/2022.11.19.22282503v1.full.txt)
14. [Blink patterns: reading from a computer screen versus hard copy](https://pubmed.ncbi.nlm.nih.gov/24413278/)
15. [A EOG-based switch for start/stop control of a wheelchair（Neurocomputing 2018）](https://unpaywall.org/10.1016%2Fj.neucom.2017.09.085)
16. [McGill Physiology Virtual Lab: EOG](https://www.medicine.mcgill.ca/physio/vlab/Other_exps/EOG/saccades_n.htm)
17. [JINS MEME の電極の配置（IEICE 2015）](https://www.ieice.org/ken/paper/20150731AbbW/eng/)
18. [市販の眼電位メガネの比較（マルタ大学）](https://www.um.edu.mt/library/oar/bitstream/123456789/91738/1/Comparative%20performance%20analysis%20of%20a%20commercial%20wearable%20EOG%20glasses%20for%20an%20asynchronous%20virtual%20keyboard.pdf)
19. [まばたきの体操とドライアイ（Review of Optometry）](https://www.reviewofoptometry.com/news/article/a-10second-blink-exercise-can-improve-dry-eye)
20. [A Survey of Digital Eye Strain in Gaze-Based Interactive Systems（ETRA 2020）](https://www.uni-ulm.de/fileadmin/website_uni_ulm/iui.inst.100/institut/mitarbeiterbereiche/hirzle/Publications/ETRA_2020_-_A_Survey_of_Digital_Eye_Strain_in_Gaze-Based_Interactive_Systems.pdf)
21. [Blink・Wink・Dwell の比較（ETRA 2026）](https://www.yorku.ca/mack/etra2026a.html)
22. [Inability to wink an eye and eye dominance](https://pubmed.ncbi.nlm.nih.gov/1272732/)
23. [MDDI: Leakage Current Standards Simplified](https://www.mddionline.com/components/leakage-current-standards-simplified)
24. [TDK-Lambda: Understanding leakage currents](https://emea.lambda.tdk.com/uk/KB/Understanding-leakage-currents-in-medical-applications.pdf)
25. [Open Ephys: Safety & Good Practices](https://open-ephys.github.io/ephys-course/EEA/safety.html)
26. [DigiKey: Upside Down Labs 0047](https://www.digikey.com/en/products/detail/upside-down-labs/0047/19525716)
27. [Hackster: Upside Down Labs の店](https://hackster.io/products/buy/108394)
28. [Horvitz: Principles of Mixed-Initiative User Interfaces（CHI 1999）](https://www.erichorvitz.com/chi99horvitz.pdf)
29. [Iqbal ほか: Oasis（TOCHI 2010）](https://www.interruptions.net/literature/Iqbal-TOCHI10.pdf)
30. [Bailey・Iqbal: 作業中の負担の変化（TOCHI 2008）](https://interruptions.net/literature/Bailey-TOCHI08.pdf)
31. [Pu ほか: Assistance or Disruption?（CHI 2025）](https://arxiv.org/abs/2502.18658)
32. [Brain–AI Closed-Loop System（2022）](https://www.nature.com/articles/s41528-022-00164-w)
33. [受け身の BCI を AI の暗黙の評価に使う（Frontiers 2025）](https://pmc.ncbi.nlm.nih.gov/articles/PMC12568581)
34. [Claude Code: Hooks reference](https://code.claude.com/docs/en/hooks)
35. [Fitchett・Cockburn: AccessRank（CHI 2012）](https://chi2012.acm.org/program/desktop/Session182.html)
36. [Iqbal・Bailey: 区切りを見つけて見分ける模型（CHI 2007）](https://www.interruptions.net/literature/Iqbal_Bailey-CHI07.pdf)
37. [Fogarty ほか: 割り込みやすさの予測（CHI 2003）](https://homes.cs.washington.edu/~jfogarty/publications/chi2003.pdf)
38. [Fogarty ほか: 実際のセンサーでの割り込みやすさ（CHI 2004）](https://homes.cs.washington.edu/~jfogarty/publications/chi2004.pdf)
39. [Even Realities: R1（公式）](https://www.evenrealities.com/en-JP/smart-ring)
40. [Even Realities: The grammar of a ring](https://www.evenrealities.com/en-JP/blogs/even-insider/the-grammar-of-a-ring)

関連:

- [討論の入口](README.md)
- [ラウンド 6](round-06.md)
- [安全面](../design/safety.md)
