# 言語とフレームワーク

プログラミング言語とフレームワークを、作るもの・速さ・人気から選ぶための判断ガイドです。

## まとめ

- **現場の事情が先**: 人と既存のコードを見てから、流行りや速さを見る
- **人気は並べて見る**: 指標ごとに 1 位が違うので、1 つで決めない
- **情報は 2026-12 の時点**: 版と順位は変わるので、使う前に確かめる

## 作るものから選ぶ

第一の候補は、[これからの見通し](../notes/languages-and-frameworks/design/outlook.md)の考察から取っています。

| 状況・条件 | 案 | 文書 |
|---|---|---|
| Web の画面 | TypeScript ＋ React | [フロントエンド](../notes/languages-and-frameworks/facts/frontend.md) |
| 画面と同じ言語で Web の API | TypeScript（Node.js） | [見通し](../notes/languages-and-frameworks/design/outlook.md) |
| 速くて運びやすい API や CLI | Go | [見通し](../notes/languages-and-frameworks/design/outlook.md) |
| 安全と最速が要る基盤 | Rust | [処理速度](../notes/languages-and-frameworks/facts/performance.md) |
| データや AI | Python（速い所は Rust・C++） | [現場ごとの言語](../notes/languages-and-frameworks/facts/domains.md) |
| 業務システム | Java か C# | [現場ごとの言語](../notes/languages-and-frameworks/facts/domains.md) |
| Android のアプリ | Kotlin | [見通し](../notes/languages-and-frameworks/design/outlook.md) |

## 数字と動きを確かめる

| 状況・条件 | 案 | 文書 |
|---|---|---|
| 人気を比べたい | 5 つの指標を並べる | [人気の指標](../notes/languages-and-frameworks/facts/popularity.md) |
| 計算の速さを比べたい | C を 1 とした倍率を見る | [処理速度](../notes/languages-and-frameworks/facts/performance.md) |
| 新しい版の変化を知りたい | 言語ごとの 2026 年の動き | [言語ごとの動き](../notes/languages-and-frameworks/facts/language-updates.md) |
| 国や求人の違いを見たい | 国ごとの数字を見る | [国ごとの流行り](../notes/languages-and-frameworks/facts/regions.md) |
| Rattle が気になる | 研究用として見る（本番は不可） | [Rattle](../notes/languages-and-frameworks/facts/rattle.md) |

## 詳細ページ

この分野の文書の一覧です。
どんなときに読むかは、各文書の冒頭にあります。

### languages-and-frameworks

- [プログラミング言語とフレームワークの動向](../notes/languages-and-frameworks/README.md)
- [これからの見通し](../notes/languages-and-frameworks/design/outlook.md)
- [現場ごとの言語](../notes/languages-and-frameworks/facts/domains.md)
- [フロントエンド](../notes/languages-and-frameworks/facts/frontend.md)
- [言語ごとの 2026 年の動き](../notes/languages-and-frameworks/facts/language-updates.md)
- [処理速度](../notes/languages-and-frameworks/facts/performance.md)
- [人気の指標](../notes/languages-and-frameworks/facts/popularity.md)
- [Rattle（Anthropic の検証つき言語）](../notes/languages-and-frameworks/facts/rattle.md)
- [国ごとの流行り](../notes/languages-and-frameworks/facts/regions.md)
- [参考文献](../notes/languages-and-frameworks/references.md)
