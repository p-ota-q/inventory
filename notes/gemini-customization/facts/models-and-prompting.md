# Gemini のモデルと、指示の効き方

> - **結論**: アプリのモデルは数か月ごとに替わり、公式は直接的で制約のはっきりした書き方を勧めている。
> - **読むとき**: Gemini のモデルの違いと、公式の指示の書き方を確かめるとき。
> - **判断ガイド**: [AI ツール](../../../guides/ai.md)

> **事実のまとめ**。
> Gemini アプリで選べるモデルと、Google が公式に示している「指示の書き方」を出典つきで並べる。
> どう使い分けるかの考察は [design/layering.md](../design/layering.md) に分ける。
> 調べた日: 2026-12-06（2026-12-11 に公式のヘルプとリリースノートで見直した）。
> 書き方の指針は **API 向け**の公式ドキュメント（aistudio.google.com/docs。ai.google.dev から転送される）で、アプリ向けの指針は見つからなかった。

## まとめ

- **アプリのモデルは数か月ごとに入れ替わる**。
  2026 年だけで 3.1 Pro（2 月）→ 3.5 Flash（5 月）→ 3.6 Flash（7 月）→ 4 Argon（10 月）→ 4 Neon（11 月、二次情報）
- **Google AI Pro のピッカー**: 「自動モード」「日々の暮らしをサポート（4 Hydrogen）」「詳細な分析（4 Neon）」「コードと複雑な作業（4 Carbon、鍵付き）」。
  2026-12-06 に日本語の Web 版で確認した。
  **最初に見たときは思考レベルを選ぶ項目は無く、同じ日の後半には 4 Neon・4 Hydrogen で「思考レベル」（低・標準・高）が出るようになった**
- **「自動」は多くの質問を軽いモデルに回す**という報告がある（二次情報）。
  **利用上限に達すると Flash-Lite に落ちる**（公式）
- **公式の書き方の指針（Gemini 3・4）**
  - 直接的に、構造をつけて、制約をはっきり書く。
    説得するような言い回しは要らない
  - **既定で簡潔**。
    会話的・詳しい回答がほしいときは明示的に頼む
  - ペルソナ・制約・出力の形は、システム指示か冒頭に置く
  - 例（few-shot）を入れることを勧める。
    多すぎると例に引きずられる
  - 曖昧な言葉は定義する。
    指示を詰め込みすぎず分ける
  - 内部で考えるので、回答の中に推論の手順を書かせる必要はない
- **Flash と Pro で指示の守り方が違うかは、公式に書かれていない**。
  モデルごとの差は、アプリで試して確かめるしかない

---

## 1. アプリで選べるモデル

### 公式のリリースノートで確かめられたもの

| 日付 | モデル | 対象 |
|---|---|---|
| 2026-02-12 | 3 Deep Think（強化） | Ultra |
| 2026-02-19 | 3.1 Pro（ピッカーの「Pro」） | 全ユーザー。Pro・Ultra は上限が高い |
| 2026-05-19 | 3.5 Flash | 全ユーザー |
| 2026-07-21 | 3.6 Flash | 全ユーザー |
| 2026-10-13 | 4 Argon（複雑な作業向け） | Google AI Pro・Ultra |
| 2026-11-17 | 4 Hydrogen（Gemini タスクで使用） | Gemini タスクの記載のみ |

出典: [リリースノート]

### アプリの画面で確かめたもの（2026-12-06）

Google AI Pro のアカウントで、日本語の Web 版（gemini.google.com）のモデルの選択を開いた。

| 表示 | 補足 | 状態 |
|---|---|---|
| 自動モード | ユーザーのニーズに適応 | 選ばれていた |
| 日々の暮らしをサポート | 4 Hydrogen | 選べる |
| 詳細な分析 | 4 Neon | 選べる |
| コードと複雑な作業 | 4 Carbon | 鍵付き（Ultra のみ） |

- 思考レベルを選ぶ項目は無かった（各モデルにカーソルを合わせても出ない）
- 選んだモデルが次のチャットに引き継がれるかは試していない

### プランごとのモデル（公式のプランのページ）

2026-12-11 に [プラン] で確かめた。

| プラン | アプリで使えるモデル |
|---|---|
| AI Plus | 4 Hydrogen |
| AI Pro | 4 Neon・4 Hydrogen |
| AI Ultra | 4 Carbon・4 Neon・4 Hydrogen |

- AI Pro でも、検索の AI モードでは 4 Carbon を使える
- 鍵付きの 4 Carbon が Ultra のみなのは、このページと合う

同じ日の後半に見たときの変化:

- **思考レベル**: 4 Neon か 4 Hydrogen を選ぶと、ピッカーの下に「思考レベル」が出るようになった。
  選べるのは「低（高速かつ効率的）」「標準（バランスを取って詳しく）」「高（徹底的に詳しく）」。
  自動モードを選んでいるときは出ない。
  4 Neon は「低」になっていた
- **4 Neon が答えない**: どの質問にも「大規模言語モデルとしてまだ学習中」「テキストベースの AI です」のような定型の断りを返すようになった。
  思考レベルを変えても、時間を置いても直らなかった。
  自動モードと 4 Hydrogen は答えた

### 二次情報（公式で確かめられていない）

- 2026-11-18 に 4 Neon が出て、AI Pro のピッカーで 4 Argon と古い Pro に置き換わった。
  順次展開 [notebookcheck]・[theaiconsultinglab]・[9to5google]
- 4 Carbon は 2026-11-10 から Ultra のアプリに出た [9to5google-carbon]
- ピッカーの表示は「自動」「Everyday help（Hydrogen）」「Deeper analysis（Neon）」「Code & complex work（Carbon）」[theaiconsultinglab]
- 思考の深さが独立したモードではなく、ピッカーの中の「思考レベル（低・中・高）」になったという報告がある [datapopcorn]・[izzedo]
- 「自動」では多くの質問が Flash-Lite に回り、難しいものだけ Flash や Pro が使われるという報告がある [techbloat]

### 利用上限 [16275805]

| プラン | 上限 | コンテキスト |
|---|---|---|
| 無料 | 標準 | 32k トークン |
| AI Plus | 標準の 2 倍 | 128k |
| **AI Pro** | **標準の 4 倍** | **100 万** |
| AI Ultra | AI Pro の 5 倍または 20 倍 | 100 万 |

- 上限は計算量で決まり、5 時間ごとに戻る（週の上限まで）
- 上限に達したあとは **Flash-Lite** で答える

## 2. 公式の書き方の指針（API 向け）

出典: [prompting-strategies]・[gemini-3.6]・[hydrogen]・[neon]・[carbon]

- **書き方**: Gemini 3 は「直接的で、構造があり、タスクと制約をはっきり決めた」プロンプトによく応える。
  説得するような言葉は避ける
- **長さの既定**: Gemini 3 は既定で直接的・効率的に答える。
  会話的・詳しい回答がほしいなら、指示で明示的に頼む必要がある
- **ペルソナ**: 役割（ペルソナ）・制約・出力の形は、システム指示か、プロンプトの冒頭に置く
- **長い文脈**: 文脈を先に、具体的な指示や質問は最後に置く
- **構造**: XML 風のタグか Markdown の見出しを使い、1 つのプロンプトの中では形式をそろえる
- **例**: few-shot の例を常に入れることを勧める。
  例が明確なら指示を減らせる。
  多すぎると過剰に合わせる
- **曖昧さ**: 曖昧な言葉は定義する
- **分割**: 多くの指示を 1 つに詰めず、分ける
- **推論**: Gemini 3・4 は内部で考えるので、回答の中で手順を書かせる必要は一般に無い
- **温度など**: 4 と 3.6 以降は temperature・top_p・top_k を無視する。
  代わりにシステム指示で明示的な決まりを書く
- **否定形**: 「すること・しないこと」を伝えられる、とだけある。
  肯定形と否定形のどちらが効くかの指針は無い

### 思考レベル（API）

| モデル | 選べる値 | 既定 |
|---|---|---|
| 4 Carbon | low・medium・high | medium |
| 4 Neon | low・medium・high・xhigh | high |
| 4 Hydrogen | low・medium・high・xhigh | high |
| 3.6 Flash | — | medium |

- Hydrogen の xhigh は、簡単な質問で考えすぎることがある
- 「品質の基準を満たす最も低いレベルを選ぶ」ことを勧めている（Carbon）

### モデルごとに書かれている特徴

| モデル | 指示・正確さに関わる記述 |
|---|---|
| 4 Hydrogen | 足りない文脈を推測せず指摘する。でっち上げが 3.8 Flash の 5 分の 1 未満 |
| 4 Neon | でっち上げと手抜きを最小にする |
| 4 Carbon | 出力のスキーマに厳密に従う |
| 3.6 Flash | 指示に従う力が上がった |
| 3.5 Flash-Lite | 複数ターンでの指示の守り方とペルソナの一貫性が、3.1 Flash-Lite より強い |

### API のモデル一覧（2026-12 時点）[models]

- 4 Argon は非推奨。
  2026-12-15 から 4 Carbon に転送される（料金は Carbon と同じ）[carbon]
- 4 Hydrogen は無料枠でも使える。
  日常の作業の既定とされている
- アプリのリリースノートに無い 3.8 Flash が、API では安定版として載っている

## 3. アプリと API の違い

- アプリには Google の土台の指示があり、利用者の指示はその上に重なる。
  土台の中身は公開されていない
- 上の指針はすべて API 向けで、アプリでそのまま同じに動くとは書かれていない
- 本人の Gemini アプリ（同じアカウント・メモリー・Google 連携）で使う前提なら、確かめる場所はアプリになる

---

## 確認できなかったこと

- 選んだモデルが次のチャットに引き継がれるか
- モバイルアプリのピッカーが Web 版と同じか
- Flash と Pro（Hydrogen と Neon）で、利用者の指示の守り方が違うか
- 長い指示がどこから効きにくくなるか

## 出典

- [リリースノート] [Gemini Apps release updates](https://gemini.google/release-notes/)
- [16275805] [Gemini Apps limits & feature availability](https://support.google.com/gemini/answer/16275805?hl=en)
- [prompting-strategies] [Prompt design strategies](https://aistudio.google.com/docs/prompting-strategies)
- [gemini-3.6] [What's new in Gemini 3.6](https://aistudio.google.com/docs/whats-new-gemini-3.6)
- [hydrogen] [What's new in Gemini 4 Hydrogen](https://aistudio.google.com/docs/whats-new-gemini-4-hydrogen)
- [neon] [What's new in Gemini 4 Neon](https://aistudio.google.com/docs/whats-new-gemini-4-neon)
- [carbon] [What's new in Gemini 4 Carbon](https://aistudio.google.com/docs/whats-new-gemini-4-carbon)
- [models] [Models](https://aistudio.google.com/docs/models)
- [プラン] [Google AI のプラン](https://gemini.google/plans/)
- [9to5google] [Gemini 4 Neon の発表](https://9to5google.com/2026/11/18/gemini-4-neon-announcement/)（二次情報）
- [9to5google-carbon] [Gemini アプリの 4 Carbon](https://9to5google.com/2026/11/10/gemini-app-4-carbon/)（二次情報）
- [notebookcheck] [Gemini 4 Neon replaces Argon for Google AI Pro subscribers](https://www.notebookcheck.net/Gemini-4-Neon-replaces-Argon-for-Google-AI-Pro-subscribers.1454281.0.html)（二次情報）
- [theaiconsultinglab] [Which Gemini Model Should I Use?](https://theaiconsultinglab.com/which-gemini-model-to-use/)（二次情報）
- [datapopcorn] [Gemini 4 Argon を Pro プランで試す](https://datapopcorn.ai/blog/en/gemini-4-argon-review)（二次情報）
- [izzedo] [Gemini Thinking vs Pro](https://www.izzedo.chat/blog/gemini-thinking-vs-pro)（二次情報）
- [techbloat] [How to switch Gemini models](https://www.techbloat.com/how-do-i-switch-gemini-models-a-task-by-task-guide-to-flash-argon-and-flash-lite.html)（二次情報）
