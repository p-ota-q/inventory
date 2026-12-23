# 現場ごとの言語

> - **結論**: フロントは React、サーバーは Node.js が最も多く、クラウドの道具は Go、OS と基盤は Rust。
> - **読むとき**: 現場や職種ごとに、どの言語が使われているかを数字で確かめるとき。
> - **判断ガイド**: [言語とフレームワーク](../../../guides/languages.md)

> **事実のまとめ**。
> どんな現場（分野・職種）で、どの言語やフレームワークが使われているかを、調査と公式の発表から並べる。
> 調べた日: 2026-12-19（2026-12-21 に見直した）

## まとめ

- **Web のフロント**: JavaScript と TypeScript。
  フレームワークは React が最も多い（Stack Overflow で 41.5%）
- **Web のサーバー**: Node.js が 46.4% で最も多い。
  次に ASP.NET Core（C#）、FastAPI（Python）、Express、Spring Boot（Java）が並ぶ
- **クラウドの道具・API・CLI**: Go。
  Go を使う人の 55% が CLI と API の両方を作り、96% が Linux に載せる
- **OS・基盤の安全が要る所**: Rust。
  Linux カーネル・Android で使われ、Android ではメモリ安全の脆弱性が減った
- **モバイル**: Android は 2019 年から Kotlin が第一。
  中国の HarmonyOS では ArkTS と倉頡（Cangjie）
- **業務システム**: Java と C# は Stack Overflow で使う人が 27% 台で並ぶ。
  業務システムだけの割合を示す調査は見つからなかった
- **年収**（Stack Overflow、全世界の中央値）: バックエンド・組み込み・DevOps・モバイルが約 8.5 万ドルで並び、フロントエンドは 7.0 万ドル

---

## 1. 分野ごとの主な言語

調査と公式の発表で確かめられたものだけを並べた。
「ほかの言語は使われていない」という意味ではない。

| 分野 | 主な言語 | 根拠 |
|---|---|---|
| Web のフロント | TypeScript・JavaScript | Stack Overflow・State of JS |
| Web のサーバー | JS/TS・C#・Python・Java | Stack Overflow |
| クラウドの道具・CLI | Go | Go の開発者調査 |
| OS・カーネル | C・Rust | Linux カーネル |
| Android | Kotlin | Android の公式 |
| HarmonyOS | ArkTS・倉頡 | Huawei |
| データ・AI | Python | Octoverse・TIOBE |
| 中国の業務システム | Java | JetBrains の調査 |

## 2. Web のフロント

- Stack Overflow 2026 で、React を使う人は 41.5%。
  Next.js 20.6%、Vue.js 17.2%、Angular 16.0% と続く
- State of JS 2025 では、React が 83.6% で最も多く使われている（InfoQ の記事）
- TypeScript だけで書く人は 40%（State of JS 2025）

詳しくは [フロントエンド](frontend.md) にまとめた。

## 3. Web のサーバー

![Stack Overflow 2026 のサーバー側の実行環境・フレームワークの利用率の棒グラフ](../images/so-2026-backend.svg)

- Node.js が最も多い（46.4%）
- Python は FastAPI（18.5%）・Flask（12.5%）・Django（11.3%）の 3 つに分かれる
- ASP.NET Core（C#）は 19.9% で、使い続けたい人も 58.0% と高い
- Ruby on Rails は 5.7%、Laravel（PHP）は 7.6%

## 4. クラウドの道具・API・CLI（Go）

Go の開発者調査 2025（5,379 人）の結果。

- CLI と API のサービスを両方作る人が 55%
- クラウドの基盤の道具を作る人が 3 分の 1 を超える（新しく足した項目）
- 96% が Linux（コンテナを含む）に載せる
- 載せ先は AWS 46%、自社のサーバー 44%、GCP 26%
- ML のモデル・道具・エージェントに関わる人は 11%

Microsoft は TypeScript のコンパイラーを Go に移した（TypeScript 7）。
Next.js 16.5 は、Route Handler を Go で書けるようにした（実験的）。

## 5. OS と基盤（Rust）

- **Linux カーネル**: 2025 年 12 月に「実験」の扱いが終わった
- **Android**: Google は、メモリ安全の脆弱性が全体の 20% を下回ったと書いた（2025 年のデータ）
- **AWS・Cloudflare・Windows**: AWS の Firecracker、Cloudflare の Pingora、Windows のカーネルの一部が Rust だという記事は多い。
  今回は各社の一次資料では確かめていない

## 6. モバイル

- **Android**: 2019 年から「Kotlin-first」。
  Jetpack Compose・サンプル・ドキュメントは Kotlin 向けに作られ、Android Studio の新しいプロジェクトも Kotlin が既定
- **iOS**: Swift（Stack Overflow で 5.9%、TIOBE で 16 位）。
  公式の資料は今回は調べていない
- **日本の求人**: paiza の「穴場の言語」の 1 位と 2 位は Kotlin と Swift（企業の需要に対して使える人が少ない）
- **クロスプラットフォーム**: Dart（Flutter）は Stack Overflow で 4.9%、TIOBE で 18 位
- **HarmonyOS**: ArkTS と倉頡を混ぜて使える

## 7. 業務システム（Java・C#）

業務システムだけの言語の割合を示す調査は見つからなかった。
近い数字を並べる。

- **Java**: Stack Overflow で使う人は 27.6%、Spring Boot は 12.8%。
  Oracle の LTS は 25（2025-09）で、2026 年の 26・27 は短期の版
- **C#**: Stack Overflow で 27.1%、ASP.NET Core は 19.9%。
  .NET 11（2026-11）は 2 年のサポートの STS

## 8. データと AI

- Python は TIOBE で 1 位（22.49%）、Stack Overflow で「これから使いたい」の 1 位（33.4%）
- GitHub では、AI が関わったマージ済みのプルリクエストの割合が、TypeScript 44.1%、Python 41.1%、Rust 40.4%
- Go の開発者のうち、ML のモデルや AI のエージェントに関わる人は 11%

## 9. 組み込み・ゲーム

- **C と C++**: TIOBE で C は 2 位（前年比 +2.03）、C++ は 4 位
- **Go**: 組み込みや IoT に使う人が 2% から 8% に増えた（Go の開発者調査）
- **ゲームのスクリプト**: Stack Overflow 2026 で Lua 9.4%、GDScript（Godot のスクリプト言語）4.0%

## 10. 職種ごとの年収

![Stack Overflow 2026 の職種ごとの年収の中央値の棒グラフ](../images/so-2026-pay-role.svg)

- 開発の職種どうしの差は小さい（7.0〜8.5 万ドル）
- 開発以外の職種は高い。
  エンジニアリングマネージャー 13.3 万ドル、クラウドの基盤のエンジニア 11.0 万ドル、アーキテクト 10.2 万ドル、AI/ML のエンジニア 9.5 万ドル
- 国の差のほうが大きい（[国ごとの流行り](regions.md#3-国ごとの年収)）

## 確認できなかったこと

- 分野ごとに「主に使う言語」の割合（JetBrains の調査は数字がグラフの画像だけだった）
- 金融・ゲームの会社など、業界ごとの言語の割合
- iOS・Unity・Unreal の公式の資料（今回は読んでいない）

出典は [参考文献](../references.md#5-現場ごと) にまとめた。
