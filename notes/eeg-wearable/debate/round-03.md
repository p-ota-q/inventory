# 討論ラウンド 3: 明日から動ける計画にする

> - **結論**: 遠隔承認は作らず、評価は軽くし、自作の筋電は国内品の 1ch から始める形にした。
> - **読むとき**: 記録・評価・部品表・承認の決め方を見るとき。
> - **判断ガイド**: [PC・デバイス](../../../guides/devices.md)

2026-12-21 14:47 からのラウンド 3 の記録。
ラウンド 2 の結論を、記録のとり方・評価のしかた・部品表・承認の仕組み・日本語の声まで具体にした。

> **考察（推測を含む）**。
> 各役は Claude のサブエージェントで、根拠は WebSearch の検索結果の要約による（本文を読めていない文献が多い）。
> 価格は 2026-12-21 に検索で確かめた販売ページの記載で、1 ドル = 162 円で円にした。
> 確かめた日: 2026-12-21

## 加えた役

| 加えた役 | 理由 |
|---|---|
| 組み込み・電気安全 | 目的 E の自作を、安全に作れる部品表に落とすため |
| プライバシー・セキュリティ | 操作の記録と、AI の承認を G2 に送る仕組みの危険を詰めるため |
| 計測と評価の方法 | 本人 1 人の実験で、新しい方法が良いかを正しく判断するため |

音声インタフェース役は続けて参加し、日本語の声を調べた。
懐疑役は 4 役の計画に反論した。

## 各役の主張

### 組み込み・電気安全

- **電源は電池＋BLE を必須にする**。
  USB アイソレータは、配線でデバッグするときだけの予備にする
- 医用機器の規格（IEC 60601-1）では、体に付ける部分の漏れ電流は正常時 100µA・故障時 500µA が上限（二次資料、[1]）。
  個人では測れないので、「商用電源への経路を作らない」と読み替える
- USB アイソレータの IC（ADuM3160）の評価ボードは、高電圧での安全が認定されていない（[2]）。
  医用の絶縁の代わりにはならない
- 決まり:
  - 電池は保護回路つきの単セルにし、電極を付けたまま充電しない
  - 書き込みの USB は、電極を外してから挿す
  - PC は BLE で受けるだけにする
- 筋電は 400〜450Hz 付近まで成分があり、1kHz ほどで標本化したい（[3]）。
  OpenBCI Ganglion は BLE の既定が 200Hz で足りず、約 10 万円するため勧めない（[4]）
- 技適つきのマイコンの候補:
  - Seeed XIAO ESP32S3（税込 1,456 円）。
    Seeed の認証文書に認証書番号がある（[5]、[6]）
  - M5Stack AtomS3 Lite（税込 1,793 円）。
    販売ページに「技適マークは筐体側面」とある（[7]）
- 番号は総務省の技適の検索で引き、手元の本体の表示と照らして確かめる（[8]）
- 帯域: 4ch × 1kHz × 16bit で 64kbps。
  ESP32 の BLE は最大約 700kbps で、余裕は約 10 倍（[9]）
- 部品表は BioAmp EXG Pill ×4 で約 35,000 円（推定を含む）
- 最初の週末は 4 段で進める:
  1. 1ch を電池で読む
  2. ゲル電極で、握ると振幅が上がるのを見る
  3. 4ch・1kHz に増やす
  4. 4 種の動きを各 20 回記録して分類する

### プライバシー・セキュリティ

- **記録するもの**: 前面の窓が変わった時刻、実行ファイル名、窓のタイトルの鍵つきハッシュの先頭 8 文字、最後の入力からの秒数、承認待ちの時刻とツールの種類
- **記録しないもの**: タイトルの平文・URL・打鍵の中身・画面。
  低レベルのキーボードフックも使わない（キーロガーと同じ形になる）
- 取り方:
  - Windows は `SetWinEventHook` と `GetLastInputInfo`（[10]、[11]）
  - macOS は `NSWorkspace` の通知。
    窓のタイトルには画面収録の権限が要るので、タイトルを取らない（[12]）
- ActivityWatch は窓のタイトルを平文で残す（[13]）。
  `exclude_title` の設定が効かなかった報告もある（[14]）
- 保存はユーザーのフォルダだけ（クラウド同期の外・ディスク暗号化）。
  生の記録は 30 日で消し、メモに載せるのは集計だけにする。
  勤務先の PC では記録しない
- OWASP は、間接の乗っ取り（プロンプトインジェクション）を確実に防ぐ方法はないとし、権限を最小にするよう勧める（[15]）。
  予測は LLM なしの規則で始める
- **G2 から遠隔で通せるのは、取り消せる操作だけにする**。
  削除・`git push`・外への送信は、G2 では「却下」と「PC で見る」しか出さない
- Claude Code のフックの決まり（[16]）:
  - 入力の書き換え（`updatedInput`）と、許可の規則の追加（`updatedPermissions`）は使わない
  - 失敗や無応答は拒否にする
  - 要求ごとに 1 回限りの番号と 60 秒の期限をつける
- Tailscale は Serve でつなぎ、インターネットへ公開する Funnel は使わない（[17]）
- G2 標準の文字起こしは音声をクラウドに送ると公式に書かれている（[18]）。
  自作アプリでは、押している間の音声だけを PC に送って文字にし、ファイルに残さない

### 計測と評価の方法

- 懐疑役の「1 週間では足りない」は正しい。
  新しさの効果が続く長さは、研究によって 2 週〜約 3 か月ある（[19]）
- 1 回の切り替えを「休止（最後の入力 → 合図）」「探す（合図 → 目当てが前面）」「気付き遅れ（AI が待つ → 合図）」に分け、成功の基準は「探す」区間で判定する
- 窓が前面になった時刻はイベントで取る（Windows は `EVENT_SYSTEM_FOREGROUND`、[20]）。
  ActivityWatch は一定間隔で見に行く方式で、1.5 秒の判断には粗い（[21]）
- 実験の形:
  - PC の規則は、半日ごとに無作為で入れ替える交互処置で、約 2 週
  - 慣れが要る方法（R1・筋電・視線）は、慣らしのあと ABAB で、計 4〜6 週
- 単一事例の基準では、各相に 5 点以上・効果の実証 3 回以上で強い証拠になる（WWC、[22]）
- 時間は日ごとのブートストラップで、中央値の比の 95% 区間を出す
- 合格: 比の上限が 1.0 未満で、点推定が 0.8 以下。
  誤作動は 20 時間で 12 回までなら「1 時間に 1 回以下」と言える（筆者の計算）
- 停止の基準は試験の前に書いて残す。
  取り消せない操作の誤作動が 1 回でもあれば、すぐやめる

### 日本語の声

- 日本語の通常の声では、Whisper turbo・ReazonSpeech で学習した parakeet・kotoba-whisper のどれも文字誤り率 5〜16% の帯にある（[23]、[24]、[25]）。
  差は試験の音声の違いより小さいので、選ぶ基準は速さにする
- Windows 11 の音声アクセスは日本語に対応し、オフラインで使える（[26]）
- 日本語のささやき声の認識率の研究は見つからなかった（未確認）。
  本人の録音で測るまで、人前では使わない
- 命令の分け方: 1 つの認識器で文字にし、定型の命令表（20 語ほど）と照合する。
  一致すれば実行し、しなければ自由な指示として AI に渡して、G2 で確定してから実行する
- 押して話す流れの遅延は、GPU で直接つながれば 0.4〜0.7 秒、CPU で中継を通ると 1〜2 秒（推定、[27]）
- 外で音声検索をするのが恥ずかしい人は 7 割超（2017、[28]）
- **評価を変える**: A は ×（職場で声を出す前提が成り立たない）、B は ○（自宅のみ）、C は ○（一人のとき）

## 懐疑役の反論

1. **記録の仕様が 2 役で食い違っている**。
   評価役は Alt+Tab のキーを取るとするが、プライバシー役はキーボードフックを使わない。
   フックなしでは、どのキーで切り替えたかは分からない（推定）
2. **評価の計画（4〜6 週）は、趣味の 1 人には重すぎる**。
   やり終えなければ結果が出ない（[29]）。
   しかも、Alt+Tab で 3.2 秒・窓を前面にするまで中央値 3.8 秒という現場の記録があり（[30]）、1.5 秒の判定は測る前からほぼ決まっている（推定）
3. **取り消せる操作だけを G2 で承認するなら、遠隔承認は作らなくてよい**。
   取り消せる操作は、Claude Code の許可の規則で自動で通せる（推定、公式の設定で要確認）。
   残る価値は通知と却下だけ
4. **BioAmp EXG Pill の入手が確かでない**。
   $35 は古い記載で、DigiKey は在庫 0 だった（[31]）。
   国内では MyoWare 2.0 が税込 9,350 円で買える（[32]）。
   ただし電源用のシールドは販売終了
5. **技適の番号は、手元の本体で確かめるまで「確認済み」と書かない**。
   AtomS3 Lite は筐体に技適マークがあり、確かめやすい
6. **声の A を × にしたのは、職場で働く前提に頼りすぎている**。
   自宅で働く日が多ければ △ のままでよい。
   一方、誤った出力への備えは弱い。
   Whisper large-v3 は声のない音のほぼ全部で文を作り、CTC 系は 13.5% だった（[33]）

根拠が一番弱い主張として、次の 3 つを挙げた。

- 音声役の「parakeet が Whisper より正確」（個人の 100 発話で、学習データと同系の試験）
- 評価役の数の閾値（記録との一致 80%・効果が 7 割残る・1 日 30 回など。出典なし）
- 組み込み役の部品表 約 35,000 円（主な部品の価格が古い）

## 対立と決着

| 論点 | 対立 | 決着 |
|---|---|---|
| 記録のとり方 | 評価役はキーの種類も取る。プライバシー役はキーボードフックを使わない | フックは使わない。前面の窓の変化・離席の秒数・承認待ちの時刻だけをとる |
| 記録の道具 | プライバシー役は自作の小さな記録器、懐疑役は既存の ActivityWatch | 既存の道具で始め、タイトルが残っていないかをデータベースを開いて確かめる。残るなら自作に替える |
| 評価の重さ | 評価役は 4〜6 週、懐疑役は「続かない」 | 慣らし 3 日のあと 1 週ずつ比べ、差が小さいときだけ延ばす |
| 1.5 秒の判定 | 評価役は測ってから、懐疑役は現場の記録で決まっている | 現場の記録（3.2〜3.8 秒）から、最初から PC 側の規則を試す |
| 遠隔承認 | プライバシー役は取り消せる操作だけ、懐疑役は作らなくてよい | 作らない。G2 には通知と「却下」「PC で見る」だけを出す |
| 筋電の部品 | 組み込み役は BioAmp ×4 の輸入、懐疑役は国内品 | 国内で買える MyoWare 2.0 を 1 つ買い、1ch の信号を見てから 4ch 分を決める |
| 声の A | 音声役は ×、懐疑役は働く場所次第 | 働く場所を聞くまで「職場 ×・自宅 △」とする |

## 変わった結論

- **遠隔承認は作らない**（ラウンド 2 は「取り消せない承認は 2 段で確定」）。
  G2 には通知と却下だけを出す
- **評価は軽くする**。
  今の手段と新しい方法を 1 週ずつ比べ、差が小さいときだけ延ばす
- **最初の 2 週の記録は、計画の分かれ道ではなく比較の基準にする**。
  現場の記録から、窓を探す時間は 1.5 秒を超える見込みが高いため
- **自作の筋電は、国内品の 1ch から始める**
- **声は A では職場 ×・自宅 △、C は一人のときだけ**。
  声のない音から文が作られるのを防ぐため、声の区間の検出（VAD）を前に置き、CTC 系の認識を優先する
- **精密な時間は、自作のホットキーが自分で残す分だけでとる**

## 決着していない点

- 本人の働く場所（自宅と職場の割合）。
  声の評価と、記録を勤務先の PC でとらない決まりに関わる
- Claude Code の許可の規則で、取り消せる操作だけを自動で通せるか（公式の設定で確かめる）
- 4ch を MyoWare 2.0 ×4（約 37,400 円）にするか、BioAmp を輸入するか
- 日本語のささやき声と、短い命令での誤った出力の率
- 判断の表の数の閾値（記録を見てから決め直す）

## 出典

1. [Delta: 医用電源の漏れ電流](https://psu.deltaww.com/en/industry-know-how/leakage-current-considerations-for-medical-power-supplies)
2. [ADI の USB アイソレータ一覧](https://www.analog.com/jp/product-category/isolated-usb.html)
3. [Standards for Reporting EMG Data](https://edisciplinas.usp.br/pluginfile.php/4174604/mod_resource/content/3/Standards-for-Reporting-EMG-Data.pdf)
4. [OpenBCI Ganglion の SDK](https://docs.openbci.com/Ganglion/GanglionSDK/)
5. [Seeed の認証文書](https://files.seeedstudio.com/Seeed_Certificate/documents_certificate/113991115-TELEC.pdf)
6. [スイッチサイエンス: XIAO ESP32S3](https://www.switch-science.com/products/8968)
7. [スイッチサイエンス: AtomS3 Lite](https://www.switch-science.com/products/8778)
8. [総務省 技適の検索](https://www.tele.soumu.go.jp/giteki/SearchServlet?pageID=js01)
9. [Espressif BLE FAQ](https://docs.espressif.com/projects/esp-faq/en/latest/software-framework/bt/ble.html)
10. [SetWinEventHook](https://learn.microsoft.com/et-ee/windows/win32/api/winuser/nf-winuser-setwineventhook)
11. [GetLastInputInfo](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-getlastinputinfo)
12. [macOS で窓の名前を取る権限](https://developer.apple.com/forums/thread/126860)
13. [ActivityWatch の保存場所](https://docs.activitywatch.net/en/latest/directories.html)
14. [exclude_title が効かない報告](https://forum.activitywatch.net/t/help-needed-applying-config-change-to-aw-watcher-window-toml/3864)
15. [OWASP LLM01:2025](https://genai.owasp.org/llmrisk/llm01-prompt-injection/)
16. [Claude Code のフック](https://code.claude.com/docs/en/hooks)
17. [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve)
18. [Even Realities のプライバシーセンター](https://www.evenrealities.com/en-DE/privacy-center)
19. [新しさの効果の長さ](https://pmc.ncbi.nlm.nih.gov/articles/PMC6952057)
20. [前面のプロセスの記録（Microsoft Dev Blogs）](https://devblogs.microsoft.com/oldnewthing/20131202-00/?p=2503)
21. [ActivityWatch の設定](https://docs.activitywatch.net/en/latest/configuration.html)
22. [WWC の単一事例デザインの基準](https://ies.ed.gov/ncee/WWC/Docs/ReferenceResources/wwc_scd.pdf)
23. [日本語の音声認識の比較（Classmethod）](https://dev.classmethod.jp/articles/japanese-asr-l40s-fleurs-benchmark/)
24. [parakeet と Whisper の個人の比較](https://github.com/notokeisho/voxtype/pull/34)
25. [kotoba-whisper v2.0](https://huggingface.co/kotoba-tech/kotoba-whisper-v2.0)
26. [Windows の音声アクセスの FAQ](https://support.microsoft.com/ja-jp/Accessibility/windows/voice-access/voice-access-frequently-asked-questions-faqs)
27. [Tailscale の接続の種類](https://tailscale.com/kb/1257/connection-types)
28. [外での音声検索の調査（ITmedia）](https://www.itmedia.co.jp/mobile/articles/1710/05/news127.html)
29. [Digital N-of-1 Trials](https://arxiv.org/pdf/2412.15076)
30. [The Hidden Cost of Window Management](https://arxiv.org/pdf/1810.04673)
31. [DigiKey: BioAmp EXG Pill](https://www.digikey.de/en/products/detail/upside-down-labs/0047/19525716)
32. [スイッチサイエンス: MyoWare 2.0](https://www.switch-science.com/products/10492)
33. [Whisper の非音声での誤出力](https://arxiv.org/abs/2501.11378)

関連:

- [討論の入口](README.md)
- [ラウンド 2](round-02.md)
- [安全面](../design/safety.md)
