# 討論ラウンド 9: 最初の試作と E の基準

> - **結論**: 最初の試作は BioAmp EXG Pill の眼電位 1ch で、MyoWare 2.0 は買わない。
> - **読むとき**: 最初の試作と、段ごとの基準を決めた議論を見るとき。
> - **判断ガイド**: [PC・デバイス](../../../guides/devices.md)

2026-12-23 14:47 からのラウンド 9 の記録で、最後の討論回である。
ラウンド 8 で決着しなかった 2 点と、BioAmp EXG Pill の調達を決着させ、最初の試作を 1 つに決めた。
本人の方針（既存の機器でできることは作らない、声は扱わない）は変えていない。

> **考察（推測を含む）**。
> 各役は Claude のサブエージェントで、根拠は WebSearch の検索結果の要約による。
> この環境から tindie.com・digikey.com などの販売店のページを開けず、価格と在庫は検索の要約で確かめた（いつ時点の表示かは未確認）。
> 1 ドル = 162 円で円にした。
> 確かめた日: 2026-12-23

## 役

組み込み・電気安全役が調達・ADC・最初の試作を、計測と評価の方法役が E の基準と段ごとの合格を詰めた。
懐疑役が 2 役に反論した。
新しく加えた役は無い。

## 各役の主張

### 調達・ADC・最初の試作（組み込み・電気安全役）

- **Pill は国内の店で見つからない**（スイッチサイエンス・マルツ・秋月・Amazon.co.jp）。
  Hackster は「在庫あり・3 営業日以内に発送・$35〜・国外送料 $18」と表示している（[1]）。
  日本に送れるかと日数は未確認
- ラウンド 8 の「DigiKey 0047・$38.75」（[3]）は、Pill 単体ではなくキットの可能性がある
- 代わりの部品:
  - MyoWare 2.0（税込 9,350 円、[5]）と Grove EMG Detector（[7]）は筋電だけ
  - AD8232 の基板（税込 5,038 円、[6]）は心電用で、まばたきの眼電位は取れる見込み（推定）
  - ADS1299 の評価基板（税込 42,192 円・納期 12 週、[8]）は予算外
  - 筋電・眼電位・脳波の 3 つを 1 枚で読めるのは Pill だけ
- **段 3 の ADC**: アルファ波は 8〜13 Hz の帯域で（[9]）、後頭部で数〜数十 µV。
  内蔵の ADC で始め、見えなければ ADS1115（税込 3,135 円、[13]）だけ足し、それでも見えなければ止める。
  - 作り手は 10 ビットの Arduino Uno で、目の開閉による違いを見せている（[12]）
  - ESP32-S3 の 1 目盛りは、入力に換算して約 0.8 µV と推定（[11]）。
    Pill の増幅率（約 1,000 倍）は第三者の記載（[10]）で、公式の値は未確認
  - 足す基準（推定）: 8〜12 Hz の雑音が入力換算 2 µV を超えたら足す
- 最初の試作は段 1（MyoWare 2.0 で筋電 1ch、約 13,300 円）を提案した。
  国内に在庫があり、前腕は目から遠く、信号が mV の大きさで失敗の原因を絞れるため
- XIAO ESP32S3（税込 1,456 円、[14]）の技適の認証番号 217-230892 を、Seeed の認証書で確かめた（[15]）
- 安全: 電極を付けている間は電池だけで動かし、USB で PC につながない。
  Pill は既定で 5V 向けなので 3.3V 用に直し、出力が 3.3V を超えないことをテスターで測る（[16]）

### E の基準と段ごとの合格（計測と評価の方法役）

- **E は「週末に作って測る」で採点する**。
  各段を予定の週末数の 2 倍以内で終え、自分の信号の記録票を 1 枚残せば合格とし、使わなくなっても失敗としない
- 根拠:
  - 機器をやめる主な理由は、データが役に立たないことと手入れの手間（[17]）
  - 目的を果たしてやめる人もいる（[18]）
  - 記録する項目が多いと疲れてやめやすい（[19]）ので、段ごとに測る数を 2〜3 個に絞る
  - 自作の集まりで最も強い動機は、学ぶことだった（[20]）
  - 少しの前進が意欲に最も効く（二次の要約、[21]）。
    どの週末も「波形を 1 つ保存した」で終われる大きさに切る
- 段ごとの記録票と基準（数値はすべて推定、段 0〜1 の記録のあとで直す）は、最終まとめに載せる
- 段 3 のアルファ波の山は、若い成人で平均約 10 Hz・標準偏差 0.8〜0.9 で（[22]）、本人の中では安定している（[23]）。
  閉眼の効果は安価な機器でも見えている（[24]）
- **F3 だけ毎日使うかを判定する**。
  段 0 の 2 週とも場面が週 1 回以上あり、段 2 の基準も満たしたときだけ、2 週毎日付ける。
  使えた回数が場面の 5 割以上で、誤作動が 3 時間に 1 回以下なら毎日使う
- 生データと時刻つきの記録は、PC の中でリポジトリの外に置き、LLM に渡さない。
  公開リポジトリには、記録票の数と帯域の平均の図だけを載せる

## 懐疑役の反論

- **MyoWare 2.0 へ**: RAW 出力は利得 200 倍の固定で、帯域は 20〜500 Hz（[25]）。
  眼電位も 8〜12 Hz のアルファ波も帯域の外なので、段 2〜4 で使えない。
  そのうえ段 1 は、ラウンド 8 で「Enter と同じ」とした段である
- **対案**: 最初の試作を「Pill で眼電位 1ch（段 2）」にし、MyoWare は買わない。
  待つ間は 0 円の段 0 と G2 の頭の動きを試す。
  筋電は、届いた Pill を前腕に貼れば見られる。
  費用は約 1.8 万円（推定）
- **調達へ**: 電池の無い直流の基板は電気用品安全法の対象外と読め（[26]）、無線が無いので技適も要らない（推定）。
  段 0 の終わりまでに届かなければ Tindie（[2]）か robu.in（[4]）に切り替え、国内の最後の手段は改造した AD8232（[27]）
- **合格の数値へ**: 27/30 でも 95% 区間の下限は約 74%、18/20 なら約 70% である。
  記録票には「合格」ではなく生の回数を残し、基準には「仮」と書く。
  「止めても合格」では E が失敗しないので、「予定の 2 倍の週末を超えたら失敗」を残す
- **最後の言葉**:

> 3 日間探して、キーボード・ホットキー・R1 に速さや楽さで勝つ自作は見つからなかった。
> 残ったのは、条件つきの眼電位（F3）と、自分の信号を見て学ぶ価値だけである。
> 最初の 1 枚は、行き止まりの MyoWare ではなく、段 2〜4 まで使える Pill にすべきである。
> 数値の基準はどれも推定で、合格は「動いた」であって「役に立つ」ではない。
> 脳波で操作する夢は、今の根拠では届かないと先頭に書いてほしい。

## 対立と決着

| 論点 | 対立 | 決着 |
|---|---|---|
| 最初の試作 | 組み込み役は MyoWare で筋電、懐疑役は Pill で眼電位 | Pill を 2 枚頼み、前腕で配線を確かめて眼電位 1ch へ。MyoWare は買わない |
| Pill の調達 | 国内に無く、日本へ送れるか未確認 | Hackster で頼み、2 週で届かなければ別の店へ。最後は AD8232 |
| E の基準 | 毎日使うか、週末に作って測るか | 週末に作って測る。毎日使うかは F3 だけ判定する |
| 合格の数値 | 推定ばかりで区間が広い | 基準は「仮」と書き、記録票には生の回数を残す。予定の 2 倍の週末を超えたら失敗 |
| 段 3 の ADC | 足すか止めるか | 内蔵で始め、届かなければ ADS1115 を 1 回だけ足す。それでも届かなければ止める |

## 変わった結論

- **最初の試作は、BioAmp EXG Pill で眼電位 1ch**。
  届いた日に前腕の筋電で配線と無線を確かめ（mV の大きさで失敗の原因を絞れる）、その後こめかみの横 1ch でまばたき 3 回を測る
- **MyoWare 2.0 は買わない**（帯域が眼電位と脳波に合わず、段 2 以降で使えない）
- **E は「週末に作って測る」で採点する**。
  基準は仮で、生の回数を記録票に残す
- 段 1（筋電）は独立した段ではなく、段 2 の配線の確かめに含める

## 出典

1. [Hackster: Upside Down Labs の販売ページ](https://hackster.io/products/buy/108394)
2. [Tindie: BioAmp EXG Pill](https://www.tindie.com/products/upsidedownlabs/bioamp-exg-pill/)
3. [DigiKey: Upside Down Labs 0047](https://www.digikey.com/en/products/detail/upside-down-labs/0047/19525716)
4. [robu.in: BioAmp EXG Pill（インドの販売店）](https://robu.in/?p=1978605)
5. [スイッチサイエンス: MyoWare 2.0](https://www.switch-science.com/products/10492)
6. [スイッチサイエンス: AD8232 搭載 単極誘導心電モニター](https://www.switch-science.com/collections/sparkfun/products/1969)
7. [RobotShop: Grove EMG Detector](https://jp.robotshop.com/products/seeedstudio-grove-emg-detector)
8. [DigiKey Japan: ADS1299EEGFE-PDK](https://www.digikey.jp/en/products/detail/texas-instruments/ADS1299EEGFE-PDK/3661882)
9. [IFCN の EEG 用語集の改訂（Kane ほか 2017）](https://discovery-pp.ucl.ac.uk/id/eprint/10076640/1/Kane_1-s2.0-S2467981X17300215-main.pdf)
10. [Cirkit Designer: BioAmp EXG Pill](https://docs.cirkitdesigner.com/component/7d581465-e3e2-4ddd-9fb2-5073f669fcfa/bioamp-exg-pill)
11. [ESP-IDF: ESP32-S3 の ADC 較正](https://docs.espressif.com/projects/esp-idf/en/v5.2.1/esp32s3/api-reference/peripherals/adc_calibration.html)
12. [Crowd Supply: BioAmp EXG Pill の EEG の手順](https://www.crowdsupply.com/upside-down-labs/bioamp-exg-pill/updates/electroencephalography-eeg-walkthrough)
13. [スイッチサイエンス: ADS1115 搭載 16 ビット ADC](https://www.switch-science.com/products/1138)
14. [スイッチサイエンス: XIAO ESP32S3](https://www.switch-science.com/products/8968)
15. [Seeed: XIAO ESP32S3 の TELEC 認証書](https://files.seeedstudio.com/Seeed_Certificate/documents_certificate/102010573-TELEC.pdf)
16. [Upside Down Labs: BioAmp EXG Pill の文書](https://docs.upsidedownlabs.tech/hardware/bioamp/bioamp-exg-pill/index.html)
17. [Lazar ほか: Why we use and abandon smart devices（UbiComp 2015）](https://thatlab.umd.edu/papers/2015_p635-lazar.pdf)
18. [Epstein ほか: Beyond Abandonment to Next Steps（CHI 2016）](https://pmc.ncbi.nlm.nih.gov/articles/PMC5428074)
19. [Choe ほか: Understanding Quantified-Selfers' Practices（CHI 2014）](https://pubweb.eng.utah.edu/~cs5540/au16/readings/PersonalInformatics-Choe2014.pdf)
20. [Kuznetsov・Paulos: Rise of the expert amateur（NordiCHI 2010）](https://asu.elsevierpure.com/en/publications/rise-of-the-expert-amateur-diy-projects-communities-and-cultures/)
21. [HBS Working Knowledge: How Small Wins Unleash Creativity](https://www.library.hbs.edu/working-knowledge/how-small-wins-unleash-creativity)
22. [Grandy ほか: 個人のアルファ波の山（2013）](https://pure.mpg.de/pubman/item/item_2098295_4/component/file_2098294/TG_Individual_2013.pdf)
23. [Grandy ほか: アルファ波の山は安定した特性（2013）](https://pure.mpg.de/pubman/item/item_2098289_8/component/file_2098288/TG_Peak_2013.pdf)
24. [OpenBCI と cEEGrid で Berger 効果を再現（arXiv 2102.00414）](https://arxiv.org/pdf/2102.00414)
25. [SparkFun: MyoWare 2.0 の Advanced Guide](https://cdn.sparkfun.com/assets/learn_tutorials/1/9/5/6/MyoWare_v2_AdvancedGuide-Updated.pdf)
26. [経済産業省 関西局: 電気用品安全法の実務のポイント](https://www.kansai.meti.go.jp/3-3seihinanzen/denkiannzen/jitumupoint2509.pdf)
27. [Instructables: AD8232 を改造した Wink Detector](https://www.instructables.com/Wink-Detector)

関連:

- [討論の入口](README.md)
- [ラウンド 8](round-08.md)
- [安全面](../design/safety.md)
