# リポジトリの様子

このリポジトリの課題・PR・文書の古さを、1 枚の静的なページにまとめる。
GitHub Pages の `/inventory/status/` に出る。
スマホで開いて、自動で進めている作業がどこまで進んだかと、見直しどきの文書をすぐ見るためのもの。

選んだ理由と、ほかの OSS との比較は [情報を俯瞰するダッシュボードの OSS](../../../notes/dashboard-oss/comparison.md) にまとめた。

## 見せるもの

- **自動で進めている作業**: ラベル `autonomous` の課題と、本文のチェックリストの進み具合
- **開いている PR**: 下書きか、作ってから何日か、本文の `Refs #N` で指す課題
- **ほかの開いている課題**
- **最近マージした PR**: 14 日以内のもの
- **見直しどきの文書**: 「調べた日: YYYY-MM-DD」から 90 日以上たった文書を、古い順に出す。
  180 日を超えると「古い」とする
- **そのほかの調べた日のある文書**: たたんで件数だけ見せる

対象の文書は、ドキュメントサイトと同じ（`site/docs/docs.json` の `sections` と `exclude`）。
「調べた日」の無い文書は数えない。

## 仕組み

- `main` に push したときと毎朝 6 時（日本時間）に、`pages.yml` がサイト全体と一緒にこのページを作る（`site/pages.json` の `build`）
- GitHub の API で、開いている課題と PR、閉じた PR を読む。
  ワークフロー自身のトークン（`GITHUB_TOKEN`）を使い、読むのは公開の情報だけ
- API が読めないときは、その欄に理由を書いてページは作る。
  サイトの配信は止めない
- Python の標準ライブラリだけで動く。
  npm やサーバーは要らない

```mermaid
flowchart TB
  A[main に push] --> B[pages.yml]
  B --> C[dashboard.py]
  C --> D[文書の調べた日]
  C --> E[GitHub の課題と PR]
  C --> F[index.html]
  F --> G[GitHub Pages]
```

## 手元で動かす

リポジトリ直下で動かす。
`--offline` を付けると GitHub を読まない。

```sh
python3 lab/python/repo-dashboard/dashboard.py --out /tmp/status
python3 lab/python/repo-dashboard/dashboard.py --out /tmp/status --offline
python3 -m http.server -d /tmp/status 8000
```

テスト（ネットワークには出ない）:

```sh
python3 -m unittest discover -s lab/python/repo-dashboard -p 'test_*.py'
```

## 区切りを変える

`dashboard.py` の上のほうの定数で変える。

| 定数 | 意味 | 今の値 |
|---|---|---|
| `STALE_DAYS` | 見直しどきとする日数 | 90 |
| `OLD_DAYS` | 古いとする日数 | 180 |
| `RECENT_MERGED_DAYS` | 最近マージした PR の期間 | 14 |

## 試していないこと

- 開いている課題と PR が 100 件を超えたとき（1 ページ目しか読まない）
- GitHub の API の回数制限にかかったとき（トークンがあれば 1 時間に 1,000 回まで）
