# 討論ラウンド 8: 自作の段と脳波の置き場所

> - **結論**: 主な目的を作って学ぶことにし、脳波は学ぶ段だけに置いた。
>   費用は 5〜6 万円を見込む（推定）。
> - **読むとき**: 段の順と脳波の置き場所が決まった経緯を見るとき。
> - **判断ガイド**: [PC・デバイス](../../../guides/devices.md)

2026-12-23 9:47 からのラウンド 8 の記録。
最終まとめ（12-23 夜）の前に、主な目的を E（作って学ぶ）と書き直すか、F1（ErrP）と F3（眼電位の確定）をどう扱うかを決め、自作の段を具体にした。
本人の方針（既存の機器でできることは作らない、声は扱わない）は変えていない。

> **考察（推測を含む）**。
> 各役は Claude のサブエージェントで、根拠は WebSearch の検索結果の要約による（本文を読めていない文献が多い）。
> 価格は 2026-12-23 に検索で確かめた公式・販売店の記載で、1 ドル = 162 円で円にした。
> 確かめた日: 2026-12-23

## 役

メイカー・プロトタイピング役（組み込み・電気安全の視点を兼ねる）が段を組み直した。
BCI・脳波役が、最終まとめの前に脳波を公平に見直した。
懐疑役が 2 役に反論した。
新しく加えた役は無い。

## 各役の主張

### 自作の段（メイカー・プロトタイピング役）

段の順を、ラウンド 7 の結論に合わせて組み直した。

| 段 | 作るもの・使い道 | 週末・費用（推定を含む） |
|---|---|---|
| 0 | R1 も頭も使えない回数を数える | 0（2 週） |
| 1 | 前腕の筋電 1ch。AI の候補を選ぶ確定 | 2・約 14,200 円 |
| 2 | 眼電位 2ch のメガネ（F3） | 2・約 14,600 円 |
| 3 | 後頭部のアルファ波。状態の記録だけ | 1〜2・約 1,000 円 |
| 4 | ニット帽の乾式電極。夢を確かめる | 2〜3・約 12,000 円 |
| 任意 | 筋電 3 種（確定・戻る・次へ） | 2・約 13,600 円 |

- **筋電 3 種は任意に下げた**。
  手首の筋電でできる操作は、Pixel Watch のダブルピンチなど既製品にあるため
- **F3 を段 2 に置いた**。
  自作でしかできない唯一の候補で、段 1 の電池・BLE・受信をそのまま使える。
  段 0 で「R1 も頭も使えない場面」が週 1 回もなければ、段 2 は週末の測定だけで止める
- **基板は最初から BioAmp EXG Pill にする**。
  1 枚で筋電・眼電位・脳波を読め、既定は脳波・眼電位の設定である（[1]、[2]）。
  国内で買える MyoWare 2.0（税込 9,350 円、[3]）は筋電専用で、段がそこで止まる
- Pill は国内販売が見つからない。
  DigiKey で $38.75（約 6,278 円）だが、在庫 0・納期 4 週の表示（[4]）。
  届かなければ段 1 だけ MyoWare で進める
- 無線は、販売店に技適取得済みと記載がある XIAO ESP32S3（税込 1,456 円、[5]）だけにする。
  Pill は無線を持たないので技適は要らない
- 段 3 の本人専用の学習:
  - アルファ波の山の周波数は人ごとに違い、自動で推定できる（[6]）
  - 耳の脳波で、目の開閉を本人専用の分類で平均 77.9〜92.2% 当てた報告がある（[7]）
  - 他人のデータで学ぶと状態の分類は大きく下がる（[8]）
  - 「集中中は AI の通知を待たせる」案は、キーとマウスの止まりだけの予測より 10 ポイント以上当たるときだけ続ける（基準は推定）。
    上回らなければ「自分の脳波を見た」で E の合格とする
- 段 4: 布だけの電極は、乾いたままでは脳波を取れなかった（[9]）。
  OpenBCI の櫛形の乾式電極（30 個入り $49.99、約 8,098 円、[10]）を帽子に入れ、髪の上から後頭部のアルファ波を見るだけにする（[11]、[12]）。
  操作には使わない
- 累計は約 41,800 円（任意の筋電 3 種を足すと約 55,400 円、送料別）

### 脳波の見直し（BCI・脳波役）

- **結論: 脳波は最終まとめで「学ぶ段だけ」に置く**。
  「操作」にも「状態」にも、目的としては置かない
- 操作の数字:
  - 乾式の SSVEP は 8 電極・12 択・1 秒で 93.2%、毎分 92.35 ビット（2018、[13]）。
    ただし安全な 30〜38 Hz では 71.8% に下がり、42 Hz を超えると 50% 未満（[14]）
  - 乾式の c-VEP は 32 択で 76%・毎分 46 ビット（2017、[15]）
  - 運動想像は、乾式ヘルメットで 30 分学習しても、偶然を超えたのは 100 人中 34 人（2024、[16]）
  - 2024〜2026 年の、乾式・家庭・日をまたいだ SSVEP と c-VEP の数字は見つからない
- 窓の選択ではホットキーに勝てない（推定）。
  窓を 2×2 に固定すれば 1 打で済むが、SSVEP は見つめて 1 秒以上かかり、93% でも 14 回に 1 回は違う窓に移る。
  乾式の市販品 NextMind は、2022 年に買収されて販売を終えた（[17]）
- 光過敏:
  - 1 秒に 3 回を超える点滅は WCAG が制限している（[18]）
  - SSVEP を使うなら、31 Hz 以上・小さい面積・赤を使わない、に限る（[19]）
  - c-VEP の符号は 3〜30 Hz の成分を含むので、「c-VEP なら安全」とは書けない（推定）
  - 点滅を使う前に、本人や家族に発作の経験がないかを確かめる
- 状態の数字:
  - 負担は、耳の中の脳波で 2 段階 68〜80%（[20]、[21]）
  - 日をまたぐと 3 段階で 60% 未満（[22]）
  - AI の割り込みの時機は、キーとマウスだけで約 82% 当てた研究があり（[23]）、脳波が勝つ根拠はない
- 本人専用に学習した効果は 6〜10 ポイントほど:
  - SSVEP の TRCA は、1 択あたり 2〜3 回の較正で効く
  - 日をまたぐ場合、本人の別の日のデータを移すと 86%、その日に較正し直すと 77.7%（[24]）
  - ErrP は本人用 76%、本人用なし 70%（[25]）
  - ホットキーとの差は埋まらないが、「本人の傾向を学ぶ」という最初の動機を数字で確かめる題材にはなる
- **ErrP（F1）は、操作の目的から外す**。
  学ぶ段で、AI の出力を見たときの脳波を記録して後で見る題材にする。
  ErrP で LLM を直した査読つきの研究は見つからない（[26]）

## 懐疑役の反論

- **判定**: 段の組み方と「脳波は学ぶ段だけ」には同意する。
  ただし「毎日使う」と「累計約 4.2 万円」は言い過ぎである
- **毎日使う形へ**: 毎日の使い道が残るのは段 2（F3、段 0 で週 1 回以上のとき）だけ。
  段 1 の「確定」は Enter と同じ働きで、既存の手段でできることは作らない方針に合わない
- **段の順へ**: 段 1 の筋電は週末 1 回の動作確認に縮め、眼電位へ早く進む。
  確定は「まばたき 3 回」なので、眼電位は横方向の 1ch で足りる見込み（推定、[27]）
- **調達へ**: DigiKey は在庫 0 だが、作り手は Tindie で送っており（[28]）、Hackster の販売ページは在庫ありと表示している（[29]）。
  日本への送料と日数は確かめられない。
  予備を含めて 2 枚を一度に買う
- **費用の抜けへ**:
  - DigiKey の送料（6,000 円未満は 2,000 円）と受け取り時の税（[30]）
  - 個人輸入の課税（小売価格の 0.6 倍が 1 万円を超えると課税、[31]）
  - 工具、使い捨てのゲル電極（毎日なら月 90 枚、[32]）
  - アルファ波用の外付け ADC（ESP32 の内蔵 ADC は雑音が多いと作り手も書いている、[33]）
  - 合計は 5〜6 万円を見込む（推定）
- **脳波へ**: 目を閉じてアルファ波で 1 回の合図を出すのは、夢に最も近い（[34]）。
  ただし操作には使わず、段 3 の題材にとどめる
- **安全の抜けへ**:
  - 充電は目の届く所でする（電池の事故は充電中が半数を超える、[35]）。
    膨らんだ電池は使わず、段 3・4 で電池を頭に載せない
  - 電極は毎日同じ場所に貼らず、ゆっくり剥がす（医療用の粘着で肌を傷める例がある、[36]、[37]）
  - 脳波と眼電位の生データは、公開リポジトリに入れない

## 対立と決着

| 論点 | 対立 | 決着 |
|---|---|---|
| 主な目的 | 操作の目的は条件つきの F3 だけ | 主な目的を E（作って学ぶ）と書き直す。F3 は条件つきで E の中の段 2 に置く |
| ErrP（F1） | 目的役は候補、脳波役と懐疑役は外す | 操作の目的から外す。段 3 で記録して後で見る題材にする |
| 脳波の置き場所 | 本人の最初の夢は脳波で操作すること | 「学ぶ段だけ」。帽子で自分のアルファ波を見るまでは届きうるが、操作は届かない |
| 段 1 の筋電 | メイカー役は 2 週末、懐疑役は Enter と同じ | 週末 1 回の動作確認に縮めるかを、最後の討論回で決める |
| 費用 | メイカー役は約 4.2 万円、懐疑役は抜けがある | 送料・税・消耗品・外付け ADC を足して 5〜6 万円を見込む（推定） |

## 変わった結論

- **主な目的を E（作って学ぶ）と書き直す**。
  操作の目的として残るのは、条件つきの F3（眼電位の確定）だけで、これも E の段 2 に入れる
- **ErrP（F1）は操作の目的から外す**
- **脳波は「学ぶ段だけ」**。
  段 3 で後頭部のアルファ波と本人専用の学習を確かめ、段 4 でニット帽で見る
- **段の順は「0 円の記録 → 筋電 1 種 → 眼電位（F3）→ アルファ波 → ニット帽」**。
  筋電 3 種は任意
- **費用は 5〜6 万円を見込む**（推定、送料・税・消耗品を含む）
- 安全の決まりに、充電の場所・電池を頭に載せない・電極の貼る場所を変える・生データを公開しない、を足す

## 決着していない点

- E の基準を「毎日使う」から「週末に作って測る」に書き直し、段 1 を週末 1 回・眼電位を 1ch にするか
- 段 3 で、内蔵の ADC でアルファ波が見えないとき、外付けの ADC を足すか、そこで止めるか

## 出典

1. [BioAmp EXG Pill: EEG Walkthrough（Crowd Supply）](https://www.crowdsupply.com/upside-down-labs/bioamp-exg-pill/updates/electroencephalography-eeg-walkthrough)
2. [BioAmp EXG Pill の文書（Upside Down Labs）](https://docs.upsidedownlabs.tech/hardware/bioamp/bioamp-exg-pill/index.html)
3. [スイッチサイエンス: MyoWare 2.0](https://www.switch-science.com/products/10492)
4. [DigiKey: Upside Down Labs 0047](https://www.digikey.com/en/products/detail/upside-down-labs/0047/19525716)
5. [スイッチサイエンス: XIAO ESP32S3](https://www.switch-science.com/products/8968)
6. [アルファ波の山の自動推定（bioRxiv 2020）](https://www.biorxiv.org/content/10.1101/2020.09.15.297572v2.full.pdf)
7. [Wireless Ear EEG to Monitor Drowsiness（arXiv 2401.06076）](https://arxiv.org/pdf/2401.06076)
8. [Muse 2 の本人と他人の学習（HeDAI 2023）](https://ceur-ws.org/Vol-3379/HeDAI_2023_paper403.pdf)
9. [Textile Electrodes for EEG Recording（Sensors 2012）](https://dx.doi.org/10.3390/s121216907)
10. [OpenBCI: 5 mm 櫛形電極 30 個入り](https://shop.openbci.com/products/5-mm-spike-electrode-pack-of-30)
11. [TU Berlin: ブラシ状の乾式電極](https://doc.ml.tu-berlin.de/bbci/publications/GroVoiFaz11.pdf)
12. [Farabbi ほか: 後頭部の乾式電極（Biosignals 2025）](https://re.public.polimi.it/retrieve/7c27c786-66b0-4956-a29a-3dab8ca16067/Farabbi_Biosignals.pdf)
13. [A High-Speed SSVEP-Based BCI Using Dry EEG Electrodes（2018）](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6168577/)
14. [高い周波数の SSVEP の楽さと精度（Neuroergonomics）](https://neuroergonomicsconference.um.ifi.lmu.de/wp-content/uploads/submissions/176.pdf)
15. [A high-speed BCI using dry EEG electrodes（c-VEP、2017）](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5321409/)
16. [乾式ヘルメットの運動想像 100 人（MetroXRAINE 2024）](https://repository.essex.ac.uk/38381/)
17. [Snap buys NextMind（TechCrunch 2022）](https://techcrunch.com/2022/03/23/snap-buys-mind-controlled-headband-maker-nextmind)
18. [WCAG 2.2: Three Flashes or Below Threshold](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html)
19. [振れ幅を減らした SSVEP（Scientific Reports 2022）](https://www.nature.com/articles/s41598-022-12733-0.pdf)
20. [Tremmel ほか: 耳の中の脳波で負担（J. Neural Eng. 2024）](https://eprints.soton.ac.uk/499459/1/Tremmel_2024_J._Neural_Eng._21_066022.pdf)
21. [耳の中の脳波で負担とストレス（Sensors 2026）](https://www.mdpi.com/1424-8220/26/2/442)
22. [受動 BCI の競技会の振り返り](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10790860/)
23. [Fogarty ほか: 割り込みやすさの予測（CHI 2003）](https://homes.cs.washington.edu/~jfogarty/publications/chi2003.pdf)
24. [同じ人の別の日のデータを移す SSVEP（Frontiers 2022）](https://www.frontiersin.org/articles/10.3389/fnins.2022.863359/full)
25. [FCz・Cz の 2 電極で ErrP（Frontiers 2025）](https://www.frontiersin.org/articles/10.3389/fnins.2025.1670860/abstract)
26. [受動 BCI で LLM を調整する（Frontiers 2025）](https://pmc.ncbi.nlm.nih.gov/articles/PMC12568581)
27. [眼電位の 1ch と多 ch の総説](https://pmc.ncbi.nlm.nih.gov/articles/PMC11336459)
28. [Tindie: BioAmp EXG Pill](https://www.tindie.com/products/upsidedownlabs/bioamp-exg-pill/)
29. [Hackster: Upside Down Labs の販売ページ](https://hackster.io/products/buy/108394)
30. [DigiKey Japan の送料と輸入の条件](https://www.digikey.jp/ja/maker/profiles/6b375afb09c5418ead902267a3d2c9fb)
31. [税関: 少額輸入貨物の簡易税率](https://www.customs.go.jp/tsukan/kanizeiritsu.htm)
32. [PMDA: ディスポ電極の添付文書](https://www.pmda.go.jp/PmdaSearch/kikiDetail/ResultDataSetPDF/530979_13B1X00150CS0069_E_01_01)
33. [Crowd Supply: ESP32 と BioAmp EXG Pill](https://crowdsupply.com/upside-down-labs/bioamp-exg-pill/updates/esp32-plus-bioamp-exg-pill)
34. [後頭部のアルファ波の変化による BCI（J. NeuroEng. Rehabil. 2011）](https://dx.doi.org/10.1186/1743-0003-8-24)
35. [充電中の事故が半数（文春オンライン、NITE の説明）](https://bunshun.jp/articles/-/90654?page=2)
36. [心電図の電極と肌の傷み（Frontiers in Pediatrics 2025）](https://public-pages-files-2025.frontiersin.org/journals/pediatrics/articles/10.3389/fped.2025.1618405/xml)
37. [心電図の電極のアクリル酸による感作](https://pubmed.ncbi.nlm.nih.gov/25645530/)

関連:

- [討論の入口](README.md)
- [ラウンド 7](round-07.md)
- [安全面](../design/safety.md)
