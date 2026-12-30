# site

GitHub Pages（`https://p-ota-q.github.io/inventory/`）に配信するサイトの設定です。
モノレポの中のいくつかのフォルダを集めて1つのサイトにし、ホームと共通ナビを付けます。
リポジトリの Markdown を読むためのドキュメントサイト（`/docs/`）もここで作ります。

| ファイル | 役割 |
|---|---|
| `pages.json` | 公開するページの一覧。ここに書いたフォルダ（またはコマンドで作ったもの）だけが配信される |
| `home.html` | ホーム（サイトのルート）のテンプレート |
| `site-nav.js` | 全ページの上に出る共通ナビ（Web Component。ページ側の CSS と干渉しない） |
| `build.py` | 上の3つから `_site/` を組み立てる。`.github/workflows/pages.yml` が実行する |
| `docs/` | ドキュメントサイト（Astro Starlight）。下の「ドキュメントサイト」を参照 |

元のファイルは書き換えません。共通ナビは、配信用にコピーした HTML にだけ差し込みます。
出力先は毎回空にしてから作るので、同じコミットからは何度動かしても同じサイトになります（ホームの更新日時と、`/status/` の課題と PR を除く）。

## 自動で動くもの

| いつ | 何が | すること |
|---|---|---|
| `main` に push | `pages.yml` | サイト全体を組み立てて配信する。どのフォルダの変更でも必ず組み立て直すので、対象のフォルダを書き足す作業はない |
| 毎朝 6 時（日本時間） | `pages.yml` | 組み立て直して配信する。リポジトリの様子（`/status/`）の課題と PR を新しくするため |
| どのブランチでも push | `docs-check.yml` | 組み立てのテストと、文書のリンク切れ（ファイル・見出し）の検査、`guides/`・`notes/`・`lab/`・`learning/`・`apps/` の書き方の検査、判断ガイド（`guides/`）へのリンクと冒頭の案内の検査。壊れていれば失敗にする（配信は止めない） |
| 月に 1 回 | Dependabot（`.github/dependabot.yml`） | `docs/` の npm パッケージを上げる PR を作る。パッチ版だけなら、CI が通れば自動でマージされる |

## ページを追加する

1. `pages.json` の `pages` に1件足す

   ```jsonc
   {
     "slug": "my-page",          // URL になる（/inventory/my-page/）。半角英小文字・数字・ハイフン
     "src": "apps/my-app/dist",  // 配信するフォルダ（リポジトリ直下からのパス）。中の index.html が入口
     "title": "ページ名",
     "description": "ホームとナビに出る一言説明",
     "category": "アプリ",       // ホームではカテゴリごとにまとめて並ぶ
     "listed": true,             // false にするとホームとナビの一覧に出さない（URL を知っていれば開ける）
     "nav": true                 // false にすると、そのページには共通ナビを差し込まない
   }
   ```

   フォルダをそのまま配るのではなく、コマンドで作る場合は `src` の代わりに `build` を書く。
   `{out}` は出力先のフォルダ、`{python}` は `build.py` を動かしている Python に置き換わる。

   ```jsonc
   "build": ["{python}", "site/docs/build.py", "--out", "{out}"]
   ```

2. `main` に push する

`src` のフォルダの中の `README.md`・`CLAUDE.md`・`AGENTS.md` とドットファイルは配信しません。

## ドキュメントサイト（`docs/`）

`guides/`・`notes/`・`articles/`・`lab/`・`apps/`・`learning/` の Markdown を、スマホでも読みやすいサイトにします。
文書は GitHub で読むときと同じ書き方（CommonMark ＋ GFM）のまま使い、元のファイルは書き換えません。
ただし段落の中の改行は、サイトではそのまま改行にします（GitHub では空白になる）。1 文 1 行で書いた文書が、スマホで長い塊にならないようにするためです。
字間・行間・リストの字下げ・表の横スクロールなど、スマホで読むための見た目は `docs/src/custom.css` にまとめています。
見出しは語の途中で折らず、文節の切れ目で折り返します（`custom.css` と、切れ目に `<wbr>` を入れる `docs/src/components/Head.astro` のスクリプト）。

| ファイル | 役割 |
|---|---|
| `docs/docs.json` | 載せるフォルダ（`sections`）と分野の名前、載せないファイル（`exclude`。`*` はフォルダもまたぐ）、サイトの URL |
| `docs/index.md` | トップページの元。「やりたいことから探す」は手で書く。`<!-- auto:recent -->`・`<!-- auto:sections -->` の所に一覧が自動で入る |
| `docs/build.py` | 組み立てる（下の流れ）。`docs/test_build.py` がそのテスト |
| `docs/style_check.py` | 文書が書き方の目安（`notes/writing-guide.md`）から外れている所を挙げる。`--strict` のとき（CI）は、外れていれば失敗にする（コードの行の長さは数えるだけ）。`docs/test_style_check.py` がそのテスト |
| `docs/guide_check.py` | 載せる文書が、どれかの判断ガイド（`guides/`）からリンクされ、冒頭に「結論・読むとき・判断ガイド」があるかを調べる。`docs/test_guide_check.py` がそのテスト |
| `docs/astro.config.mjs` ほか | Starlight の設定・図（Mermaid）の描画・見た目・検索の日本語の文言 |
| `docs/package.json`・`package-lock.json` | 使うパッケージの版を固定する |

`build.py` がすること（どれも手でやる必要はない）:

- 文書の最初の見出し（`#`）をタイトルに、Git の履歴を最終更新日（冒頭の案内だけを直したコミットは数えない）に、GitHub の編集画面を「ページを編集」のリンクにする
- リンクをサイトの URL に直す。見出しへのリンク（`#…`）は GitHub と同じ ID なのでそのまま動く。Markdown 以外のファイルやフォルダへのリンクは GitHub に向け、画像はサイトにコピーする
- README のないフォルダには、中の文書の一覧ページを作る。フォルダの呼び名は、親の README の「`### aws/ — AWS での実装`」のような見出しから取る
- サイドバー・トップの「最近の更新」「分野から探す」を作る
- npm のパッケージを、入っていないか `package-lock.json` が変わったときだけ入れ直す
- 出来たサイトの、ページ・ファイル・見出しへのリンク切れを調べる（`--strict` なら失敗にする）
- どの文書でも、`<!-- github-only -->` と `<!-- /github-only -->` で囲んだ所はサイトに出さない（GitHub で見ている人への案内用）
- サイトのホームと同じく、検索エンジンには出さない（`noindex`）

作るもの（`docs/src/content/docs/`・`docs/src/generated/`・`.astro/` など）は毎回消してから作り直し、コミットしません。

## 手元で確かめる

Python 3.10 以上と Node.js 22（`docs/package.json` の `engines`）が要ります。npm のパッケージは自動で入ります。

```sh
python3 site/build.py --out /tmp/pages/inventory --strict
python3 -m http.server -d /tmp/pages 8000
# http://localhost:8000/inventory/ を開く（ドキュメントは /inventory/docs/）

# ドキュメントサイトのテストだけ
python3 -m unittest discover -s site/docs -p 'test_*.py'
```

本番と同じ `/inventory/` の下に置くと、リンクやナビの表示を本番と同じ条件で確かめられます。
