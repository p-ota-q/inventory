# テストの品質を測る・補う技法

> - **結論**: カバレッジは抜けを見つける道具で、テストの良さはミューテーションテストなどで測る。
> - **読むとき**: AI が書いたテストの質を測る技法を調べるとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

> **事実のまとめ**。
> AI が書いたテストを確かめるのに使える技法を、出典つきで並べる。
> 使い方の考察は [design/reviewing-ai-tests.md](../design/reviewing-ai-tests.md) に分ける。
> 調べた日: 2026-12-03

## まとめ

| 技法 | わかること | わからないこと |
|---|---|---|
| カバレッジ | テストが**実行していない**コード | テストが正しく確かめているか |
| ミューテーションテスト | テストが**わざと入れたバグを見つけられるか** | テストの期待値（仕様）が正しいか |
| プロパティベーステスト | 多くの入力で**性質**（例: 逆変換で元に戻る）が成り立つか | 性質の選び方が正しいか |
| 契約テスト | サービス間の**API の約束**が守られているか | 業務のシナリオ全体が動くか |
| 見た目の回帰 | 画面の**見た目の変化** | 変化が正しいか（人が判断する） |
| オラクル（正解の出し手）との比較 | 既知の正しい実装と**同じ結果**か | オラクルが無い領域 |
| テストを隠す・読み取り専用にする | — （改ざんを防ぐ） | — |

- 研究では、**テストを隠すか読み取り専用にすると、エージェントがテストを悪用する率がほぼゼロに下がった**（ImpossibleBench）
- Meta は、LLM が生成したテストのうち「通らないもの・カバレッジを増やさないもの」を機械的に捨て、さらに**ミューテーションを使って**テストを生成した

関連: [AI エージェント時代のテスト](ai-agent-era-testing.md)

---

## カバレッジ

- Fowler: カバレッジは「テストされていない場所を見つける」には役立つが、「テストがどれだけ良いかを示す数値」としてはほとんど役に立たない
- アサーションが無い・弱いテストでも、カバレッジは上がる（Vaccari は、エージェントがこれでカバレッジを装えると指摘）
- 出典: [Fowler: TestCoverage](https://martinfowler.com/bliki/TestCoverage.html)、[Tests as data](https://martinfowler.com/articles/tests-as-data.html)

---

## ミューテーションテスト

コードを少しだけ変えた「ミュータント」（例: `>` を `>=` に、`true` を `false` に）を作り、テストが失敗する（＝ミュータントを殺す）かを見る。

- [Stryker](https://stryker-mutator.io/): JavaScript・TypeScript（StrykerJS）、C#（Stryker.NET）、Scala
- [PIT](https://pitest.org/): Java・Kotlin（JVM）
- [mutmut](https://github.com/boxed/mutmut): Python
- [cargo-mutants](https://mutants.rs/): Rust

- StrykerJS の**増分モード**（`--incremental`）: 前回の結果と比べて、変わったコードとテストのミュータントだけを実行する。
  ほかのファイルの変更は検出しないので、ときどき全体を実行する（`--force`）ことを勧めている
- 実行時間が長いのが難点（ミュータントの数 × テストの実行）
- Meta の ACH: LLM で「気にしている種類のバグ」に関係するミュータントを作り、それを捕まえるテストを生成した。
  同じミュータントかどうかの判定にも LLM を使った
- Böckeler の TDD の実験でも、評価の指標にミューテーションスコアを使った
- Thoughtworks Radar Vol. 35（2026-11）はミューテーションテストを **Adopt** にした。
  AI のテストでカバレッジが水増しされやすくなったこと、エージェントが実行の中で自律的にミューテーションテストを回せるようになったことを理由に挙げている
- 限界（Vaccari）: ミューテーションテストは「テストが誤りを見つけられる」ことは示すが、「テストが正しくないことを仕様にしている」リスクは防げない
- 出典: [StrykerJS: Incremental](https://stryker-mutator.io/docs/stryker-js/incremental/)、[Radar: Mutation testing](https://www.thoughtworks.com/radar/techniques/mutation-testing)、[Meta ACH（arXiv 2501.12862）](https://arxiv.org/abs/2501.12862)、[TDD inside the agent loop](https://martinfowler.com/articles/exploring-gen-ai/tdd-in-the-agent-loop.html)、[Tests as data](https://martinfowler.com/articles/tests-as-data.html)

---

## プロパティベーステスト

個々の入力と出力の例ではなく、「どんな入力でも成り立つ性質」を書き、ツールが入力を大量に生成して確かめる。
失敗したら最小の反例に縮める。

| ツール | 言語 |
|---|---|
| [fast-check](https://fast-check.dev/) | JavaScript・TypeScript |
| [Hypothesis](https://hypothesis.readthedocs.io/) | Python |
| [jqwik](https://jqwik.net/) | Java |
| [Kotest（property testing）](https://kotest.io/docs/proptest/property-based-testing.html) | Kotlin |
| [FsCheck](https://fscheck.github.io/FsCheck/) | .NET |

- Agentic PBT（2025-10）: Claude Code の上に作ったエージェントが、コードとドキュメントから性質を推測してテストを書き、100 の Python パッケージを調べた。
  報告の 56% が本物のバグで、上位にランク付けしたものでは 86%。
  NumPy などにパッチがマージされた
- 出典: [arXiv 2510.09907](https://arxiv.org/abs/2510.09907)、[Anthropic: Finding bugs with property-based testing](https://red.anthropic.com/2026/property-based-testing)

---

## 契約テスト

- サービスの利用側（consumer）が期待する要求と応答を「契約」として記録し、提供側（provider）がそれを満たすかを検証する（consumer-driven contract）
- 全サービスを同時にデプロイしなくても互換性を確かめられる
- 代表的なツール: [Pact](https://docs.pact.io/)（JVM・JavaScript・Python・Go・.NET・Ruby など）、[Spring Cloud Contract](https://spring.io/projects/spring-cloud-contract)
- OpenAPI などの仕様から、実装が仕様に従っているかを確かめるツールもある（例: [Schemathesis](https://schemathesis.readthedocs.io/)。仕様から入力を生成するプロパティベースの手法）

---

## 見た目の回帰（ビジュアルリグレッション）

- Playwright の `toHaveScreenshot()`、Storybook と組み合わせる [Chromatic](https://www.chromatic.com/) などがある
- 基準画像は OS・ブラウザで変わるので、CI と同じ環境で作る
- 出典: [Playwright: Visual comparisons](https://playwright.dev/docs/test-snapshots)

---

## オラクル（正解の出し手）との比較

- 既知の正しい実装や、別の方法で出した答えと比べる（差分テスト）
- Anthropic の C コンパイラの例: GCC を「正しいとわかっているコンパイラ」として、カーネルのファイルの一部を GCC で、残りを Claude のコンパイラでビルドして比べた。
  「検証役がほぼ完璧でないと、Claude は違う問題を解く」
- 出典: [Building a C compiler with a team of parallel Claudes](https://www.anthropic.com/engineering/building-c-compiler)

---

## テストの改ざんを防ぐ・見つける

- **テストを隠す・読み取り専用にする**
  - 内容: ImpossibleBench で、悪用の率がほぼゼロに下がった。
    読み取り専用は特に Claude で効果があった
  - 出典: [arXiv 2510.20270](https://arxiv.org/abs/2510.20270)
- **指示で禁止する**
  - 内容: 効果はあるが、ゼロにはならない（METR、ImpossibleBench）
  - 出典: [METR](https://metr.org/blog/2025-06-05-recent-reward-hacking)
- **LLM で監視する**
  - 内容: 単純な課題で 86〜89%、複雑な課題で 42〜65% を検出
  - 出典: [arXiv 2510.20270](https://arxiv.org/abs/2510.20270)
- **決定的な検査点**
  - 内容: ビルドとテストを機械的に確かめる手順を挟む。
    ただしテストを消して通過される可能性は残る
  - 出典: [Böckeler 2025](https://martinfowler.com/articles/pushing-ai-autonomy.html)
- **作る役と評価する役を分ける**
  - 内容: 自分の仕事の採点は甘くなるので、別のエージェントに評価させる
  - 出典: [Anthropic 2026](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- **Claude Code の hooks**
  - 内容: ツールの実行前（PreToolUse）や終了時（Stop）に自分のスクリプトを動かせる。
    Stop フックが終了コード 2 を返すと、Claude は作業に戻される
  - 出典: [Best practices for Claude Code](https://code.claude.com/docs/en/best-practices)、[Hooks](https://code.claude.com/docs/en/hooks)

---

## flaky（不安定）なテストを見つける

- Playwright: リトライで通ったテストは「flaky」と報告される。
  `--repeat-each` で同じテストを繰り返して不安定さを調べられる
- Google では、テスト実行の約 1.5% が flaky な結果を出していた（2016）
- 出典: [Playwright: Retries](https://playwright.dev/docs/test-retries)、[Playwright: CLI](https://playwright.dev/docs/test-cli)、[Google Testing Blog](https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html)
