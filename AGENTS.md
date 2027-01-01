# Project Guidelines

## 一般

- コード生成やコメント、ドキュメントは日本語で記述してください。
- IT の用語を無理に日本語にしないでください。
  カタカナや英語のまま使うのが標準の言葉は、そのまま使います。
  直訳で意味が伝わりにくくなる書き方も避けます。
  PR・issue・コミットメッセージ・チャットの返答も同じです。
  - そのまま使う言葉の例: PR・CI・push・provider・hook・トークン・コンフリクト・ドラフト・オープン・マージ
  - 悪い例: トークンを「合言葉」、コンフリクトを「ぶつかり」、ドラフトを「下書き」、PR のオープンを「公開」と訳す
- このリポジトリは個人開発用のモノレポです。

## リポジトリ構造

- `guides/` — 判断ガイド。状況から案と文書を選ぶための、文書全体の入口（分野ごとに 1 枚）
- `apps/` — 公開レベルの完成度を持つアプリ（就活・ポートフォリオ等）
- `lab/` — 技術検証・実験コード（typescript / python / go）
- `learning/` — 資格学習（Azure）・英語学習用のコード・メモ
- `articles/` — ZennやQiitaなどの技術記事原稿
- `notes/` — 特定のアプリに依存しない汎用的な技術調査メモ
- `site/` — GitHub Pages で公開するページの設定（`pages.json`）と、ホーム・共通ナビ
- `scripts/` — リポジトリや開発環境の運用の自動化スクリプト

## ドキュメントサイト

`guides/`・`notes/`・`articles/`・`lab/`・`apps/`・`learning/` の Markdown は、`main` に push すると GitHub Pages のドキュメントサイト（`/inventory/docs/`）に自動で載る。詳しくは `site/README.md`。

- タイトル（最初の `#` 見出し）・最終更新日・サイドバー・フォルダの一覧ページ・最近の更新は自動で作るので、サイト用に手で作ったり書き足したりしない
- リンクは、リンク先のファイルへの相対パスで書く（見出しは `file.md#見出し`）。GitHub とサイトの両方で動く
- GitHub でだけ見せたい案内は `<!-- github-only -->` と `<!-- /github-only -->` で囲む
- 「やりたいことから探す」（`site/docs/index.md`）だけは手で書く。新しいテーマの文書を足したら、合う項目があれば足す
- 新しい文書を足したら、合う分野の判断ガイド（`guides/*.md`）にリンクを足し、文書の冒頭に「結論・読むとき・判断ガイド」を書く（形は [notes/writing-guide.md](notes/writing-guide.md#9-文書の形)）。結論が変わる直しをしたら、冒頭とガイドの表も直す
- 足し忘れは CI（`docs-check`）が見つける。手元では `python3 site/docs/guide_check.py`
- リンク切れは CI（`docs-check`）が見つける。手元では `python3 site/build.py --out /tmp/pages/inventory --strict`

## 自律作業

ラベル `autonomous` の issue を進めるときは、スキル `.claude/skills/autonomous-work/SKILL.md` の決まりに従う（issue に計画と進み具合を書く・PR に `Refs #番号`・公開してはいけないことを書かない）。

## 公開リポジトリの点検

このリポジトリは公開されている。
勤め先・取引先・同僚が分かることを書かない決まりと、持ち主が確かめてそのままでよいとした書き方の一覧は、[.claude/skills/autonomous-work/SKILL.md](.claude/skills/autonomous-work/SKILL.md#5-公開してよいかの点検) にある。
PR のレビューでも、この一覧にある書き方は指摘しない。

CI（`public-check`）が、どの PR でも、鍵・トークン・勤め先や取引先の名前などを調べて、見つかれば失敗にする。

## PR の出し方

PR は、いつもドラフトで作る。

1. ドラフトで作り、差分を自分で読み直してレビューする。
   直すのがよい所は直して push し、CI も通す
2. 問題がなくなったら、Ready for review にする。
   ここで初めて、別の AI のレビューが動く（ドラフトの間は動かないので、レビューの回数と費用が減る）

## PR のマージ

持ち主の確認は待たない。
CI が全部通り、別の AI（`ai-review.yml` の Gemini）が承認した PR は、`auto-merge.yml` が自動でマージする。
まだマージしてほしくない PR は、ドラフトにするか、ラベル `hold` を付ける。
Dependabot の PR は、パッチ版の更新だけなら、CI が通れば自動でマージする（AI のレビューは付かない）。
マイナー版以上は、手でマージする。
詳しくは [.claude/skills/autonomous-work/SKILL.md](.claude/skills/autonomous-work/SKILL.md#4-レビューとマージ) にある。

## Markdown の書き方

- `notes/` の文書は [notes/writing-guide.md](notes/writing-guide.md) に従う（1 行に 1 文・リストの入れ子は 2 段まで・表は 3 列まで など）。`guides/`・`lab/`・`learning/`・`apps/` の文書も、これに合わせる（`articles/` は投稿先の書き方に従う）
- 書いたり直したりした Markdown は `python3 site/docs/style_check.py <ファイル>` で確かめる。`guides/`・`notes/`・`lab/`・`learning/`・`apps/` は CI（`docs-check`）でも調べ、外れていれば失敗になる

## コーディングスタイル

### TypeScript
- インデント: スペース2つ
- セミコロン: あり
- クォート: シングルクォート
- 型定義を積極的に使用する

### Python
- PEP 8 に準拠
- インデント: スペース4つ
- 型ヒントを使用する

### Go
- `gofmt` に準拠
- インデント: タブ

## コミットメッセージ

[Conventional Commits](https://www.conventionalcommits.org/) に従ってください。

> **要約**: コミットメッセージに `type(scope): 説明` の形式を使い、変更内容を人間にもツールにも分かりやすくする規約。  
> SemVer と連動し、`fix` → PATCH、`feat` → MINOR、`BREAKING CHANGE` → MAJOR に対応する。  
> CHANGELOG の自動生成やバージョンバンプの自動化に活用できる。

### フォーマット

```
<type>(<scope>): <subject>

[任意の本文]

[任意のフッター]
```

### type 一覧

| type | 意味 | 例 |
|------|------|-----|
| `feat` | 新機能 | `feat(lab/typescript): Zodバリデーションのサンプルを追加` |
| `fix` | バグ修正 | `fix(apps): ログインページのリダイレクトループを修正` |
| `docs` | ドキュメントのみ | `docs: READMEにディレクトリ構成図を追加` |
| `style` | フォーマット変更（動作に影響なし） | `style(lab/python): Black でフォーマット適用` |
| `refactor` | リファクタリング | `refactor(apps): API クライアントを共通モジュールに分離` |
| `test` | テスト追加・修正 | `test(lab/go): ハンドラーのユニットテストを追加` |
| `chore` | ビルド・ツール変更 | `chore: .editorconfig を追加` |

### scope の付け方

`scope` にはディレクトリ名を指定してください（例: `feat(lab/typescript): ...`）。  
リポジトリ全体に関わる変更の場合は scope を省略してもOKです（例: `docs: READMEを更新`）。

### 破壊的変更

破壊的変更がある場合は、type の後に `!` を付けるか、フッターに `BREAKING CHANGE:` を記述してください。

```
feat(apps)!: 認証方式をJWTからOAuth2に変更
```
