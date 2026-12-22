# リポジトリの様子

> - **結論**: 課題・PR・文書の古さを、Python の標準ライブラリだけで 1 枚の静的なページにまとめる。
> - **読むとき**: リポジトリの様子のページの見方・動かし方・区切りの変え方を知りたいとき。
> - **判断ガイド**: [情報の整理と共有](../../../guides/knowledge.md)

このリポジトリの課題・PR・文書の古さを、1 枚の静的なページにまとめる。
GitHub Pages の `/inventory/status/` に出る。
スマホで開いて、自動で進めている作業がどこまで進んだかと、見直しどきの文書をすぐ見るためのもの。

選んだ理由と、ほかの OSS との比較は [情報を俯瞰するダッシュボードの OSS](../../../notes/dashboard-oss/comparison.md) にまとめた。

## 見せるもの

上から次の順に並ぶ。

- **数のカード**: 確認待ちの PR・開いている課題・見直しどきの文書
- **推移**: 開いている課題・開いている PR・見直しどきの文書の数を、日ごとの小さな線のグラフにする。
  点に指を置くと、その日の数が出る。
  下の「表で見る」で数の表も開ける
- **自動で進めている作業**: ラベル `autonomous` の課題と、本文のチェックリストの進み具合。
  確認を待っている PR があればその PR と、課題の最後のコメント（「次にやること」の節があればそこ）も出す。
  確認待ちの PR のある作業を先に並べる
- **開いている PR**: 下書きでないものに「確認待ち」の印を付ける。
  作ってから何日か、本文の `Refs #N` で指す課題も出す
- **この 7 日のふりかえり**: マージした PR・閉じた課題・足した文書。
  9 件目からはたたむ
- **ほかの開いている課題**
- **見直しどきの文書**: 「調べた日: YYYY-MM-DD」から 90 日以上たった文書を、古い順に出す。
  180 日を超えると「古い」とする。
  調べた日の無い文書は、Git の最終更新日で測り、そう書き分ける
- **そのほかの文書**: たたんで件数だけ見せる

対象の文書は、ドキュメントサイトと同じ（`site/docs/docs.json` の `sections` と `exclude`）。

## 仕組み

- `main` に push したときと毎朝 6 時（日本時間）に、`pages.yml` がサイト全体と一緒にこのページを作る（`site/pages.json` の `build`）
- GitHub の API で、開いている課題と PR、閉じた課題と PR、最近のコメントを読む。
  ワークフロー自身のトークン（`GITHUB_TOKEN`）を使い、読むのは公開の情報だけ
- API が読めないときは、その欄に理由を書いてページは作る。
  サイトの配信は止めない
- 推移は `main` にコミットしない。
  組み立てのたびに、いま配信中の `/status/history.json` を読んで今日の分を足し（同じ日は置き換える）、新しい成果物に入れる。
  180 日より前の分は捨てる
- 推移が読めないときは、通信を 1 回やり直す。
  それでも読めなければ、ページにそう書いて今日の分から貯め直す
- Python の標準ライブラリだけで動く。
  npm やサーバーは要らない
- `repo-dashboard-check.yml` が、このフォルダを変えた PR で、ページをスマホの幅（390px）で明るい表示と暗い表示の両方で撮る。
  横へのはみ出しとコンソールのエラーを調べ、画面写真を成果物に残す

```mermaid
flowchart TB
  A[main に push] --> B[pages.yml]
  B --> C[dashboard.py]
  C --> D[文書の古さ]
  C --> E[GitHub の課題と PR]
  C --> H[配信中の history.json]
  C --> F[index.html と history.json]
  F --> G[GitHub Pages]
  G -.次の組み立てで読む.-> H
```

## 手元で動かす

リポジトリ直下で動かす。
`--offline` を付けると GitHub も推移も読まない。
`--history-url`（または環境変数 `STATUS_HISTORY_URL`）を付けると、そこにある推移に今日の分を足す。

```sh
python3 lab/python/repo-dashboard/dashboard.py --out /tmp/status
python3 lab/python/repo-dashboard/dashboard.py --out /tmp/status --offline
python3 lab/python/repo-dashboard/dashboard.py --out /tmp/status \
  --history-url https://p-ota-q.github.io/inventory/status/history.json
python3 -m http.server -d /tmp/status 8000
```

テスト（ネットワークには出ない）:

```sh
python3 -m unittest discover -s lab/python/repo-dashboard -p 'test_*.py'
```

スマホの幅での見た目（Playwright の Python 版と Chromium が要る）:

```sh
python3 lab/python/repo-dashboard/screenshot.py /tmp/status/index.html --out /tmp/shots
```

## 区切りを変える

`dashboard.py` の上のほうの定数で変える。

| 定数 | 意味 | 今の値 |
|---|---|---|
| `STALE_DAYS` | 見直しどきとする日数 | 90 |
| `OLD_DAYS` | 古いとする日数 | 180 |
| `RETRO_DAYS` | ふりかえりの期間 | 7 |
| `HISTORY_DAYS` | 推移を残す日数 | 180 |

## 試していないこと

- 開いている課題と PR が 100 件を超えたとき（1 ページ目しか読まない）
- GitHub の API の回数制限にかかったとき（トークンがあれば 1 時間に 1,000 回まで）
- 1 週間にマージした PR が 50 件を超えたとき（閉じた PR は新しい 50 件だけ読む）
- 配信中の推移が読めなかったとき（今日の分から貯め直すので、それまでの推移は消える）
