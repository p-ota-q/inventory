# 討論ラウンド 4: 在宅を前提に見直す

> - **結論**: 在宅を前提に目的を分け直し、待ち窓への移動はフックとホットキーを土台にした。
> - **読むとき**: 在宅の前提で何が変わったかを見るとき。
> - **判断ガイド**: [PC・デバイス](../../../guides/devices.md)

2026-12-21 21:47 からのラウンド 4 の記録。
本人の「基本在宅で、出社は週 1 回もない」という答えを受け、机の場面を自宅として、声・待ち窓への移動・体の負担を見直した。

> **考察（推測を含む）**。
> 各役は Claude のサブエージェントで、根拠は WebSearch の検索結果の要約と、Claude Code の公式ドキュメントによる。
> 価格は 2026-12-21 に検索で確かめた販売店や記事の表示で、公式の記載では確かめられていないものが多い。
> 確かめた日: 2026-12-21

## 加えた役

| 加えた役 | 理由 |
|---|---|
| 人間工学・アクセシビリティ | 在宅で長く PC を使うときの体の負担と、手を離したまま操作する支援技術の設計を借りるため |

音声インタフェース役と AI エージェント役が続けて参加し、懐疑役が 3 役に反論した。

## 各役の主張

### 自宅の声

- **目的 A を 2 つに分ける**。
  A1「次の操作を選ぶ」は声 △ のままで、本命はホットキーと PC 側の規則。
  A2「AI への自由な指示」は、自宅なら声 ○
- Claude Code には公式の音声入力 `/voice` があり、日本語に対応する（[1]）。
  押している間だけ録音し、既定では Enter を押すまで送らない。
  音声は Anthropic のサーバーで文字にされ、ローカルでは処理しない（[1]）
- 声は入力が速くても、直す時間で差が消えやすい（[2]、[3]）。
  AI への指示の長さで声と打鍵を比べた研究は見つからなかった（未確認）
- 道具:
  - Windows の Win+H はクラウドで処理する（[4]）。
    音声アクセスが日本語を端末内で処理するかは、更新履歴と FAQ で食い違い、未確認（[5]）
  - macOS は Apple シリコンなら端末内で処理する（[6]）。
    日本語がその対象かは未確認
- 声のない音への対策:
  - faster-whisper の声の区間の検出（`vad_filter`）は既定でオフなので、明示してオンにする（[7]）
  - 命令の照合には、CTC で読める認識器（parakeet-tdt_ctc-0.6b-ja）を優先する（[8]）
- 押して話すキーは、A2 ではキーボードの 1 キー、B では USB のフットペダル

### Claude Code の設定と待ち窓への移動

- **取り消せる操作だけを自動で通す設定は、公式の規則で書ける**（[9]）。
  規則は deny → ask → allow の順に効き、ask は自動で判断する auto mode でも確認を出す（[10]）
- auto mode は、ふつうの `git push` を既定で通す（[10]）。
  そこで `Bash(git push *)`・`rm`・`curl`・`WebFetch` を ask に入れる
- ただし、この規則は安全の境界にならない。
  `git -C . push` や `sh -c 'curl …'` のような書き方には当たらないと公式に書かれている（[9]）。
  外への送信を本当に止めるには、サンドボックスの通信の許可リストと組む
- 待ちを知る方法:
  - `Notification` の `permission_prompt` は約 6 秒、`idle_prompt` は約 60 秒待ってから届く（[11]）
  - すぐ知るには `PermissionRequest` と `Stop` のフックを使う（[11]）
  - フックは親の環境変数を受け継ぐので、端末のペインの番号や、`claude --name` で付けた窓のタイトルで「どの窓か」が分かる（[11]、[12]）
- 前に出す仕組みは、Windows は AutoHotkey v2、macOS は Hammerspoon（どちらも無料、[13]、[14]）。
  窓は 2×2 に固定し、`Ctrl+Alt+1〜4` で直接、`Ctrl+Alt+0` で最も古い待ちへ移る
- 組み込みの agent view（`claude agents`）は、入力待ちのセッションを上にまとめる（研究プレビュー、[15]）。
  「次に頼むこと」は、組み込みの prompt suggestions（会話から作る）で足り、PC の操作記録を渡さずに済む（[16]）
- 合格の基準（推定）:
  - 取り消せない操作が確認なしで通った回数 0
  - 「探す」時間の中央値 0.5 秒以下、違う窓が出た回数 0
  - 待ちの 9 割以上に、マウスを使わずに移れる

### 人間工学・アクセシビリティ

- **D を「疲れ」ではなく「体の負担」で測り直す**。
  基準は、マウスを使う時間（週 30 時間を超えると危険が上がったという報告がある、[17]）と、60 分を超えて座り続けた回数
- 入力を分散すると負担が減るという直接の根拠は見つからなかった（未確認）。
  声でも、使い始めて 1 年以内に喉の不調が出た少数例の報告がある（[18]）
- 在宅の日は座る時間が長い。
  ドイツの研究で 1 日 378 分（[19]）、フィンランドでは出社日より約 45 分長い（[20]）
- ソファで定期的に働く人は 45% という調査がある（米国 1,520 人、業者の依頼調査で質は低い、[21]）。
  これを根拠に、B を A と同じ重みに上げると主張した
- 支援技術から借りる設計:
  - 画面に番号やグリッドを重ねて、番号を言って選ぶ（Windows の音声アクセス・macOS の音声コントロール、[22]、[23]）
  - 合図の強さを本人が選べるしきい値（macOS の表情での操作、[24]）
  - スキャン＋1 スイッチ（本人の G2 の自動送りがすでにこの形）
- WowMouse は Pixel Watch 2 から対応し、Pixel Watch 3 は対応と書く記事がある（[25]、[26]）。
  開発元は「Pixel Watch ではタップの検出が安定しない」と書いている（[27]）。
  Pixel Watch 4 は未確認
- 買える道具（販売店・記事の表示）:
  - 3 連フットペダル（国内）: 税込 3,480〜5,980 円（[28]）
  - 電動昇降デスク: 通常 57,000 円の例（[29]）。
    座る時間は 1 日 57 分減るが（[30]）、症状を減らす効果は示されていない（[31]）

## 懐疑役の反論

1. **`/voice` はクラウドで文字にする**。
   ラウンド 3 の「声は PC で文字にし、残さない」とぶつかる。
   音声の保持の期間は公式に書かれておらず、未確認（[1]、[32]）
2. **agent view は研究プレビューで、画面とキーは変わりうる**（[15]）。
   Windows での動きもほとんど書かれていない。
   土台にせず予備にする
3. **「80 字以上の指示なら声が勝つ」には出典がない**
4. **B を A と同じ重みにする根拠が弱い**。
   業者の調査と、座る時間からの飛躍である
5. **足は手より反応が遅い**。
   足のマウスは練習しても手の装置に及ばなかった研究がある（[33]、[34]）
6. **ラウンド 4 の 3 役とも、目的 E（自作）を扱っていない**。
   このままでは、本人の「作ってみたい」が計画から消える

## 対立と決着

| 論点 | 対立 | 決着 |
|---|---|---|
| 声の処理場所 | 音声役は 0 円の `/voice`、懐疑役は「クラウドで文字にする」 | ローカルの押して話す方式を既定にし、`/voice` は比べる相手にする。使うかは本人が決める |
| 目的 A | 音声役は A1・A2 に分ける | 分ける。A1 はホットキーと規則、A2 は声 |
| 待ち窓への移動 | AI 役は agent view を先に、懐疑役は研究プレビュー | 土台はフックと待ち行列のホットキーにし、agent view は試すだけにする |
| B の重み | 人間工学役は A と同じ、懐疑役は根拠が弱い | 上げない。2 週の記録に「離れている時間」と「座り続けた回数」を足し、回数が分かってから決める |
| フットペダル | 音声役・人間工学役は買う、懐疑役は足は遅い | B の回数が分かってから買う |
| 目的 E | 3 役とも扱わず、懐疑役が指摘 | E の最初の題材を「B での却下・確定」にし、筋電 1ch とペダルを比べる |
| 許可の規則 | 規則で書けるが、安全の境界にならない | ask の規則に加え、サンドボックスの通信の許可リストと組む |

## 変わった結論

- **目的 A を A1（選ぶ）と A2（AI への自由な指示）に分けた**。
  在宅なら A2 は声 ○
- **D を「体の負担」（マウスの時間・座り続けた回数）で測る**
- **待ち窓への移動の土台はフックとホットキー**。
  窓は 2×2 に固定し、1 キーで最も古い待ちへ移る
- **目的 E の最初の題材は、B での「却下・確定」を筋電 1ch で**。
  同じ操作をフットペダルや R1 と比べる

## 決着していない点

- 声をクラウドで文字にしてよいか、同居人がいる場で声を出せるか（本人に確かめる）
- 本人の OS
- B の回数（キーボードから離れている時の操作が 1 日に何回あるか）
- `acceptEdits` のときに ask の規則が `rm` の自動承認より優先されるか（未確認）
- 音声アクセスが日本語を端末内で処理するか

## 出典

1. [Claude Code: Voice dictation](https://code.claude.com/docs/en/voice-dictation)
2. [StepWrite（arXiv 2508.04011）](https://arxiv.org/pdf/2508.04011)
3. [米空軍の音声入力の研究（DTIC）](https://apps.dtic.mil/sti/pdfs/ADA374225.pdf)
4. [HP: Windows 11 の音声入力](https://jp.ext.hp.com/techdevice/windows11/Voice_input/)
5. [音声アクセスの更新履歴](https://support.microsoft.com/en-US/accessibility/windows/voice-access/history-of-voice-access-updates)
6. [Apple: Mac で音声入力する](https://support.apple.com/guide/mac-help/mh40584)
7. [faster-whisper の VAD の議論](https://github.com/SYSTRAN/faster-whisper/issues/843)
8. [parakeet-tdt_ctc-0.6b-ja](https://huggingface.co/nvidia/parakeet-tdt_ctc-0.6b-ja)
9. [Claude Code: Configure permissions](https://code.claude.com/docs/en/permissions)
10. [Claude Code: Permission modes](https://code.claude.com/docs/en/permission-modes)
11. [Claude Code: Hooks](https://code.claude.com/docs/en/hooks)
12. [Claude Code: terminalTitleFromRename](https://code.claude.com/docs/en/settings-reference#terminaltitlefromrename)
13. [AutoHotkey の WinTitle](https://www.autohotkey.com/docs/v2/lib/WinActive.htm)
14. [Hammerspoon hs.window](https://www.hammerspoon.org/docs/hs.window.html)
15. [Claude Code: Agent view](https://code.claude.com/docs/en/agent-view)
16. [Claude Code: Prompt suggestions](https://code.claude.com/docs/en/interactive-mode#when-claude-code-skips-suggestions)
17. [マウスの使用時間と症状](https://pubmed.ncbi.nlm.nih.gov/14759747/)
18. [音声認識の使用と喉の不調](https://www.ioa.org.uk/system/files/proceedings/cg_de_bruijn_sp_whiteside_pa_cudd_d_syder_km_rosen_l_nord_speech_recognition_based_human_compute.pdf)
19. [在宅の座る時間（ドイツ）](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12282600/)
20. [在宅の日と出社日の座る時間（フィンランド）](https://www.sjweh.fi/article/4228)
21. [在宅でソファやベッドで働く調査](https://www.mentalfloss.com/article/650276/remote-work-from-home-bed-office)
22. [Windows の音声アクセスで画面の項目を操作する](https://support.microsoft.com/en-US/accessibility/windows/voice-access/use-voice-to-interact-with-items-on-the-screen)
23. [macOS の音声コントロール](https://support.apple.com/en-asia/guide/mac-help/mchl26854b08/12.0/mac)
24. [macOS の表情での操作](https://support.apple.com/en-il/guide/mac-help/mchl7b437b35/11.0/mac)
25. [WowMouse の Pixel Watch 2 対応](https://www.androidcentral.com/wearables/wowmouse-now-lets-you-use-your-pixel-watch-2-as-a-computer-mouse)
26. [WowMouse の対応機種の記事（2025）](https://techpp.com/2025/07/03/wowmouse-control-your-smart-tv-with-your-smartwatch/)
27. [WowMouse のアプリの説明](https://www.apkmirror.com/?p=5848634)
28. [3 連フットペダルの販売ページ](https://shop.tsukumo.co.jp/goods/4580749730827/)
29. [電動昇降デスクの記事](https://www.gdm.or.jp/pressrelease/2026/0520/635363)
30. [昇降デスクと座る時間](https://pubmed.ncbi.nlm.nih.gov/29926475/)
31. [Cochrane: 職場の座る時間を減らす介入](https://www.cochrane.org/CD012487)
32. [Claude Code: Data usage](https://code.claude.com/docs/en/data-usage)
33. [手と足の反応時間](https://pmc.ncbi.nlm.nih.gov/articles/PMC4109600)
34. [足のマウスと手のトラックボール](https://rd.springer.com/chapter/10.1007/978-3-642-02556-3_57)

関連:

- [討論の入口](README.md)
- [ラウンド 3](round-03.md)
- [安全面](../design/safety.md)
