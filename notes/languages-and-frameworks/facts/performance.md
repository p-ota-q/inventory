# 処理速度

> - **結論**: C を 1 とすると、Rust 1.0・C# 1.7・Java 2.6・Go 3.1・Node.js 4.8・Python 27。
> - **読むとき**: 言語の計算の速さを比べるときと、その数字の測り方の限界を知りたいとき。
> - **判断ガイド**: [言語とフレームワーク](../../../guides/languages.md)

> **事実のまとめ**。
> 言語の処理速度を、Benchmarks Game の数字と、2026 年の速さに関わる変化から並べる。
> 幾何平均の倍率は、公開の数字からこの文書で計算した。
> 調べた日: 2026-12-19（2026-12-21 に各ページの数字と計算を確かめ直した）

## まとめ

- **速い順**（Benchmarks Game の 10 問、C を 1 とした時間の幾何平均）: C 1.0、Rust 1.0、C# 1.7、Java 2.6、Go 3.1、JavaScript（Node.js）4.8、Python 27
- **Rust は C とほぼ同じ**: 問題によっては C より速い
- **Go と Java は中くらい**: 10 問のうち 6 問は Go が速い。
  ただし GC に負担のかかる問題で Go が大きく遅れ、平均では Java が少し上。
  メモリは Go のほうがずっと少ない
- **Python は桁が違う**: 純粋な計算では C の数十〜数百倍かかる。
  ただし、正規表現や多倍長の計算のように C のライブラリを呼ぶ問題では差が小さい
- **数字は「どう書いたか」で変わる**: サイト自身が「必ずソースを見て」と書いている。
  2025 年の古い PC での測定
- **2026 年の速さの話題**: TypeScript 7（Go で 8〜12 倍）、Go の新しい GC、Python の GIL の無い版と JIT

---

## 1. Benchmarks Game の比較

[The Computer Language Benchmarks Game](https://benchmarksgame-team.pages.debian.net/benchmarksgame/) は、同じ 10 問を各言語で解いたプログラムの速さを比べるサイト。
プログラムは有志が書いて出したもの。

![Benchmarks Game の 10 問で C を 1 としたときの時間の倍率の棒グラフ](../images/benchmarks-geomean.svg)

### 計算のしかた

- 言語どうしの比較のページ（Rust と Go、Rust と C など）から、各言語で最も速いプログラムの経過時間を取った
- 10 問それぞれで C の時間で割り、幾何平均した
- 手で書いたベクトル命令や unsafe を使ったプログラムも含む（サイトの印つきのもの）

### 問題ごとの時間（秒）

| 問題 | C | Rust | Go |
|---|---|---|---|
| fannkuch-redux | 2.14 | 3.81 | 8.36 |
| n-body | 2.10 | 2.19 | 6.39 |
| spectral-norm | 0.40 | 0.72 | 1.43 |
| mandelbrot | 1.29 | 0.95 | 3.77 |
| k-nucleotide | 3.58 | 2.57 | 7.58 |
| binary-trees | 1.56 | 1.07 | 14.21 |
| regex-redux | 0.81 | 0.78 | 3.23 |

| 問題 | Java | C# | Node.js | Python |
|---|---|---|---|---|
| fannkuch-redux | 10.48 | 2.35 | 11.07 | 311.18 |
| n-body | 6.92 | 3.20 | 8.55 | 372.41 |
| spectral-norm | 1.61 | 0.96 | 1.60 | 90.37 |
| mandelbrot | 4.16 | 3.23 | 4.05 | 182.94 |
| k-nucleotide | 4.94 | 3.26 | 15.99 | 46.55 |
| binary-trees | 2.62 | 6.40 | 8.61 | 33.37 |
| regex-redux | 1.60 | 1.43 | 4.35 | 1.41 |

表に無い 3 問（fasta・reverse-complement・pidigits）も、幾何平均には入れた。

### 読み取れること

- **binary-trees**（小さなオブジェクトをたくさん作って捨てる）は、GC の差が出る。
  Go は 14.21 秒で、Java（2.62 秒）の 5 倍以上かかった
- **メモリ**: 小さな問題では、Go と Rust は 3〜4 MB ほどで動く。
  Java は JVM の分で 60 MB ほどから始まる（サイトの表の KB の値から）
- **Python**: regex-redux（1.41 秒）と pidigits（1.35 秒）は、C の 2 倍ほどで済んだ。
  中で C のライブラリを呼ぶからだ
- **Go と Java**: Go は 10 問のうち 6 問で Java より速い。
  平均で Java が上なのは、binary-trees と k-nucleotide・regex-redux の差が大きいため

### サイト全体の順位

サイトのまとめのグラフ（経過時間の幾何平均、25.03 の版）の順番は次のとおり。
この順番はグラフの画像から読んだもので、ページの本文には無い。

1. C（gcc）
2. C++（g++）
3. Rust
4. C#（ネイティブ AOT）
5. Chapel
6. Julia
7. Fortran（Intel）
8. Go
9. Swift
10. Haskell（GHC）
11. Java（ネイティブ AOT）

このグラフには binary-trees・pidigits・regex-redux を入れていない。

### 測定の条件

| 項目 | 内容 |
|---|---|
| PC | Intel i5-3330（4 コア・3.0GHz）・15.8 GiB |
| OS | Ubuntu 24.04 |
| 時期 | 2025 年 2〜3 月 |
| Rust | 1.84.1 |
| Go | 1.23.1 |
| Java | 23 |
| C# | .NET 9 |
| Python | 3.13.0 |
| Node.js | 23.8.0 |
| C | GCC 14.2 |

サイトは「今の PC なら、どのプログラムももっと速いはず」と書いている。
Go 1.26 の新しい GC や Python 3.14 以降の変化は、この数字に入っていない。

### サイトの注意書き

- 「How the programs are written matters! Always look at the source code.」
- 「We don't know how much work was done to optimize each program.」
- プログラムは自分から参加した人たちが書いたもの

## 2. Web のフレームワークの速さ

- **TechEmpower の Framework Benchmarks** は、Web のフレームワークの速さを比べる代表的な計測
- Round 23 では計測の機械が新しくなり、3〜4 倍速くなった。
  そのため、前の Round とは比べにくい（TechEmpower 自身の説明）
- 今回は、公式の結果のページで順位を確かめられなかった

## 3. 電力の効率

- Pereira さんたちの論文（Science of Computer Programming、2021）は、Benchmarks Game の 10 問を 27 言語で動かし、電力の効率で順位を付けた
- 後の論文「It's Not Easy Being Green」（arXiv、2024）は、この順位がよく誤って読まれたと指摘した。
  電力を減らすには、まず実行時間を短くするのが簡単な道だと書いている

## 4. 2026 年の速さの話題

| 話題 | 内容 |
|---|---|
| TypeScript 7 | Go に移して、全体のビルドが 8〜12 倍速い |
| TypeScript 7.1 | 7.0 よりさらに 1.2〜2.2 倍速い（Microsoft の発表） |
| Go 1.26 | 新しい GC で、GC の負担が 10〜40% 減る見込み |
| Go 1.27 | 小さなメモリの確保が最大 30% 軽く、JSON の読み込みも速く |
| Python 3.14 | GIL の無い版が正式な扱い。4 スレッドで約 3 倍（第三者の計測） |
| Python 3.15 | 実験的な JIT で 7〜8% 速い（x86-64 の Linux） |
| Vue 3.6 Vapor | Solid や Svelte 5 と同じ水準の速さ（Vue の説明） |
| Rattle | 検証済みの zlib が libdeflate の約 1.5 倍（予備的） |

それぞれの詳しい話は、[言語ごとの動き](language-updates.md)・[フロントエンド](frontend.md)・[Rattle](rattle.md) にある。

## 確認できなかったこと

- js-framework-benchmark（フロントエンドのフレームワークの速さ）の数字。
  結果のページが JavaScript で描かれていて、本文から読めなかった
- TechEmpower の Round 23 の順位
- 2026 年の版の言語（Go 1.26・Java 26 など）での Benchmarks Game の数字

出典は [参考文献](../references.md#4-処理速度) にまとめた。
