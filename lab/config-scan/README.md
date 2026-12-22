# 構成のセキュリティ検査（config-scan）

> - **結論**: `scan.sh` 1 本で 6 つの OSS を順に動かし、結果を 1 つの Markdown にまとめられる。
> - **読むとき**: IaC・依存・鍵・CI の設定の検査を、手元か CI で実際に動かすとき。
> - **判断ガイド**: [セキュリティ対策](../../guides/security.md)

アプリの構成（IaC・コンテナ・CI の設定・依存・シークレット・コード）を、6 つの OSS でまとめて検査し、1 つの Markdown のまとめにする。
道具の選び方は [構成まで含めたセキュリティ検査](../../notes/security-scanning/README.md) に書いた。

## まとめ

- `lab/config-scan/scan.sh` 1 本で、6 つの道具を順に動かす
- 道具は Docker のイメージで動かし、版をダイジェストで固定している。
  手元に要るのは Docker と Python 3 だけ
- 結果は `summary.md`（まとめ）と、道具ごとの SARIF・ログ
- CI（`config-scan`）は、`lab/` に「高」が 1 件でもあれば落とす（Checkov は数えない）。
  「中」「低」は報告だけで、道具が動かなかったときも落とす
- クラウドの資格情報は使わない。
  動いているクラウドを見る道具（Prowler など）は動かさない
- `samples/` は、わざと危なく書いた見本。
  道具が見つけるはずのものを見つけているかを確かめるためにある

## 道具と係

| 道具 | 見るもの | ネットワーク |
|---|---|---|
| OSV-Scanner | 依存の脆弱性 | 使う |
| gitleaks | 鍵・トークン | 切る |
| Checkov | IaC（Bicep も） | 切る |
| Trivy | IaC・Dockerfile | 使う |
| zizmor | GitHub Actions | 切る |
| Semgrep CE | コード | 使う |

- 版とダイジェストは `scan.sh` の先頭にまとめている
- ネットワークを使う道具は、脆弱性のデータベース・検査のルールを取りに行く
- Trivy と Semgrep は、利用状況の送信を切る指定を付けている

## 手元で動かす

Docker（Windows なら Docker Desktop と WSL）・Git・Python 3 が要る。
リポジトリの直下で動かす。

```bash
# lab/ を検査する（samples/ は除く）
lab/config-scan/scan.sh

# わざと危ない見本を検査する
lab/config-scan/scan.sh lab/config-scan/samples \
  --workflows lab/config-scan/samples/github-actions

# 道具を選ぶ・結果の置き場所を変える
lab/config-scan/scan.sh lab --tools "gitleaks zizmor" --out /tmp/scan
```

- 結果は、既定でリポジトリの直下の `config-scan-out/` に置く（Git には入れない）
- 結果の置き場所にある古い `*.sarif`・`*.log`・`summary.md` は、動かすたびに消して作り直す
- 道具を PATH に入れてあるなら、`--runner local` で Docker を使わずに動かせる
- `--fail-on-high` を付けると、「高」が 1 件でもあれば終了コードを 3 にする（CI と同じ。Checkov は数えない）
- `--workflows` は、zizmor で見る GitHub Actions のファイルの場所（既定は `.github/workflows`）
- まとめ役（`summarize.py`）と道具選び（`select_tools.py`）のテストは `python3 -m unittest discover -s lab/config-scan -p 'test_*.py'`

## 結果の読み方

`summary.md` の最初の表で、道具ごとの件数をつかむ。
そのあとに、道具ごとに重いものから 15 件を並べる。

- **重さ**: SARIF の level をそのまま使う（error が高、warning が中、note が低）
- **Checkov**: 有料の基盤につながないと重さを付けないので、全部「高」になる。
  ルールの番号（`CKV_AZURE_14` など）で中身を読む
- **対象なし**: 依存のファイルや GitHub Actions のファイルが無かった
- **動かなかった**: 道具が SARIF を書けなかった。
  同じ場所の `道具の名前.log` を見る
- 全部の指摘は、道具ごとの SARIF にある。
  VS Code の拡張「SARIF Viewer」で開くと、ファイルの行に飛べる

## CI

`.github/workflows/config-scan.yml` が、次のときに動く。

- `lab/`・`.github/workflows/`・`.gitleaksignore`・`.trivyignore` を変える PR と、`main` への push。
  変わったファイルに関係する道具だけを動かす
- 毎週月曜の 09:00（日本時間）と、手で動かすとき（Actions の画面の Run workflow）。
  全部の道具で `lab/` を検査して、新しく見つかった脆弱性に気づく

動かす道具は `select_tools.py` が、変わったファイルから選ぶ。

| 変わったファイル | 動かす道具 |
|---|---|
| `lab/` の下のファイル全部 | gitleaks |
| 依存のファイル（ロックファイルなど） | OSV-Scanner |
| IaC・コンテナ（`*.tf`・`*.bicep`・`Dockerfile`・YAML・JSON） | Checkov・Trivy |
| コード（`*.py`・`*.ts` など）と Dockerfile・YAML | Semgrep |
| `.github/workflows/` | zizmor |
| 道具そのもの（`lab/config-scan/`・`config-scan.yml`） | 全部と、見本の検査 |

- PR では、変わったファイルにある指摘を、差分の行に注釈で出す（重い順に、警告と注意をそれぞれ 10 件まで）
- `lab/` の検査で「高」が 1 件でもあれば、ジョブを失敗にする。
  Checkov は重さを付けず全部「高」になるので数えない。
  見本の検査は報告だけ
- 結果は、実行の画面の Summary・ログと、成果物 `config-scan-results`（14 日で消える）に置く
- まとめには検査したファイルから来た文が入るので、ログに出す間はワークフローのコマンドとして読ませない
- コードスキャン（Security のタブ）には、今は送らない。
  見本の指摘が混ざって、本物の警告が埋もれるため
- 依存とアクションの更新の PR は、Dependabot が週 1 回出す（`.github/dependabot.yml`）。
  出て 7 日たたない版は入れない

## 誤検知の外し方

外すときは、理由を書いて、道具ごとの書き方で外す。

- **gitleaks**: 指摘の指紋（`ファイル:ルール:行`）を、リポジトリの直下の `.gitleaksignore` に書く。
  行がずれると指紋も変わるので、そのファイルを直したら一緒に直す
- **Checkov**: リソースの中に `checkov:skip=CKV_AZURE_14:理由` と書く
- **Trivy**: ルールの番号を `.trivyignore` に書く
- **zizmor**: 行の終わりに `# zizmor: ignore[unpinned-uses]` と書く
- **Semgrep**: 行の終わりに `# nosemgrep: ルールの名前` と書く

## 版の上げ方

1. 道具のリリースノートと、セキュリティの告知を読む。
   出て数日の版は、すぐに入れない（[乗っ取られた事件](../../notes/security-scanning/facts/supply-chain-incidents.md)）
2. 新しいタグのダイジェストを調べる
3. `scan.sh` の先頭の、タグとダイジェストを両方書き換える
4. 見本を検査して、前と同じように見つけるかを確かめる

```bash
docker buildx imagetools inspect docker.io/aquasec/trivy:0.77.0 \
  --format '{{json .Manifest.Digest}}'
```

## 今の lab/ の結果

2026-12-12 に CI で全部の道具を動かした結果で、「高」は 0 件。

- **Semgrep**: 31 件（中 30・低 1）。
  多いのは、Pixel Pal の `path.join` の使い方（パスの抜け道）の指摘。
  ほかに、Android のアクティビティの公開、`postMessage` の相手の確かめ方など
- **zizmor**: 1 件（中）。
  idol-tracker collect の checkout が資格情報を残す指摘で、PR を作るために残している
- **OSV-Scanner・gitleaks・Checkov・Trivy**: 0 件。
  Pixel Pal の依存は更新で直り、gitleaks の誤検知 4 件は `.gitleaksignore` で外した。
  `lab/` には IaC の定義が無い

## 試せなかったこと

- Windows の Docker Desktop の上では試していない
- 作業の環境からは、Semgrep のルールの配布元・OSV のデータベース・GHCR のイメージに届かなかった。
  この 3 つは CI で動くことを確かめた
