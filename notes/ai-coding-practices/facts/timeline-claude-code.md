# Claude Code の月ごとの年表

> - **結論**: 考える量の指定は、言葉（think）から effort へ、役の分担は opusplan・advisor から「強いモデル 1 つ」へ移った。
> - **読むとき**: いつ何が変わったかを確かめるとき。
>   前に覚えた使い方が、まだ有効かを見るとき。
> - **判断ガイド**: [AI ツール](../../../guides/ai.md)

Claude Code と Claude の API で、トークンの節約と精度に関わる変化を月ごとに並べた。

> **事実**。
> 公式の changelog・リリースノート・記事をもとにした。
> 調べた日: 2026-12-23（2026-12-24 に再確認）

## まとめ

- **考える量**: `think` などの言葉（2025-03）→ 思考が既定でオン（2025-12）→ `/effort`（2026-03）→ medium が既定（2026-09 の Opus 5.5 から）
- **モデルの分担**: `opusplan`（2025-08）→ advisor（2026-04）→ advisor は非推奨（時期は未確認）
- **文脈**: 手で圧縮 → 自動圧縮・Skills・tool search → 1M の文脈と、早めの自動圧縮
- **確かめ方**: フック（2025-06）→ `/goal`・`/code-review`（2026-05）→ REVIEW.md（2026-11）

## 印と分類

- 並びは新しい順。
  日付は、出典にある公開日や更新日
- 分類は、トークン・精度・モデル・文脈・計画・課金・道具の 7 つ
- **〔廃止・非推奨〕**: もう使えない、または終わりが決まっているもの
- **未確認**: 公式の資料で確かめられなかったこと
- 出典の後ろの日付は、確かめた日

## 2026 年

### 2026-12

- **advisor が非推奨**（時期は未確認・モデル）〔廃止・非推奨〕
  12 月に文書で確かめた。
  非推奨になった日は、changelog にも載っていない。
  2027-01-05 に止まる（一部の契約は 01-20）。
  続けるための環境変数は、12-18 の 2.1.353 から。
  代わりは「強いモデルを 1 つ選ぶ」。
  止まるのは Claude Code の機能で、API の advisor tool は beta のまま。
  出典: [advisor の文書](https://code.claude.com/docs/en/advisor)（2026-12-24 確認）
- **自動圧縮が 40 万トークン付近に**（12-01・文脈）
  1M のモデルでも、早めに圧縮する設定を段階的に配る。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **plan mode を勧める場面が減る**（12-10・計画）
  進め方がはっきりしないときだけ勧める。
  Explore と Plan を使うかも、Claude が決める。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **同時に動くサブエージェントが 64 に**（12-16・トークン）
  20 から増える。
  メモリーが 4 GB 以下なら 32。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **Opus 5.6・Sonnet 5.6**（12-21・モデル）
  Opus は $4／$20、Sonnet は $2／$10 で、5.5 と同じ単価。
  どちらも 1M の文脈で、既定の effort は medium。
  5.5 で保存した effort と自動圧縮の設定は、引き継がない。
  多くのプランで既定になる。
  Enterprise では初めはオフで、管理者が選べるようにする。
  Opus 5.6 には、30 日のデータの保持が要る（対象の組織を除く）。
  出典: [changelog](https://code.claude.com/docs/en/changelog)・[リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）

### 2026-11

- **サブエージェントが自分の effort を使う**（11-03・モデル）
  本会話と違うモデルなら、そのモデルの設定に従う。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **Fable 5.2**（11-09・モデル）
  $8／$40 で、既定の Fable になる。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **`/code-review` がバグに絞る**（11-19・精度）
  片付けの指摘は `/simplify` に分かれる。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **Opus 4.5 が非推奨**（11-23・モデル）〔廃止・非推奨〕
  2027-01-22 に終わる。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）
- **REVIEW.md に対応**（11-30・精度）
  手元の `/code-review` も、レビューの決まりを読む。
  同じ日に Sonnet 4.5 が終わる。
  出典: [changelog](https://code.claude.com/docs/en/changelog)・[リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）

### 2026-10

- **Haiku 5.5**（10-07・モデル）
  $0.10／$0.50。
  入力が 10 万トークンを超えると、$0.50／$2.50 になる。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）
- **アイドル圧縮**（10-14・トークン）
  20 万トークンを超えて止まっている会話を、キャッシュが切れる前に圧縮する。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **`/usage` から直す**（10-20・トークン）
  使いすぎの原因を示し、`f` で直せるものを直す。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）

### 2026-09

- **Fable 5.1**（09-01・モデル）
  03 日から、effort を変えてもキャッシュが切れない。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **AGENTS.md に対応**（09-18・文脈）
  CLAUDE.md がないプロジェクトで読む。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **Opus 5.5**（09-22・モデル）
  $4／$20 で、既定の Opus になる。
  effort の既定は medium。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **`/doctor prompt-audit`**（09-25・文脈）
  効かなくなった古い指示を探す。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **Sonnet 5.5**（09-28・モデル）
  auto mode も、この日に既定になる。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）

### 2026-08

- **Opus 4.1 が終了**（08-05・モデル）〔廃止・非推奨〕
  2025-08 に出たモデルが、1 年で終わる。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）
- **1 セッション 200 の上限が廃止**（08-07・トークン）〔廃止・非推奨〕
  長いセッションでも止まらなくなる。
  同時の数と入れ子の上限は残る。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **fork が既定でオン**（08-13・トークン）
  本会話の文脈とキャッシュを引き継いで、脇の作業をする。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **`promptCacheTtl`**（08-25・トークン）
  キャッシュの寿命を、本会話とサブエージェントで別に選べる。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **effort をモデルごとに保存**（08-28・モデル）
  モデルを替えても、それぞれの設定が残る。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）

### 2026-07

- **Explore が Haiku 固定でなくなる**（07-01・モデル）
  本会話のモデルを引き継ぐ（上限は Opus）。
  安くしたいなら、自分で Haiku を指定する。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **記事「モデルと effort の選び方」**（07-07・モデル）
  知識が足りないならモデル、手を抜いたなら effort を上げる、という見分け方。
  出典: [Claude の記事](https://claude.com/resources/articles/claude-model-and-effort-level-in-claude-code)（2026-12-24 確認）
- **`/doctor` が CLAUDE.md の削減を提案**（07-09・文脈）
  コードから分かることを書かない方向へ。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **サブエージェントの数に上限**（07-17・トークン）
  暴走を防ぐため、1 セッション 200 までになる。
  21 日に同時 20 まで、24 日に入れ子 3 段までが加わる。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **Opus 5**（07-24・モデル）
  既定の effort は high。
  同じ日に、ワークフローの規模の目安は medium が既定になる。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）

### 2026-06

- **起動の言葉が `ultracode` に**（06-02・道具）
  `workflow` と書いても起動しなくなる。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **Fable 5**（06-09・モデル）
  Opus 4.7 から入ったトークナイザーを使う。
  4.7 より前のモデルと比べ、同じ文章のトークンが約 30% 増える。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）
- **Opus 4・Sonnet 4 が終了**（06-15・モデル）〔廃止・非推奨〕
  新しいモデルへの移行が必要になる。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）
- **Sonnet 5**（06-30・モデル）
  $2／$10（100 万トークンの入力／出力）で出る。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）

### 2026-05

- **`/goal`**（05-11・精度）
  終わりの条件を決め、満たすまで続けさせる。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **`/code-review`**（05-21・精度）
  `/simplify` を改名し、バグ探しを主にする。
  27 日に `--fix`、28 日に片付け専用の `/simplify` が戻る。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **Opus 4.8**（05-28・モデル）
  既定の effort は high。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **dynamic workflows**（05-28・精度）
  数十から数百のエージェントを、裏で動かす。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）

### 2026-04

- **既定の effort が high に**（04-07・モデル）
  対象は API・Team・Enterprise など。
  Pro と Max も 04-22 に続く。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **advisor（API・beta）**（04-09・モデル）
  安いモデルが、要所だけ強いモデルに相談する。
  Claude Code でも、04-22 には試験的な機能として載っている。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)・[changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **Opus 4.7・`xhigh`・task budgets**（04-16・モデル）
  effort の段階が増え、作業ごとの予算を渡せる。
  トークナイザーも新しくなり、同じ文章のトークンが増える。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）
- **Sonnet 4.5・4 の 1M の beta が終了**（04-30・文脈）〔廃止・非推奨〕
  1M は 4.6 からのモデルで使う。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）

### 2026-03

- **Opus 4.6 の既定が medium に**（03-04・モデル）
  対象は Max と Team。
  `ultrathink` が、その 1 回だけ深く考える言葉として戻る。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **1M の文脈が正式版**（03-13・文脈）
  長い文脈の割り増しがなくなる。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）
- **`/effort`**（03-14・モデル）
  セッションの中で effort を変える。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）

### 2026-02

- **Opus 4.6**（02-05・モデル）
  考える量を自分で決める adaptive thinking が入る。
  思考の予算の指定は、effort に置き換わる。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）
- **agent teams（研究プレビュー）**（02-05・精度）
  複数のセッションが話し合いながら進める。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **Sonnet 4.6**（02-17・モデル）
  Sonnet の更新。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）
- **自動のキャッシュ（API）**（02-19・トークン）
  区切りの位置を自分で決めなくてよくなる。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）
- **`/simplify`・`/batch`**（02-28・精度）
  書いたコードの見直しと、大量の変更の並列化。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）

### 2026-01

- **`/plan`・skill の `context: fork`**（01-07・計画）
  すぐ計画に入れる。
  skill を別の文脈で動かせる（2.1.0）。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **MCP の tool search が既定に**（01-14・トークン）
  定義が文脈の 10% を超えると、後から読む。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）

## 2025 年

### 2025-12

- **`.claude/rules/`**（12-10・文脈）
  決まりを、対象のフォルダーごとに分ける。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **Opus 4.5 の思考が既定でオン**（12-12・精度）
  `think` と書かなくても考えるようになる。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）

### 2025-11

- **Opus 4.5・effort（API・beta）**（11-24・モデル）
  考える量と作業の量を、段階で選ぶ。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）
- **tool search・programmatic tool calling（API・beta）**（11-24・トークン）
  道具の定義を後から読み、途中の結果を文脈に入れない。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)・[Anthropic の記事](https://www.anthropic.com/engineering/advanced-tool-use)（2026-12-24 確認）
- **記事「long-running agents」**（11-26・精度）
  長い作業を、進み具合の記録と小さな単位で続ける方法。
  出典: [Anthropic の記事](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)（2026-12-24 確認）

### 2025-10

- **Haiku 4.5・Explore サブエージェント**（10-15・トークン）
  コードの検索を、Haiku の別の文脈に任せる（2.0.17）。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **Skills**（10-16・文脈）
  手順は、使うときだけ読み込む（2.0.20）。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）

### 2025-09

- **記事「context engineering」**（09-29・文脈）
  「信号の強い、最小のトークンの組を探す」という考え方を示す。
  出典: [Anthropic の記事](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)（2026-12-24 確認）
- **context editing・memory tool（API・beta）**（09-29・文脈）
  古いツールの結果を消し、覚え書きを外に置く。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）
- **Sonnet 4.5・Claude Code 2.0**（09-29・道具）
  `/rewind` で、会話とコードを前に戻せる。
  出典: [changelog](https://code.claude.com/docs/en/changelog)・[リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）

### 2025-08

- **Opus 4.1**（08-05・モデル）
  Opus の更新。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）
- **Sonnet 4 の 1M の文脈（beta）**（08-12・文脈）
  大きなコードをまとめて渡せるようになる。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）
- **1 時間のキャッシュ**（08-13・トークン）
  beta のヘッダーが不要になる。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）
- **`opusplan`**（08-14・計画）
  計画は Opus、実装は Sonnet に分ける（1.0.77）。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **`/context`**（08-22・文脈）
  何が文脈を占めているかを見る。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）

### 2025-07

- **カスタムサブエージェント**（07-24・文脈）
  別の文脈で作業させ、結果だけを受け取る（1.0.60）。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **エージェントごとのモデル指定**（07-30・モデル）
  軽い役に安いモデルを使えるようになる（1.0.64）。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）

### 2025-06

- **記事「multi-agent research system」**（06-13・トークン）
  複数エージェントは、会話の約 15 倍のトークンを使うと報告。
  出典: [Anthropic の記事](https://www.anthropic.com/engineering/multi-agent-research-system)（2026-12-24 確認）
- **plan mode の改善**（06-24・計画）
  計画を見てから実装する流れが整う（1.0.33）。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **フック**（06-30・精度）
  決まった時点で必ずコマンドを動かす（1.0.38）。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）

### 2025-05

- **CLAUDE.md の `@import`**（05-09・文脈）
  指示のファイルを分けて読み込む。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）
- **Claude Code 1.0・Opus 4・Sonnet 4**（05-22・道具）
  正式版になる。
  出典: [changelog](https://code.claude.com/docs/en/changelog)・[リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）

### 2025-04

- **ToDo リスト・`--resume`**（04-30・精度）
  長い作業を小分けにして追う。
  前の会話も再開できる（0.2.93）。
  出典: [changelog](https://code.claude.com/docs/en/changelog)（2026-12-24 確認）

### 2025-03

- **`think`・`think harder`・`ultrathink`**（03-15・精度）
  プロンプトの言葉で、考える量を増やす（0.2.44）。
  出典: [changelog](https://code.claude.com/docs/en/changelog)・[npm の公開日](https://www.npmjs.com/package/@anthropic-ai/claude-code?activeTab=versions)（2026-12-24 確認）
- **自動圧縮**（03-18・文脈）
  長い会話を要約して続ける（0.2.47）。
  出典: [changelog](https://code.claude.com/docs/en/changelog)・[npm の公開日](https://www.npmjs.com/package/@anthropic-ai/claude-code?activeTab=versions)（2026-12-24 確認）
- **`#` でメモリーに追加**（03-25・文脈）
  決まりを CLAUDE.md に書き足す（0.2.54）。
  `/` のカスタムコマンドも、このころに入る。
  出典: [changelog](https://code.claude.com/docs/en/changelog)・[npm の公開日](https://www.npmjs.com/package/@anthropic-ai/claude-code?activeTab=versions)（2026-12-24 確認）

### 2025-02

- **Sonnet 3.7**（02-24・モデル）
  すぐ答えるか、長く考えるかを選べる（拡張思考）。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）
- **Claude Code を公開**（02-24・道具）
  npm で公開された最初の版は 0.2.6。
  出典: [npm の公開日](https://www.npmjs.com/package/@anthropic-ai/claude-code?activeTab=versions)（2026-12-24 確認）

### 2025-01

- **キャッシュの読み取りが自動に（API）**（01-15・トークン）
  区切りを 1 つ置けば、前に保存した最も長い前置きを自動で読む。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）

## 2024 年

### 2024-12

- **キャッシュ・Batches・トークンの計数が正式版**（12-17・トークン）
  beta のヘッダーなしで使えるようになる。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）
- **記事「Building effective agents」**（12-19・精度）
  いちばん単純な方法から始め、必要なときだけ複雑にする、という助言。
  出典: [Anthropic の記事](https://www.anthropic.com/engineering/building-effective-agents)（2026-12-24 確認）

### 2024-11

- **トークンを数える API（beta）**（11-01・トークン）
  送る前に、入力の量を確かめられる。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）

### 2024-10

- **Message Batches（API・beta）**（10-08・トークン）
  急がない処理を、標準の半額でまとめて流す。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）
- **新しい Sonnet 3.5・computer use**（10-22・モデル）
  画面を操作する道具が beta で加わる。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）

### 2024-08

- **プロンプトキャッシュ（API・beta）**（08-14・トークン）
  同じ前置きを使い回し、費用を最大 90%・待ち時間を最大 80% 減らす。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）

### 2024-06

- **Sonnet 3.5**（06-20・モデル）
  コーディングの主力になる世代の始まり。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）

### 2024-05

- **ツールの利用（API）**（05-30・精度）
  正式版になり、外の道具を呼ぶ作り方が始まる。
  出典: [リリースノート](https://platform.claude.com/docs/en/release-notes/overview)（2026-12-24 確認）

## 載せていない月

2024-07・2024-09 は、このテーマに関わる大きな変化を、リリースノートで見つけられなかった。
2024-04 までは、元にしたリリースノートに載っていない。
