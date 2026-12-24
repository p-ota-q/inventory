# 討論ラウンド 6: 本人の訂正を受けて目的を組み直す

> - **結論**: 声の入力を外し、自作でしかできない操作の候補を眼電位の目配せと誤りの気づきの 2 つにした。
> - **読むとき**: 本人の訂正を受けて目的を組み直した経緯を見るとき。
> - **判断ガイド**: [PC・デバイス](../../../guides/devices.md)

2026-12-22 14:47 からのラウンド 6 の記録。
本人の訂正「音声入力はすでにあるデバイスでできるのでわざわざ作る意味ないと思います 方針を間違えないでください」を受けて、目的を組み直した。
討論の中心は、本人の答えのとおり、脳波だけに絞らず「自作デバイスでしかできない直感的な操作」に置く。

> **考察（推測を含む）**。
> 各役は Claude のサブエージェントで、根拠は WebSearch の検索結果の要約による（本文を読めていない文献が多い）。
> 価格は 2026-12-22 に検索で確かめた公式などの記載で、1 ドル = 162 円で円にした。
> 確かめた日: 2026-12-22

## 加えた役

| 加えた役 | 理由 |
|---|---|
| 製品調査 | 「既存の機器でできることは作らない」を当てはめるため、市販品でできることとすき間を洗い出す |
| 生体信号（脳波・筋電・眼電位） | BCI とセンサーの役をまとめ、既製品にない操作を信号ごとに評価する |

認知科学・人間工学役が目的を組み直し、懐疑役が 3 役に反論した。

## 各役の主張

### 製品調査: 既製品で何ができるか

- **操作の機能のすき間は小さい**。
  つまむ・頭を向ける・踏むを PC のキーに割り当てることは、既製品か手持ちでほぼできる
- 主な既製品:
  - Mudra Link は、筋電の腕輪が Bluetooth のマウス・キーとして動く（[1]、[2]）。
    価格は記事で $199〜$499 と食い違い、技適は未確認
  - Tap Strap 2 は、指のタップを文字やマウスにする（[3]）
  - Pixel Watch 4 には標準のダブルピンチがあり、ほかのアプリから使う API は Pixel Watch 3 以降・Wear OS 7 が前提（[4]、[5]）
  - macOS 14 からは、AirPods の頭の動きをアプリで読める（[6]）
  - JINS MEME（眼電位のメガネ）は 2024 年 3 月に一般販売を終えた（[7]）
  - Muse は非公式の道具で生の脳波を取れる（[8]）
- Meta Neural Band は、日本の公式ページで入手できないと表示され、PC につなぐ道も非公式の解析だけ（[9]、[10]、[11]）
- **一番強いすき間**: 日本で正規に買えて、PC につながり、手首の筋電の生データを取れる既製品が無い（未確認）
- すき間の数え方:
  - 「日本で買えない」は弱い（発売されれば消える）
  - 「PC につながらない」「生データが無い」は数える。
    ただし本人専用に学習すれば速くなる根拠は無く、これは目的 E（作って学ぶ）のすき間である（推定）
- 作らなくてよいもの: ジェスチャーをキーにする機器、頭の向きを読む機器、足のスイッチ、操作のための脳波

### 目的の組み直し（認知科学・人間工学役）

- **「直感的」の定義**: 前から持っている知識を意識せずに使え、少ない認知の資源で済むこと（[12]）。
  「意図と操作の隔たり」の考え方（[13]）と合わせ、手間（時間と動作の数）・考える量・覚える量で測る。
  誤作動は別に必ず測る
- 旧目的の扱い:
  - A1（机で次の操作を選ぶ）は土台に変える。
    ホットキーは 1 打 0.2 秒前後で、自作で削れる所がほぼない
  - A2（声）は外したまま
  - C（外で G2）は外す。
    R1 リングが担える
  - B（離れたまま）は「R1 を着けていない、または物を持っている時」に絞る
  - D（体の負担）は評価の軸に移す
  - E（作って学ぶ）は残す
- 生体信号だからこそ取れる情報の候補と判断:
  - 誤りに気づいた脳の反応（ErrP）は、既製品にできず研究の根拠もある唯一の候補。
    ただし 1 回ごとの判定は研究室で 76〜89%（[14]、[15]）、簡易な市販品で最大 70%（CHI 2012、[16]）。
    家庭の乾式では 70% 前後が上限と推定
  - つまむ動作は、Pixel Watch 4 と Mudra Link がすでにできる
  - 指を動かさない筋の力みは、打鍵中に区別できるかが未確認
  - 動く前の準備の脳波は、予測できるのが動く 100 ミリ秒前からで、余地が小さい（[17]）
  - 負担の状態は、日をまたぐと 3 段階で 60% 未満（[18]）
  - 声を出さない発話（[19]）は、声の入力と同じ役なので対象外
- **立場**: どの目的も、キーボードとホットキーに速さで勝つ強い根拠はない（推定）。
  勝ち目は「手がふさがった場面」と「気づいた誤りを戻す手間」の 2 つに限られる

### 生体信号: 信号ごとの評価

- **眼電位の目配せが一番見込みがある**。
  G2 のそばのフレームで目の動きを読み、左右に目を振って「次・前」、まばたき 2 回で「確定」にする。
  JINS MEME の一般販売が終わり（[7]）、G2 を見ながら目で選べる既製品は見当たらない
- 眼電位をメガネで読む研究がある（[20]、[21]、[22]）。
  目配せの誤作動の割合と、ウインクだけの精度は見つからなかった（未確認）
- **キーボードに手を置いたままの筋電は作らない**。
  打鍵の筋電が混ざって誤作動しやすく（[23]、[24]）、親指の動きは 4 種で 82.9% 止まり（[25]）。
  押す深さを測るキーボード（Wooting 80HE、$249.99、[26]）や、親指の下のキーに勝てない
- Meta の手首の筋電の研究（Nature 2025、[27]）は、つまみと手書き（毎分 20.9 語）を読む。
  打鍵中の力みは調べていない
- ErrP の 1 回ごとの正しさは 60〜80% で（[28]、[29]、[30]）、エージェントを止める合図にはできない。
  使うとしても記録に印を付ける程度
- 費用: 眼電位は BioAmp EXG Pill 1 枚 約 5,590 円（約 1 年前の記載）と電極・フレーム代。
  筋電は MyoWare 2.0 が 9,350 円
- 安全: 電池だけで動かし、充電中は付けない。
  腕と顔に同時に電極を付けない。
  G2 の本体に電極を足すことは勧めない

## 懐疑役の反論

- **結論**: 今の根拠では「自作でしかできない直感的な操作は無い」とすべき。
  試すとしても眼電位だけで、G2 の頭の動き（0 円）に勝てる場合に限る
- **眼電位へ**: G2 の動きのセンサーの値は、Even Hub の SDK でプラグインに流せる（[31]）。
  うなずきや首振りで「次・確定」を、手持ちの機器とソフトだけで作れる（推定）。
  まばたき 2 回の 1 時間あたりの誤検出は見つからない（未確認、[32]）。
  ウインクを繰り返すと目が疲れるという報告もある（[33]）
- **ErrP へ**: 研究室でも 1 回ごとの判定は 80% 前後（[34]）。
  AI の出力は流れて出るので、誤りに気づいた時刻が揃わず、さらに下がる（推定）。
  研究用の機材に約 20 万円かけて得るのは、操作ではなく「印」である
- **筋電へ**: 手を置いたままなら親指の下のキーで足りる。
  手を離した確定は、Wear OS 7 のダブルピンチの API（Pixel Watch 3 以降）で埋まる可能性がある（[5]）。
  「生データが取れない」は目的 E のすき間で、操作のすき間ではない

懐疑役の評価で 3 案を同じ軸に並べた（左から眼電位・ErrP・筋電）。

| 軸 | 評価 | 理由 |
|---|---|---|
| 直感的か | ○・△・○ | ErrP は操作ではなく候補を出すだけ |
| 既製品に無いか | △・◎・× | 眼電位は G2 の頭の動きと競る |
| 研究の根拠 | △・○・◎ | 眼電位は誤作動の数字が無い |
| 誤作動 | △・×・○ | ErrP は 3 回に 1 回外れる |
| 費用 | ◎・×・○ | 約 1 万円・約 20 万円・約 1 万円 |
| 安全 | △・○・○ | 目の近くに電極を付ける |
| 最初の夢に近いか | △・◎・△ | 脳波を使うのは ErrP だけ |

## 対立と決着

| 論点 | 対立 | 決着 |
|---|---|---|
| 自作でしかできない操作 | 生体信号役は眼電位、目的役は ErrP、製品役は筋電、懐疑役は「無い」 | 既製品に勝つ自作は見つからない。眼電位と ErrP を止める基準つきで試す |
| 眼電位の比べる相手 | 懐疑役は G2 の頭の動き（0 円） | 先に G2 の頭の動きをソフトで試し、それで足りない場面だけ眼電位を作る |
| ErrP | 目的役は唯一の根拠ある候補、懐疑役は精度と費用 | 操作の合図には使わない。「取り消しの候補を出す」試しとして、最後の段に置く |
| 筋電 | 製品役は手を置いたまま、生体信号役と懐疑役は作らない | 手を置いたままの筋電は作らない。手首の筋電は目的 E の題材として残す |
| 旧目的 | 目的役が組み直し | A1・C は作らず、D は評価の軸。F1（ErrP）と F3（目配せ）を足す |

## 変わった結論

- **自作の操作の目的を組み直した**。
  A1（机で選ぶ）と C（外で G2）は、ホットキーと R1 で足りるので作らない
- **「自作でしかできない直感的な操作」の候補は 2 つ**:
  - F3: G2 を見ながら、目配せで選ぶ（眼電位）。
    先に G2 の頭の動き（0 円）と比べる
  - F1: AI の誤りに気づいた脳の反応で、取り消しの候補を出す（ErrP）。
    精度と費用の壁が高いので、最後の段
- **正直な見立て**: 今の研究の根拠では、操作の速さや楽さで既製品やキーボードに勝つ自作は見つかっていない。
  自作の価値の中心は目的 E（作って学ぶ）で、F3・F1 は止める基準つきの試し

## 決着していない点

- G2 の頭の動き（0 円）で足りるか、眼電位が要る場面が残るか
- まばたき・目配せの 1 時間あたりの誤作動の基準と測り方
- 本人の Pixel Watch の世代（ダブルピンチの API が使えるか）
- 操作の答えが無いとき、主な目的を E（作って学ぶ）と書き直すか

## 出典

1. [Hackster: Mudra Link](https://www.hackster.io/news/wearable-devices-unveils-the-mudra-link-a-neural-interface-gesture-wristband-bcaa833ac8ef)
2. [mixed: Mudra Link](https://mixed-news.com/en/mudra-link-499-emg-wristband-bluetooth-hid-xreal-rokid/)
3. [Tap Strap 2（公式）](https://shop.tapwithus.com/products/tapwithus-tap-strap-2-wearable-keyboard-mouse-air-gesture-controller)
4. [Google: Pixel Watch 4 の手のジェスチャー](https://blog.google/products/pixel/pixel-watch-4-gestures-smart-reply-updates/)
5. [Android Developers Blog: One-handed gestures（2026-08）](https://android-developers.googleblog.com/2026/08/one-handed-gestures-wear-os.html)
6. [Apple WWDC23: Core Motion](https://developer.apple.com/videos/play/wwdc2023/10179)
7. [FASHIONSNAP: JINS MEME 一般販売終了](https://www.fashionsnap.com/article/2024-03-13/jins-meme-close/)
8. [muse-lsl](https://github.com/alexandrebarachant/muse-lsl)
9. [Meta Ray-Ban Display（日本のページ）](https://www.meta.com/jp/ai-glasses/meta-ray-ban-display/)
10. [Meta Neural Band（公式）](https://www.meta.com/ai-glasses/accessories/neural-band/)
11. [Notebookcheck: Kinesis](https://www.notebookcheck.net/Open-Source-Kinesis-reverse-engineers-Meta-s-Neural-Band-for-muscle-Mac-controls.1399361.0.html)
12. [Blackler・Hurtienne: 直感的な操作の定義の比較](https://dl.gi.de/items/6060f8f8-c4a0-4cc0-8066-d1f0e73a1dbd/full)
13. [Hutchins ほか: Direct Manipulation Interfaces](https://vis.csail.mit.edu/classes/6.859/readings/pdfs/Hutchins-DirectManipulationInterfaces.pdf)
14. [Ferrez・Millán: 1 回ごとの誤り検出](https://infoscience.epfl.ch/record/145987)
15. [視線によらない文字盤での ErrP](https://pmc.ncbi.nlm.nih.gov/articles/PMC3315432)
16. [Vi・Subramanian: Detecting Error-Related Negativity（CHI 2012）](https://users.sussex.ac.uk/~cv90/files/2012-CHI-ERN.pdf)
17. [動く前の予測の再検討（eLife）](https://elifesciences.org/reviewed-preprints/109913v2)
18. [日をまたぐ負担の推定の競技会](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10790860/)
19. [MIT Media Lab: AlterEgo](https://www.media.mit.edu/publications/alterego-IUI/)
20. [市販の眼電位メガネの比較（マルタ大学）](https://www.um.edu.mt/library/oar/bitstream/123456789/91738/1/Comparative%20performance%20analysis%20of%20a%20commercial%20wearable%20EOG%20glasses%20for%20an%20asynchronous%20virtual%20keyboard.pdf)
21. [ElectraSight（arXiv 2412.14848）](https://arxiv.org/pdf/2412.14848)
22. [電荷の変化でメガネの視線を読む（arXiv 2511.08279）](https://arxiv.org/html/2511.08279)
23. [Natural Typing Recognition via sEMG（arXiv 2109.10743）](https://arxiv.org/abs/2109.10743)
24. [On-Demand Myoelectric Control Using Wake Gestures（arXiv 2402.10050）](https://ar5iv.labs.arxiv.org/html/2402.10050)
25. [ThumbsUp（UIST 2015）](https://homes.cs.washington.edu/~jfogarty/publications/uist2015.pdf)
26. [Wooting 80HE（公式ストア）](https://checkout-us.wooting.io/products/wooting-80he)
27. [A generic non-invasive neuromotor interface（Nature 2025）](https://repository.cshl.edu/id/eprint/42049/)
28. [脊髄損傷の人の ErrP の非同期検出（arXiv 2011.13347）](https://arxiv.org/pdf/2011.13347)
29. [本人用なしの ErrP 分類（Frontiers 2024）](https://www.frontiersin.org/articles/10.3389/fnhum.2024.1390714/full)
30. [Muse で ErrP を検出（SFU）](https://vvise.iat.sfu.ca/pubs/mutasim2019detection)
31. [Even Hub: Device APIs](https://hub.evenrealities.com/docs/guides/device-apis)
32. [Gaze+Blink の誤選択（arXiv 2501.11540）](https://arxiv.org/html/2501.11540v1)
33. [ウインクの入力と目の疲れ（HCI Journal 2023）](https://api.crossref.org/works/10.1080%2F07370024.2023.2195850)
34. [Ferrez・Millán（IJCAI 2005）](https://infoscience.epfl.ch/record/83269/files/ferrez_2005_ijcai.pdf?version=1)

関連:

- [討論の入口](README.md)
- [ラウンド 5](round-05.md)
- [安全面](../design/safety.md)
