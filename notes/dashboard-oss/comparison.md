# 情報を俯瞰するダッシュボードの OSS

> - **結論**: 1 人で持つなら、サーバーの要らない Evidence や Observable Framework の形が軽い。
> - **読むとき**: 散らばった情報を一目で見るダッシュボードの道具を選ぶとき。
> - **判断ガイド**: [情報の整理と共有](../../guides/knowledge.md)

> 調べた日: 2026-12-11（版・ライセンスは 2026-12-23 に確かめ直した）。
> 各製品の公式サイト・GitHub・ブログで確かめた。
> 版や機能は変わりやすいので、使う前に公式の情報を見直す

散らばった情報を「いまどういう状態か」と一目で見るための OSS を比べる。
[ツールをまたいだ情報の見つけやすさ](../cross-tool-knowledge/README.md) の「俯瞰する」の手段を、具体的な道具に落としたもの。

## まとめ

- **形は 4 つに分かれる**: BI（Metabase・Superset）・監視（Grafana）・コードで書くレポート（Evidence・Observable Framework）・入口のページ（Glance・Homepage）。
  開発者ポータルの Backstage は別の重さを持つ
- **1 人で持つなら、サーバーの要らない形が軽い**: Evidence と Observable Framework は、ビルドのときにデータを取り、静的なサイトを出す。
  GitHub Pages に置ける
- **BI と監視は、サーバーとデータベースを持つ前提**: 多くの人で SQL を書き、権限を分けるなら向く。
  個人のリポジトリの様子を見るには重い
- **Backstage は 1 人には重すぎる**: 認証・権限・プラグインの手入れ・数週ごとの更新を自分で持つことになる
- **どれも「見る場」とセットにしないと見られなくなる**: [解決策の一覧](../cross-tool-knowledge/design/solutions.md) の 22 番と同じ

---

## 1. 形ごとの比較

| 形 | 代表 | 1 人での重さ |
|---|---|---|
| BI | Metabase・Superset | 重い |
| 監視 | Grafana | 中くらい |
| コードで書くレポート | Evidence・Observable | 軽い |
| 入口のページ | Glance・Homepage | 軽い |
| 開発者ポータル | Backstage | とても重い |

「1 人での重さ」は筆者の見立て。
サーバーを常に動かすか、データベースが要るか、更新の手間で決めた。

---

## 2. BI

### Metabase

- **得意**: SQL を書かなくても、画面の操作で問いを作ってグラフにできる
- **ライセンス**: Open Source 版は AGPL で、自分のサーバーで無料で使える
- **動かし方**: Docker のイメージか JAR。
  設定を入れるアプリ用のデータベースが別に要る
- **無料版で使えないもの**: 行や列ごとの権限・SAML などの SSO・使われ方の分析
- **有料版**: Starter は月 100 ドル（5 人まで）から
- 出典: [料金](https://www.metabase.com/pricing)・[ライセンス](https://www.metabase.com/license)

### Apache Superset

- **得意**: SQL Lab で SQL を書き、多くの種類のグラフとダッシュボードにする
- **ライセンス**: Apache License 2.0（Apache ソフトウェア財団のプロジェクト）
- **新しい版**: 6.1 が 2026-06-11 に出た。
  AI のアシスタントから MCP で使える口（任意で有効にする）や、拡張の仕組みが入った
- **動かし方**: Python のアプリ。
  メタデータのデータベースと、重い処理の裏方を組み合わせる
- 出典: [Superset 6.1 の発表（Preset）](https://preset.io/blog/apache-superset-6-1-release/)

---

## 3. 監視

### Grafana

- **得意**: 時系列のデータ（メトリクス・ログ）を、さまざまなデータソースから 1 枚に並べる
- **ライセンス**: AGPLv3（2021 年に変更）
- **新しい版**: 13.4.1（2026-12-22）。
  脆弱性の修正（CVE）が 7 件入っているので、動かしているなら上げる
- **13 の目玉**: Grafana 13 が 2026-04-21 に出た。
  ダッシュボードを Git で版管理し、PR で直す Git Sync が全エディションで正式になった
- **向き不向き**: 数値が時間で動くものに強い。
  文書の一覧や課題の中身を読むのには向かない
- 出典: [Grafana 13 の発表](https://grafana.com/blog/grafana-13-release-all-the-latest-features/)・[変更履歴](https://github.com/grafana/grafana/blob/main/CHANGELOG.md)・[ライセンス変更の告知](https://grafana.com/tags/licensing/)

---

## 4. コードで書くレポート

### Evidence

- **得意**: SQL と Markdown でレポートを書き、静的なサイトとして出す（BI as code）
- **ライセンス**: MIT
- **動かし方**: CLI で作り、ビルドした静的サイトを自分で置くか、Evidence Studio に置く
- **AI との相性**: README は、Claude Code や Cursor で手元で作れると書いている
- 出典: [evidence（GitHub）](https://github.com/evidence-dev/evidence)

### Observable Framework

- **得意**: データとダッシュボードの静的サイトを作る。
  ビルドのときにデータローダーがデータを取り、スナップショットにする
- **ライセンス**: ISC
- **新しい版**: v1.13.4（2026-03-02）。
  そのあと 9 か月あまり、新しい版は出ていない
- **書く言語**: 画面は JavaScript。
  データを取る側は、どの言語でもよい
- 出典: [framework（GitHub）](https://github.com/observablehq/framework)

---

## 5. 入口のページ

### Glance

- **得意**: RSS・GitHub のリリース・カレンダー・サーバーの状態などを 1 枚に集める
- **ライセンス**: AGPL-3.0
- **動かし方**: Go の 20 MB 未満の 1 ファイル、または Docker。
  設定は YAML の 1 ファイル
- **注意**: 開くたびにデータを取るので、サーバーを動かし続ける
- 出典: [glance（GitHub）](https://github.com/glanceapp/glance)・[リリース](https://github.com/glanceapp/glance/releases)

### Homepage

- **得意**: 自分で動かしているサービスへのリンクと状態を並べる。
  100 を超えるサービスと連携する
- **ライセンス**: GPL-3.0
- **動かし方**: Docker。
  設定は YAML か Docker のラベル
- **注意**: API の鍵を隠すために、サーバー側で中継する。
  静的なページにはならない
- 出典: [homepage の README](https://github.com/gethomepage/homepage)

---

## 6. 開発者ポータル

### Backstage

- **得意**: サービスごとに、リポジトリ・文書・担当者・監視をまとめる（CNCF のプロジェクト）
- **新しい版**: 1.58.0（2026-12-15）。
  ログ・OpenID のトークン・AWS ALB の認証などに互換性の無い変更があり、上げる前に設定の直しが要る。
  1 つ前の 1.57.0 では、新しいフロントエンドの仕組みの API が安定版になった
- **自分で動かす手間**: 権限の仕組みは最初から全部は入っていない。
  プラグインごとに手入れが要り、数週ごとの更新が一番の悩みだという
- 出典: [v1.58.0 のリリースノート](https://github.com/backstage/backstage/blob/master/docs/releases/v1.58.0.md)・[v1.57.0 のリリースノート](https://backstage.io/docs/releases/v1.57.0)・[Roadie の記事（2026-01）](https://roadie.io/blog/self-hosting-backstage-the-real-to-do-list/)

Roadie は Backstage のマネージドサービスを売る会社なので、手間を大きめに書いている可能性がある。

---

## 7. 個人のリポジトリに使うなら

このリポジトリ（文書が中心、課題と PR が少し）を見るための考察。

- **合うのは静的サイトの形**: すでに GitHub Pages があり、サーバーを増やさずに済む
- **見たいものは 3 つ**: 開いている課題と PR・文書の古さ（調べた日）・どこに何があるか
- **Evidence や Observable は道具として大きい**: npm の依存が増え、データも数十件しかない。
  この規模なら、Python の標準ライブラリだけで HTML を作るほうが手入れが少ない

実際に作ったものは [リポジトリの様子](../../lab/python/repo-dashboard/README.md)。

---

## 確認できなかったこと

- Evidence が対応するデータソースの最新の一覧
- Redash の今後の計画。
  2024 年 5 月の時点で、コミュニティで進める形になっていた（[議論](https://github.com/getredash/redash/discussions/6874)）。
  2026 年も v26.3.0 と v26.9.0（2026-09）が出ている（[リリース](https://github.com/getredash/redash/releases)）
