# プログラミング言語とフレームワークの動向

> - **結論**: 指標ごとに 1 位が違い、Go はクラウドの道具と API、Rust は安全と最速が要る基盤で伸びている。
> - **読むとき**: 2026 年 12 月の時点の言語とフレームワークの動きを、短くつかみたいとき。
> - **判断ガイド**: [言語とフレームワーク](../../guides/languages.md)

2026 年 12 月の時点で、言語とフレームワークの流行り・処理速度・現場や国ごとの違いを、調査と公式の発表から調べたもの。
新しく公開された Rattle、Go と Rust、フロントエンドの「脱仮想 DOM」を中心にした。
事実（`facts/`）と考察（`design/`）を分けている。

## まとめ

- **Rattle**: 2026 年 12 月に Anthropic が公開した、Rust に似た検証つきの言語。
  プログラムの正しさを実行ファイルのバイト列まで証明する。
  研究のプレビューで、本番には使わないよう書いている
- **人気**: 指標ごとに 1 位が違う。
  TIOBE は Python、Stack Overflow（使っている人）は JavaScript、GitHub は TypeScript
- **Rust**: TIOBE で過去最高の 9 位、「使い続けたい」は 67.4% で主な言語の 1 位、GitHub の貢献者は +162%
- **Go**: クラウドの道具・API・CLI の言語。
  1.26 で新しい GC が既定になり、1.27（2026-08）でジェネリックなメソッドが入った。
  TypeScript 7 のコンパイラーにも使われ、日本の求人の提示年収は 3 年続けて 1 位
- **処理速度**: C を 1 とすると、Rust 1.0、C# 1.7、Java 2.6、Go 3.1、Node.js 4.8、Python 27（Benchmarks Game から計算）
- **フロントエンド**: React が最も使われ、仮想 DOM ＋自動メモ化（Compiler）の道を進む。
  Vue は仮想 DOM を使わない Vapor Mode を作っているが、3.6 は 2026-12 の時点で RC。
  Svelte・Solid・Angular はシグナルで細かく更新する方式に寄った
- **国ごと**: GitHub の開発者はアメリカ 3,830 万・インド 3,200 万・中国 1,240 万、日本は 715 万で 5 位。
  中国は Java が強い（第一の言語に選ぶ人が 60%）

---

## グラフで見る

### 使っている言語（Stack Overflow 2026）

![Stack Overflow 2026 の使っている言語の上位 20 の棒グラフ](images/so-2026-languages.svg)

### 使ってみたい・使い続けたい

![Stack Overflow 2026 の言語ごとの利用意向と継続意向の散布図](images/so-2026-admired-desired.svg)

### 計算の速さ

![Benchmarks Game の 10 問で C を 1 としたときの時間の倍率の棒グラフ](images/benchmarks-geomean.svg)

### フロントエンドのフレームワーク

![Stack Overflow 2026 の Web のフレームワークの利用率と継続意向の散布図](images/so-2026-frontend.svg)

ほかのグラフ（TIOBE・サーバー側のフレームワーク・国ごとの開発者の数と年収・職種ごとの年収）は、各文書にある。

## 文書

- [facts/rattle.md](facts/rattle.md): 事実: Rattle（Anthropic の検証つき言語）の中身・検証の流れ・既知の穴・試すのに要るもの
- [facts/popularity.md](facts/popularity.md): 事実: 人気の指標（TIOBE・Stack Overflow・GitHub Octoverse・State of JS・paiza）
- [facts/language-updates.md](facts/language-updates.md): 事実: 言語ごとの 2026 年の動き（Go・Rust・TypeScript 7・Python・Java・新しめの言語）
- [facts/performance.md](facts/performance.md): 事実: 処理速度（Benchmarks Game の比較・測定の条件・2026 年の速さの話題）
- [facts/domains.md](facts/domains.md): 事実: 現場ごとの言語（Web・クラウド・OS・モバイル・業務システム・AI・組み込み・職種ごとの年収）
- [facts/regions.md](facts/regions.md): 事実: 国ごとの流行り（開発者の数・中国・日本・年収・調査の偏り）
- [facts/frontend.md](facts/frontend.md): 事実: フロントエンド（React・Vue Vapor・Svelte・Solid・Angular・シグナル・調査の数字）
- [design/outlook.md](design/outlook.md): 考察: 2026 年の見取り図・Go と Rust・現場ごとの選び方・脱仮想 DOM の行方・Rattle の意味・学ぶなら
- [references.md](references.md): 参考文献

## 読み方

- 数字は、指標ごとに測り方が違う。
  [人気の指標](facts/popularity.md) の冒頭で、それぞれが何を数えているかを書いた
- どの調査も偏りがある。
  Stack Overflow は欧米の回答者が多く、State of JS は JavaScript を使う人だけが答える
- 「確認できなかったこと」を各文書の最後に書いた。
  グラフの画像にしか無い数字は使っていない
- 推測を含む話は [考察](design/outlook.md) にだけ書いた

関連:

- [AI コーディングツールの比較](../coding-ai/ai-coding-tools-comparison.md)
- [テストの考え方](../testing/README.md)
