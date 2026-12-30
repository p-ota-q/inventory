# 従来のテスト戦略（ピラミッド・トロフィー・ハニカムなど）

> - **結論**: ピラミッド・トロフィー・ハニカムの違いの多くは、「ユニットテスト」の定義の違いから来る。
> - **読むとき**: 昔からのテスト戦略の形と、重要な流れやリスクの考え方を確かめるとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

> **事実のまとめ**。
> 発言や記事の内容を出典つきで並べる。
> 筆者の推測・考察は入れない（考察は [design/](../design/) に分ける）。
> 調べた日: 2026-12-03

## まとめ

- **テストピラミッド**（Mike Cohn、2009 年）: UI を通すテストより、低いレベルのユニットテストをずっと多く持つ。
  Martin Fowler が 2012 年に広め、UI に偏った逆三角形を「アイスクリームコーン」と呼んだ
- **テストトロフィー**（Kent C. Dodds）: 静的解析を土台にして、**統合テストをいちばん厚く**する。
  元は Guillermo Rauch の「Write tests. Not too many. Mostly integration.」（2016 年）
- **テストハニカム**（Spotify、2018 年）: マイクロサービスでは複雑さがサービス**どうしのやり取り**にあるので、統合テストに集中し、他システムの正しさに依存するテストは最小にする
- **形の議論は定義の違い**（Fowler、2021 年）: 「ユニットテスト」が sociable（本物の協力者を使う）か solitary（協力者をモックにする）かで、同じものが別の層に数えられる
- **分類の軸はほかにもある**: Google のテストサイズ（小・中・大）、Microsoft の L0〜L3、Kent Beck の Test Desiderata（良いテストの 12 の性質）
- **E2E の評価**: 「遅い・不安定・原因を特定しにくい」とされてきた（Google、2015 年）。
  一方で「テストが実際の使われ方に近いほど自信が得られる」（Dodds）という原則もある
- **何を重く確かめるかの考え方**: ISTQB はリスクを「影響と起こりやすさ」で表し、リスクの高いところにテストの力を多く割く（リスクベースのテスト）。
  Google は、利用者が目的を果たすための一連の操作を **Critical User Journey（CUJ）** と呼び、業務への影響の順に並べて信頼性の目標を決める

![テストの形の比較](../images/test-shapes.svg)

関連: [用語集](glossary.md)、[AI エージェント時代のテスト](ai-agent-era-testing.md)

---

## 年表

- **2009**
  - 人・組織: Mike Cohn
  - 内容: 『Succeeding with Agile』でテストオートメーションピラミッド（UI・サービス・ユニット）を説明
- **2010**
  - 人・組織: Google Testing Blog
  - 内容: テストを小・中・大のサイズで分類する（Test Sizes）
- **2012**
  - 人・組織: Martin Fowler
  - 内容: bliki「TestPyramid」。
    逆三角形を「アイスクリームコーン」と呼ぶ
- **2014**
  - 人・組織: Toby Clemson
  - 内容: マイクロサービスのテスト戦略（ユニット・統合・コンポーネント・契約・E2E）
- **2015**
  - 人・組織: Google Testing Blog
  - 内容: 「Just Say No to More End-to-End Tests」
- **2015**
  - 人・組織: Microsoft（Azure DevOps）
  - 内容: テストを L0〜L3 に分類し直し、テスト群を作り直す
- **2016**
  - 人・組織: Guillermo Rauch
  - 内容: 「Write tests. Not too many. Mostly integration.」
- **2016**
  - 人・組織: Google（John Micco）
  - 内容: テスト実行の約 1.5% が flaky（不安定）と報告
- **2018**
  - 人・組織: Spotify
  - 内容: テストハニカム
- **2018**
  - 人・組織: Ham Vocke
  - 内容: 「The Practical Test Pyramid」（martinfowler.com）
- **2019**
  - 人・組織: Kent Beck
  - 内容: Test Desiderata（良いテストの性質）
- **2020**
  - 人・組織: Google Testing Blog
  - 内容: 「Fixing a Test Hourglass」（砂時計形を直す）
- **2021**
  - 人・組織: Martin Fowler
  - 内容: 「On the Diverse And Fantastical Shapes of Testing」
- **2021**
  - 人・組織: Kent C. Dodds
  - 内容: 「The Testing Trophy and Testing Classifications」

---

## テストの形

### 一覧

| 形 | いちばん厚い層 | 主張 | 出典 |
|---|---|---|---|
| ピラミッド | ユニット | UI を通すテストは壊れやすく遅いので少なく、低いレベルを多く | [Fowler 2012](https://martinfowler.com/bliki/TestPyramid.html) |
| トロフィー | 統合 | 投資（時間）に対するリターン（自信）が大きいのは統合テスト | [Dodds 2021](https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications) |
| ハニカム | 統合（サービス単位） | 複雑さはサービス間のやり取りにある | [Spotify 2018](https://engineering.atspotify.com/2018/01/testing-of-microservices) |
| アイスクリームコーン | UI・手動 | 避ける形。UI 経由のテストと手動テストに偏る | [Fowler 2012](https://martinfowler.com/bliki/TestPyramid.html)、[Thoughtworks](https://www.thoughtworks.com/insights/blog/introducing-software-testing-cupcake-anti-pattern) |
| 砂時計 | ユニットと E2E | 避ける形。中間（統合）が薄い | [Google 2020](https://testing.googleblog.com/2020/11/fixing-test-hourglass.html) |

### テストピラミッド（Cohn・Fowler）

- Fowler は Cohn の 2009 年の書籍を出典として挙げている
- 要点: 「UI を通す高レベルの BroadStackTest より、低レベルの UnitTest をずっと多く持つべき」
  - > "you should have many more low-level UnitTests than high level BroadStackTests running through a GUI"
- UI を通す E2E は「壊れやすく、書くのが高く、実行に時間がかかる」
- 高レベルのテストは「**2 番目の防御線**」。
  高レベルのテストで見つかったバグは、直す前にユニットテストで再現する
- 脚注: 「高レベルのテストが速く、安定していて、直すのも安いなら、低レベルのテストは要らない」
- 出典: [Test Pyramid（2012-05-01、2017 年に追記）](https://martinfowler.com/bliki/TestPyramid.html)、[The Practical Test Pyramid（Ham Vocke、2018）](https://martinfowler.com/articles/practical-test-pyramid.html)

### テストトロフィー（Dodds）

- 層は上から **E2E・統合・ユニット・静的**
- 定義（Dodds）:
  - ユニット: 依存（協力者）が無いか、依存をモックにした単位のテスト
  - 統合: 複数の単位が一緒に動くことを確かめるテスト
  - E2E: モックをできるだけ使わずに動くことを確かめるテスト
  - 静的: JavaScript では型チェックやリントが「当然ではない」ので層として足した
- 判断の軸は投資対効果: 「リターン」は**自信**、「投資」は**時間**
- 「すべての用語に単一の定義を与えようとするのは無駄な努力」とも書いている
- 原則: 「テストがソフトウェアの使われ方に近いほど、得られる自信は大きい」（Testing Library の指針）
- 出典:
  - [The Testing Trophy and Testing Classifications（2021-06-03）](https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications)
  - [Testing Library の指針](https://testing-library.com/docs/guiding-principles/)
  - [Write tests](https://kentcdodds.com/blog/write-tests)（Rauch のツイート 2016-12-10 の解説）

### テストハニカム（Spotify）

- 層は 3 つ
  - **Integrated Test**: 他システムの正しさ次第で成否が変わるテスト（J.B. Rainsberger の定義を引用）。
    壊れやすい
  - **Integration Test**: 自サービスを比較的孤立させて、外とのやり取りの点に集中して確かめる
  - **Implementation Detail Test**: 自然に孤立していて内部が複雑な部分だけ（例: CI のビルドログの解析）
- 主張: 「マイクロサービスの最大の複雑さはサービスの中ではなく、他とのやり取りにある」。
  従来のピラミッドは「有害になりうる」
- 方針: 統合テストに集中し、実装詳細のテストは少し、Integrated Test はさらに少なく（**理想はゼロ**）
- 代償: 実行時間がミリ秒から数秒に増える
- 出典: [Testing of Microservices（2018-01-11、André Schaffer・Rickard Dybeck）](https://engineering.atspotify.com/2018/01/testing-of-microservices)

### 形の違いは定義の違い（Fowler 2021）

- ユニットテストには 2 つの流儀がある（Jay Fields の用語）
  - **sociable**: 本物の協力者を使う。
    古典的な XP のユニットテスト
  - **solitary**: 協力者をテストダブルにする。
    モック派
- ハニカム派の「ユニットテスト」は solitary を指しているので、「ピラミッド対ハニカムの議論は意味を失う（moot）」
- Fowler が問題にしているのは比率の議論そのもの。
  Justin Searls の言葉を引用している
  - > "Nearly zero teams write expressive tests that establish clear boundaries,
    > run quickly & reliably, and only fail for useful reasons."
  - 「そこに集中しよう」
- 出典: [On the Diverse And Fantastical Shapes of Testing（2021-06-02）](https://martinfowler.com/articles/2021-test-shapes.html)

### 砂時計（Google 2020）

- ユニットテストと E2E が多く、中くらいの統合テストがほとんど無い形
- 直し方: テスト対象のシステムとテスト基盤を設計し直し、コンポーネントを**安定して統合テストできる**ようにし、ピラミッドに戻す
- 出典: [Fixing a Test Hourglass（2020-11-09）](https://testing.googleblog.com/2020/11/fixing-test-hourglass.html)

---

## 分類の軸

形とは別に、「何でテストを分類するか」の考え方がある。

### Google のテストサイズ

| サイズ | 制約（概要） | おおよその対応 |
|---|---|---|
| 小 | 1 プロセスで動く。DB などの別プログラムを起動しない | ユニット |
| 中 | 1 台のマシンの中（localhost の DB やサービス） | 統合 |
| 大 | 制約なし（複数マシン・外部） | E2E・システム |

- 「サイズ（使う資源）」と「スコープ（確かめる範囲）」を分けて考える
- 呼び名は重要ではない、とも書いている
- 出典: [Test Sizes（Google Testing Blog、2010）](https://testing.googleblog.com/2010/12/test-sizes.html)、[Software Engineering at Google 11 章](https://abseil.io/resources/swe-book/html/ch11.html)、[14 章 Larger Testing](https://abseil.io/resources/swe-book/html/ch14.html)

### Microsoft（Azure DevOps）の L0〜L3

| レベル | 内容 | 時間の目安 |
|---|---|---|
| L0 | メモリ内だけで動くユニットテスト | 60 ms 未満 |
| L1 | SQL やファイルシステムに依存してよい | 400 ms 未満（最大 2 秒） |
| L2 | テスト用にデプロイしたサービスに対する機能テスト（依存は限定） | — |
| L3 | 本番に近い環境での統合テスト | — |

- 方針: **必要な情報が得られるいちばん低いレベル**でテストを書く
- 2015 年 2 月に品質の方針を決め、既存のテスト群をこの分類で作り直した
- 出典: [Shift testing left with unit tests（Microsoft Learn）](https://learn.microsoft.com/devops/develop/shift-left-make-testing-fast-reliable)、[Testing in a cloud delivery cadence（Brian Harry、2017）](https://devblogs.microsoft.com/bharry/testing-in-a-cloud-delivery-cadence/)

### マイクロサービスのテストの種類（Clemson 2014）

- ユニット・統合・コンポーネント・**契約**・E2E の 5 種類
- コンポーネントテスト: マイクロサービス全体を 1 つの単位として、外部をテストダブルにして確かめる
- 契約テスト: サービス間の約束（API の形）を確かめる。
  消費側が期待を書く「consumer-driven contract」がよく使われ、Pact などのツールがある
- 契約テストは E2E を**補うもの**で、置き換えるものではない、という説明が多い
- 出典: [Testing Strategies in a Microservice Architecture（2014-11-18）](https://martinfowler.com/articles/microservice-testing/)、[Pact のドキュメント](https://docs.pact.io/)

---

## 良いテストの性質

### Kent Beck の Test Desiderata

2019

テストに望ましい 12 の性質。
すべてを満たす必要はなく、性質どうしはトレードオフになる（スライダーのように扱う）。

| 性質 | 意味 |
|---|---|
| Isolated | 実行順に結果が左右されない |
| Composable | 組み合わせて実行できる |
| Deterministic | 何も変わらなければ結果も変わらない |
| Fast | 速い |
| Writable | 書くのが安い |
| Readable | 読んで、なぜあるのかがわかる |
| Behavioral | 振る舞いの変化に反応する |
| Structure-insensitive | 構造（実装）だけが変わっても結果が変わらない |
| Automated | 人の手が要らない |
| Specific | 失敗したとき原因がはっきりする |
| Predictive | 全部通れば本番でも動くと予測できる |
| Inspiring | 通ると自信が得られる |

- 出典: [Test Desiderata（Kent Beck、Medium）](https://medium.com/@kentbeck_7670/test-desiderata-94150638a4b3)、[testdesiderata.com](https://testdesiderata.com/)

### そのほかの原則

- テストが使われ方に近いほど自信が得られる。
  「Code Coverage < Use Case Coverage」: [Kent C. Dodds](https://kentcdodds.com/blog/how-to-know-what-to-test)
- **実装の詳細をテストしない（偽の自信になる）**: [Kent C. Dodds](https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications)
- **高レベルのテストで見つけたバグは、低レベルのテストで再現してから直す**: [Fowler](https://martinfowler.com/bliki/TestPyramid.html)
- **カバレッジは「テストされていない場所を探す」のに役立つが、テストの良さを示す数値としてはほとんど役に立たない**: [Fowler: TestCoverage](https://martinfowler.com/bliki/TestCoverage.html)
- **必要な情報が得られるいちばん低いレベルでテストする**: [Microsoft](https://learn.microsoft.com/devops/develop/shift-left-make-testing-fast-reliable)

---

## 重要な流れとリスク

### リスクベースのテスト（ISTQB）

- **リスク**: 将来、悪い結果を生みうる要因。
  ふつうは**影響**と**起こりやすさ**で表す
- **リスクのレベル**: 影響と起こりやすさで決まるリスクの重要さ。
  高・中・低のような定性的な表し方も、数値の表し方もある
- **リスクベースのテスト**: テストの活動と資源の選び方・優先順位を、リスクの種類とレベルに基づいて決める。
  リスクが高いほど、多くの力を割く

- 出典: ISTQB の用語集（[第三者のサイトによる引用](https://softwaretestpilot.com/istqb/glossary/risk-level)）、[Wikipedia: Risk-based testing](https://en.wikipedia.org/wiki/Risk-based_testing)。
  正確な文言は ISTQB の公式の用語集で確かめる

### Critical User Journey（Google）

- CUJ は「利用者が、ある結果を得るためにサービスと行う一連のやり取り」
- 信頼性の目標（SLO）を作る最初の手順は、**CUJ を書き出し、業務への影響の順に並べる**こと
- プロダクト・開発・SRE のチームが、対象の CUJ について共通の理解を持つことが鍵とされる
- CUJ は、利用者の目的と、そのための手順（開始の条件、成功と失敗の条件）として表す
- 出典:
  - [Google Cloud: A practical guide to setting SLOs](https://cloud.google.com/blog/products/management-tools/practical-guide-to-setting-slos)
  - [Google Cloud: How to design good SLOs](https://cloud.google.com/blog/products/devops-sre/how-to-design-good-slos-according-to-google-sres)
  - [Google SRE: Product-Focused Reliability for SRE](https://sre.google/resources/practices-and-processes/product-focused-reliability-for-sre/)

---

## E2E テストについての従来の評価

### 弱点として挙げられてきたこと

- **遅い・不安定・デバッグしにくい**: Google Testing Blog は 2015 年の「Just Say No to More End-to-End Tests」で E2E に頼りすぎることに反対した。
  2020 年の記事でも同じ評価を繰り返している
  - 70/20/10（ユニット・統合・E2E）の比率がこの記事に由来するとしてよく引用されるが、**記事の本文で確認できなかった**（コメント欄では議論されている）
- **flaky（同じコードで成否が変わる）**: Google では、テスト実行の約 **1.5%** が flaky な結果を出していた。
  別の資料では、420 万件のテストのうち約 16% にコードと無関係な失敗があったとされる
- 出典:
  - [Just Say No to More End-to-End Tests（2015-04-22）](https://testing.googleblog.com/2015/04/just-say-no-to-more-end-to-end-tests.html)
  - [Fixing a Test Hourglass（2020）](https://testing.googleblog.com/2020/11/fixing-test-hourglass.html)
  - [Flaky Tests at Google and How We Mitigate Them（2016-05-27）](https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html)

### 価値として挙げられてきたこと

- 実際の使われ方にいちばん近く、「Predictive（通れば本番でも動く）」の性質が強い（Beck の分類による）
- 「E2E は業務のシナリオを確かめるもの」なので、契約テストでは置き換えられない、という説明がある（Pact 周辺の解説）
- Fowler の脚注のとおり、高レベルのテストが速く安定していれば、低レベルのテストは要らない

---

## 出典

- Martin Fowler: [Test Pyramid](https://martinfowler.com/bliki/TestPyramid.html) / [On the Diverse And Fantastical Shapes of Testing](https://martinfowler.com/articles/2021-test-shapes.html) / [TestCoverage](https://martinfowler.com/bliki/TestCoverage.html)
- Ham Vocke: [The Practical Test Pyramid](https://martinfowler.com/articles/practical-test-pyramid.html)
- Toby Clemson: [Testing Strategies in a Microservice Architecture](https://martinfowler.com/articles/microservice-testing/)
- Kent C. Dodds: [The Testing Trophy and Testing Classifications](https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications) / [Write tests](https://kentcdodds.com/blog/write-tests)
- Spotify: [Testing of Microservices](https://engineering.atspotify.com/2018/01/testing-of-microservices)
- Google Testing Blog: [Test Sizes](https://testing.googleblog.com/2010/12/test-sizes.html) / [Just Say No to More End-to-End Tests](https://testing.googleblog.com/2015/04/just-say-no-to-more-end-to-end-tests.html) / [Flaky Tests at Google](https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html) / [Fixing a Test Hourglass](https://testing.googleblog.com/2020/11/fixing-test-hourglass.html)
- Software Engineering at Google: [11 章](https://abseil.io/resources/swe-book/html/ch11.html) / [14 章](https://abseil.io/resources/swe-book/html/ch14.html)
- Microsoft: [Shift testing left with unit tests](https://learn.microsoft.com/devops/develop/shift-left-make-testing-fast-reliable)
- Kent Beck: [Test Desiderata](https://medium.com/@kentbeck_7670/test-desiderata-94150638a4b3)
- Thoughtworks: [Introducing the Software Testing Cupcake (Anti-Pattern)](https://www.thoughtworks.com/insights/blog/introducing-software-testing-cupcake-anti-pattern)
