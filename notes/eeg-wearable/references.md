# 出典

> - **結論**: 脳波デバイスの調べ物と討論の出典の一覧。
> - **読むとき**: このフォルダーの文書の根拠をたどるとき。
> - **判断ガイド**: [PC・デバイス](../../guides/devices.md)

脳波でキー入力する自作デバイスの文書で使った出典。
どれも 2026-12-20 に確かめた。

## 機材と価格

公式ストア（価格は検索で確かめた）:

- [OpenBCI Ganglion Board](https://shop.openbci.com/products/ganglion-board)
- [OpenBCI Ganglion Dongle](https://shop.openbci.com/collections/frontpage/products/ganglion-dongle)
- [OpenBCI Cyton Biosensing Board](https://shop.openbci.com/products/cyton-biosensing-board-8-channel)
- [OpenBCI Ultracortex Mark IV](https://shop.openbci.com/products/ultracortex-mark-iv)
- [OpenBCI の EEG の製品一覧](https://shop.openbci.com/collections/all/eeg)（Cyton＋Daisy の価格も）
- [OpenBCI Gold Cup Electrodes](https://shop.openbci.com/products/openbci-gold-cup-electrodes)
- [OpenBCI の電極とケーブルの一覧](https://shop.openbci.com/collections/electrodes-and-cables)（Ten20 ペースト）
- [Muse 2](https://choosemuse.com/products/muse-2)
- [Muse S Athena](https://choosemuse.com/products/muse-s-athena)
- [PiEEG](https://pieeg.com/pieeg/)
- [BioAmp EXG Pill（DigiKey）](https://www.digikey.com/en/products/detail/upside-down-labs/0047/19525716)

Raspberry Pi 5（国内向けの販売と技適）:

- [PC Watch の国内販売の記事（2024-02）](https://pc.watch.impress.co.jp/docs/news/1568457.html)
- [スイッチサイエンスの販売ページ](https://www.switch-science.com/products/9249)
- [Raspberry Pi 5 の日本の認証書](https://pip.raspberrypi.com/categories/894-approvals/documents/RP-005374-CF/rpi-5-Japan.pdf)

G2 と R1（国内の価格）:

- [ITmedia Mobile の G2 の発売の記事](https://www.itmedia.co.jp/mobile/articles/2511/19/news127.html)
- [Impress Watch の G2 と R1 の記事](https://www.watch.impress.co.jp/docs/news/2064749.html)
- [PHILE WEB の G2 と R1 の記事](https://gadget.phileweb.com/post-114106/)
- [TechCrunch の G2 の記事（画面の 60Hz）](https://techcrunch.com/2026/07/11/smart-glasses-without-a-camera-even-realities-bets-productivity-beats-recording-everyone/)

為替:

- [日本銀行の外国為替市況（2026-12-16）](https://www.boj.or.jp/en/statistics/market/forex/fxdaily/fxlist/fx261216.pdf)

## ドキュメントと SDK

- [OpenBCI のドキュメント（GitHub）](https://github.com/OpenBCI/Documentation)。
  Cyton と Ganglion の仕様・電極の案内・外部のトリガーの絶縁・責任の方針
- [BrainFlow の対応機器](https://github.com/brainflow-dev/brainflow/blob/master/docs/SupportedBoards.rst)
- [Even Hub の SDK（npm）](https://www.npmjs.com/package/@evenrealities/even_hub_sdk)
- [Even Hub の開発者向けドキュメント](https://hub.evenrealities.com/docs/getting-started/overview)
- [BioAmp EXG Pill（GitHub）](https://github.com/upsidedownlabs/BioAmp-EXG-Pill)

## 輸入・電波法・医療機器

- [税関: 少額輸入貨物の免税の判断（カスタムスアンサー 1006）](https://www.customs.go.jp/tetsuzuki/c-answer/imtsukan/1006_jr.htm)
- [税関: 個人輸入の通関手続（カスタムスアンサー 3002）](https://www.customs.go.jp/tetsuzuki/c-answer/kojin/3002_jr.htm)
- [財務省: 少額輸入に関する作業部会の報告の概要](https://www.mof.go.jp/about_mof/councils/syogakuyunyuwg/report_gaiyou_20251121.pdf)
- [財務省: 関税定率法等の一部を改正する法律案（2026-02）](https://www.mof.go.jp/about_mof/bills/221diet/kz20260220g.html)
- [少額輸入貨物の免税制度の見直しの解説（2026-07）](https://chukyo-kaikei.com/column/column-30033/)
- [総務省: 技適未取得機器を用いた実験等の特例制度の資料](https://www.soumu.go.jp/main_content/000649124.pdf)
- [内閣府: 規制改革のワーキング・グループの総務省の資料（2026 年 3 月）](https://www8.cao.go.jp/kisei-kaikaku/kisei/meeting/wg/2501_04startup/260319/startup12_01.pdf)
- [香川県: 医療機器の販売・貸与の許可と届出](https://www.pref.kagawa.lg.jp/documents/7311/hyoushi20260601.pdf)

## 論文

文字入力の方式と速さ:

- [SSVEP の高速の文字盤（2015、PNAS）](https://pmc.ncbi.nlm.nih.gov/articles/PMC4640776/)
- [FBCCA（2015）](https://ui.adsabs.harvard.edu/abs/2015JNEng..12d6008C)
- [Benchmark データ（2017）](https://ieeexplore.ieee.org/abstract/document/7740878)
- [9 か所の電極を使う SSVEP の研究](https://export.arxiv.org/pdf/1907.08705)
- [オープンソースの SSVEP の文字盤（2019、Scientific Reports）](https://link.springer.com/10.1038/s41598-019-55166-y)
- [SSVEP の深層学習の研究（40 択の ITR 325.33 bit/分に触れる）](https://arxiv.org/pdf/2011.08562)
- [c-VEP の文字盤の比較（58 人・辞書の補助）](https://pmc.ncbi.nlm.nih.gov/articles/PMC7553931/)
- [c-VEP の毎分 20 文字を超えた研究に触れる論文](https://pmc.ncbi.nlm.nih.gov/articles/PMC5321409/)
- [c-VEP の較正を短くした研究（2023）](https://arxiv.org/pdf/2311.11596)
- [P300 の 1 分に 3〜8 回の選択と予測変換](https://pmc.ncbi.nlm.nih.gov/articles/PMC6294452/)
- [P300 の点滅の速さの研究](https://pmc.ncbi.nlm.nih.gov/articles/PMC3050994/)
- [P300 の文字盤の総説（2022）](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2022.1077717/full)
- [スキャン入力の速さ（16 人の実験）](https://pmc.ncbi.nlm.nih.gov/articles/PMC4617344/)
- [スキャン入力の速さの調べ（2018）](https://pmc.ncbi.nlm.nih.gov/articles/PMC5967995/)
- [MindChat: LLM で補う SSVEP の文字盤（2025）](https://arxiv.org/abs/2507.21435)
- [LLM で語を予測する P300 の文字盤（2024）](https://arxiv.org/abs/2410.15161)

点滅の注意:

- [Epilepsy Society: 光感受性てんかん（2025-04）](https://epilepsysociety.org.uk/sites/default/files/2025-04/PhotosensitiveepilepsyApril2025.pdf)

信号と精度:


- [乾式電極の高速な SSVEP の BCI（2018）](https://pmc.ncbi.nlm.nih.gov/articles/PMC6168577/)
- [乾式と湿式の電極の SSVEP の公開データ（2021）](https://pmc.ncbi.nlm.nih.gov/articles/PMC7916479/)
- [運動想像の BCI inefficiency（15〜30%・70%）を述べる論文](https://pmc.ncbi.nlm.nih.gov/articles/PMC9307149/)
- [BCI illiteracy の 15〜30% の元の論文（2009）](https://link.springer.com/article/10.1007/s10548-009-0121-6)
- [脳卒中の患者の BCI inefficiency の研究](https://pmc.ncbi.nlm.nih.gov/articles/PMC5826359/)
