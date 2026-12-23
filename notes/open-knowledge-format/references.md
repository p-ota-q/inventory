# 参考文献

> - **結論**: 公式と第三者に分けた、OKF の出典の一覧。
> - **読むとき**: このフォルダーの文書の根拠をたどるとき。
> - **判断ガイド**: [情報の整理と共有](../../guides/knowledge.md)

このフォルダーの文書で使った資料の一覧。
発行元と資料の種類を付けた。

- 調べた日: 2026-12-19
- 調べ方: Web 検索で探し、仕様書・README・スキルは GitHub から本文を取って読んだ。
  日付やスターの数は GitHub の API で確かめた
- 種類の見方
  - **公式**: OKF のリポジトリ、または Google Cloud の資料
  - **第三者**: それ以外の会社や個人の記事・実装

---

## 1. 仕様と公式のリポジトリ

使ったところ: [facts/spec.md](facts/spec.md)、[facts/ecosystem.md](facts/ecosystem.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [SPEC.md（v0.3）](https://github.com/open-knowledge-format/open-knowledge-format/blob/main/SPEC.md) | open-knowledge-format | 公式 |
| [リポジトリの README](https://github.com/open-knowledge-format/open-knowledge-format) | open-knowledge-format | 公式 |
| [CONTRIBUTING.md](https://github.com/open-knowledge-format/open-knowledge-format/blob/main/CONTRIBUTING.md) | open-knowledge-format | 公式 |
| [okf-generate のスキル](https://github.com/open-knowledge-format/open-knowledge-format/blob/main/skills/okf-generate/SKILL.md) | open-knowledge-format | 公式 |
| [okf-consume のスキル](https://github.com/open-knowledge-format/open-knowledge-format/blob/main/skills/okf-consume/SKILL.md) | open-knowledge-format | 公式 |
| [Knowledge Catalog への出し入れ](https://github.com/open-knowledge-format/open-knowledge-format/blob/main/connectors/gcp-knowledge-catalog.md) | open-knowledge-format | 公式 |
| [Apache Ossie との組み合わせ](https://github.com/open-knowledge-format/open-knowledge-format/tree/main/usecases/ossie) | open-knowledge-format | 公式 |
| [旧リポジトリ（v0.2）](https://github.com/GoogleCloudPlatform/open-knowledge-format) | Google Cloud | 公式 |
| [最初の公開場所（okf/）](https://github.com/GoogleCloudPlatform/knowledge-catalog/tree/main/okf) | Google Cloud | 公式 |

## 2. 発表と経緯

使ったところ: [facts/ecosystem.md](facts/ecosystem.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [Introducing the Open Knowledge Format](https://cloud.google.com/blog/products/data-analytics/how-the-open-knowledge-format-can-improve-data-sharing) | Google Cloud Blog | 公式 |
| [LLM Wiki（gist）](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f) | Andrej Karpathy | 第三者 |
| [OKF v0.3 の発表の記事](https://itbrief.news/story/google-updates-open-knowledge-format-with-v0-3-rules) | IT Brief | 第三者 |

## 3. 評価と第三者の実装

使ったところ: [facts/ecosystem.md](facts/ecosystem.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [The Format Convergence](https://ontologist.substack.com/p/the-format-convergence) | The Ontologist | 第三者 |
| [OKF FAQ](https://okf.md/faq/) | okf.md（運営者不明） | 第三者 |
| [Open Knowledge Format 0.3: What Changed](https://fdeinterviews.com/blog/open-knowledge-format-okf-0-3-what-changed) | FDEInterviews | 第三者 |
| [okf（crates.io）](https://crates.io/crates/okf) | W4G1 | 第三者 |
| [lokf（PyPI）](https://pypi.org/project/lokf/) | nicholsn | 第三者 |

## 4. ナレッジ集への影響

使ったところ: [design/adoption.md](design/adoption.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [Starlight の frontmatter の定義（schema.ts）](https://github.com/withastro/starlight/blob/main/packages/starlight/src/schema.ts) | Astro | 第三者 |
| [Viewing YAML Metadata in your Documents](https://github.blog/news-insights/product-news/viewing-yaml-metadata-in-your-documents/) | GitHub Blog | 第三者 |

このリポジトリの `site/docs/build.py` と `site/docs/style_check.py` も読んだ。

## 開けなかった資料

- heise の「Open Knowledge Format: AI Knowledge as Markdown Files」（URL が 404）
- Medium の「Google Quietly Shipped a New Standard」（403）
