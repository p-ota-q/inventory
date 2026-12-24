# Claude Code の今のおすすめ

> - **結論**: 既定の Opus と effort medium のまま、テストなどの確かめる手段を渡し、作業ごとに `/clear` する。
> - **読むとき**: Claude Code の設定や頼み方を、2026-12 の時点に合わせるとき。
> - **判断ガイド**: [AI ツール](../../../guides/ai.md)

Claude Code で、トークンを抑えながら精度を保つやり方をまとめた。

> **考察（推測を含む）**。
> 中身は公式の文書がもとで、順番と優先度はこちらで付けた。
> こちらの推測には（推測）と書いた。
> 書いた日: 2026-12-23。
> 出典は、2026-12-24 にすべて確かめ直した

## まとめ

- **まず入れる 3 つ**: 確かめるコマンドを CLAUDE.md に書く・作業ごとに `/clear`・モデルと effort は既定のまま
- **足りないと感じたら**: まず渡した情報と頼み方を見直す。
  それでも知識が足りないならモデルを、手を抜いたなら effort を上げる
- **費用が気になったら**: `/usage` で原因を見てから直す
- **advisor は使い始めない**: 2027-01-05 に止まる

## 精度を上げる

### 確かめる手段を渡す

- テスト・ビルド・スクリーンショットなど、合否が分かるものを渡す
- 「直した」ではなく、動かしたコマンドと出力を見せてもらう
- 見ていない間に進めるなら、`/goal` に終わりの条件を書く
- 必ず通したい検査は、Stop フックにする

公式の費用の文書も、無駄なトークンを避ける習慣の 1 つに挙げている。

出典: [Best practices](https://code.claude.com/docs/en/best-practices)・[Manage costs](https://code.claude.com/docs/en/costs)

### 頼み方を具体的にする

- 直すファイル、起きていること、直った状態を書く
- ログや画面の画像は、説明せずにそのまま渡す
- 小さく済ませず作り込んでほしいときは、`be ambitious` と書き、何まで含めるかを添える
- 方向がずれたら、`Esc` ですぐ止める

出典: [Best practices](https://code.claude.com/docs/en/best-practices)・[Manage costs](https://code.claude.com/docs/en/costs)

### 計画は、必要なときだけ

- 複数のファイルにまたがる作業や、進め方が決まらない作業で plan mode を使う
- 大きな機能は、質問してもらって `SPEC.md` にまとめ、新しい会話で実装する
- 範囲がはっきりした直しは、そのまま頼む（推測）

2026-12-10 からは、進め方がはっきりしないときだけ、Claude が plan mode を勧める。

出典: [Best practices](https://code.claude.com/docs/en/best-practices)・[Manage costs](https://code.claude.com/docs/en/costs)・[changelog](https://code.claude.com/docs/en/changelog)

### レビューは、新しい目で

- `/code-review` でバグを、`/simplify` で書き方を見る
- 書いた会話とは別のサブエージェントに、仕様と差分を比べさせる
- 「正しさに関わる点だけ。書き方は除く」と頼む
- レビューの決まりは、`REVIEW.md` に書く

出典: [Code Review](https://code.claude.com/docs/en/code-review)・[Best practices](https://code.claude.com/docs/en/best-practices)

## モデルと effort を選ぶ

既定のモデルは、契約で違う。

- Pro・Max・Ultra・Team・API キー: Opus 5.6
- Enterprise: Opus 5.5。
  5.6 は、管理者が許すと選べる
- Microsoft Foundry: Sonnet 5.6

既定の effort は、Opus・Sonnet の 5.5 以降と Haiku 5.5・Fable 5.2 が medium。
それより前のモデルは high で、Opus 4.7 だけ xhigh。

| 作業 | モデル | effort |
|---|---|---|
| 日常の機能追加 | 既定の Opus | medium |
| 範囲の決まった軽い作業 | Sonnet | 既定のまま |
| 案出し・改名など、すぐ見直す往復 | 既定の Opus | low |
| 原因の分からないバグ・スキーマの変更 | 既定の Opus | high〜xhigh |
| 任せきりにする難問 | Opus か Fable | max |
| 単純なサブエージェント | Haiku | 既定のまま |

- 1 回だけ深く考えてほしいときは、その依頼に `ultrathink` と書く
- うまくいかないときは、モデルや effort より先に、渡した情報と頼み方を見直す
- `max` を普段使いにしない。
  考えすぎて、費用が増えても答えがよくならないことがある
- 材料はそろっていて、試した上で間違えるなら、モデルを上げる
- ファイルを読み飛ばす、テストを動かさないなら、effort を上げる

出典: [Best practices](https://code.claude.com/docs/en/best-practices)・[Manage costs](https://code.claude.com/docs/en/costs)・[Model configuration](https://code.claude.com/docs/en/model-config)・[モデルと effort の選び方](https://claude.com/resources/articles/claude-model-and-effort-level-in-claude-code)

## トークンを減らす

### 会話を分ける

- 関係のない作業に移るときは、`/clear` で会話を切る
- 続けるなら、`/compact 残したいこと` を、作業の区切りで使う。
  圧縮も会話の全部を読むので、キャッシュが残っているうちに行う
- 同じ直しを 2 回失敗したら、`/clear` して、分かったことを入れて頼み直す
- 進めた方向をまるごと捨てるなら、`/compact` ではなく `/rewind` で前のターンに戻す。
  キャッシュ済みの部分に戻るので、安く済む

1M のモデルの自動圧縮は、既定で 40 万トークンの設定になっている。
実際には、36.7 万トークンほどで動く。

出典: [Best practices](https://code.claude.com/docs/en/best-practices)・[Model configuration](https://code.claude.com/docs/en/model-config)・[Prompt caching](https://code.claude.com/docs/en/prompt-caching)

### キャッシュを切らない

| 途中でする操作 | キャッシュ |
|---|---|
| モデルを変える（`opusplan` の切り替えも） | 切れる |
| effort を変える | 古いモデルでは切れる |
| fast mode を切り替える | 切れる |
| MCP サーバーを足す・外す | ふつうは残る |
| プラグインを足す・外す | ふつうは残る |
| ファイルを直す・権限モードを変える | 残る |
| CLAUDE.md を直す | 残る（反映は `/clear` か `/compact` の後） |

- effort を変えても残るのは、Opus 5.5・Sonnet 5.5・Haiku 5.5・Fable 5.1 以降。
  Bedrock・Google Cloud の Agent Platform などでは、v2.1.347 以降が要る。
  `CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS` を付けた場合や、HIPAA の構成の組織では切れる
- MCP サーバーで切れるのは、道具の定義を最初に全部読むとき。
  tool search を切った場合や、対応しないモデルが当たる。
  MCP サーバーを含むプラグインも、同じ扱いになる
- 寿命は、サブスクリプションの本会話が 1 時間、API キーなどでは 5 分。
  プランの枠を超えて usage credits を使う間は、本会話も 5 分になる
- サブエージェントの寿命は、既定で 5 分

出典: [Prompt caching](https://code.claude.com/docs/en/prompt-caching)

### いつも読む文脈を軽くする

- CLAUDE.md は 200 行未満にし、コードから分からないことだけを書く
- 一部のフォルダーの決まりは、`.claude/rules/` に `paths:` を付けて置く
- 手順は Skills にする。
  使うまでは、名前と説明だけが読まれる
- 使わない MCP サーバーは切り、`gh` などの CLI があればそちらを使う
- 長いログは、フックで絞ってから渡す

出典: [Memory](https://code.claude.com/docs/en/memory)・[Manage costs](https://code.claude.com/docs/en/costs)

### サブエージェントは目的で使う

- 使うのは、並列の作業・長い出力の隔離・第三者のレビュー
- 答えをよくするためだけに、同じ作業を渡さない
- 単純な役には `model: haiku` を付け、短い要約だけを返させる
- Explore は、2026-07 から本会話のモデルを使う。
  本会話が Fable のときは、サブスクリプション・Console などでは Opus で動く（Bedrock などクラウド経由では Fable のまま）。
  安くしたいなら、`Explore` という名前で Haiku のサブエージェントを作る
- agent teams は、計画モードで動かすと、普通の会話の約 7 倍のトークンを使う

出典: [Subagents](https://code.claude.com/docs/en/sub-agents)・[Manage costs](https://code.claude.com/docs/en/costs)

## もう使わなくてよい助言

| 前の助言 | 今 |
|---|---|
| 文脈の残りを細かく管理する | 圧縮は自動に任せる。作業ごとの `/clear` は続ける |
| `think hard` と書く | effort を変える。1 回だけなら `ultrathink` |
| 大文字や IMPORTANT で強調する | ふつうに書く。例外なしの決まりはフックに |
| 文脈を守るためにサブエージェントを使う | 並列・隔離・レビューのために使う |
| CLAUDE.md に構成を書く | コードから分かることは書かない |
| 「最後まで続けて」と書く | 確かめる手段か `/goal` を渡す |
| Claude Code の advisor に相談させる | 強いモデルを 1 つ選ぶ |
| `opusplan` で分ける | 切り替えでキャッシュが切れる。まず既定の Opus で |

advisor の行は、公式の「やめてよい助言」の表ではなく、advisor の文書の勧め（強いモデルを 1 つ選ぶ）から入れた。

最後の `opusplan` は、廃止されたわけではない。
公式の「やめてよい助言」にも載っておらず、まず既定の Opus で足りるかを見るのは、こちらの考え（推測）。

advisor は、個人のサブスクリプションと Console で 2027-01-05（UTC）に止まる。
AWS Marketplace 経由の Enterprise・Claude Platform on AWS・Google Cloud（Anthropic managed）では、2027-01-20 に止まる。

出典: [Best practices](https://code.claude.com/docs/en/best-practices)・[advisor の文書](https://code.claude.com/docs/en/advisor)

## 始め方

1. CLAUDE.md を見直し、テストとビルドのコマンドを書いて、構成の説明を消す。
   `/doctor` に削る案を出させてもよい
2. `/advisor off` で advisor を止め、`/model` で既定の Opus にする
3. 1〜2 週間使い、`/usage` で 10% を超える原因を見る
4. 何度も守られない決まりを、フックか拒否のルールに移す
