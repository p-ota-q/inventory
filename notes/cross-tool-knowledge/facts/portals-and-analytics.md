# 開発者ポータルとデータ分析

> - **結論**: 開発者ポータルは、普段の作業の流れに入れないと使われにくい。
> - **読むとき**: Backstage などのポータルや、開発組織の計測の道具を調べるとき。
> - **判断ガイド**: [情報の整理と共有](../../../guides/knowledge.md)

> **事実のまとめ**。
> 製品・発表・報道を出典つきで並べる。
> 筆者の推測・考察は入れない（考察は [design/](../design/) に分ける）。
> 調べた日: 2026-12-08（2026-12-11 と 2026-12-23 に公式の情報で見直した）。
> 比較記事の多くは競合するベンダーが書いたもので、相手の評価には偏りがありうる

## まとめ

- **開発者ポータル**: サービス（やプロダクト）ごとに、リポジトリ・課題・ドキュメント・担当者・監視をまとめる入口。
  OSS の Backstage と、SaaS の Port・Cortex などがある
- **Atlassian Compass は終わる**: 2026-05-13 に新規の受け付けを終え、2027-12-31 に使えなくなる。
  この日付は予定。
  カタログとスコアカードは DX に移る
- **ポータルは作業の流れに入れないと使われにくい**: DX の分析は、Slack や Jira など普段の流れに組み込まないと、開発者の使い方が浅くなると指摘していた（出典の記事は消えた）
- **データ分析は「取り込む → 整える → 見せる」の一式**: OSS の Faros Community Edition は Airbyte・Hasura・Metabase・n8n の組み合わせ。
  Fivetran には Jira を dbt で整えるパッケージがある。
  Atlassian には Atlassian Analytics がある
- **開発生産性の計測は、大手が取り込みに動いている**: Atlassian は DX を約 10 億ドルで買収した（2025-09 発表）。
  国内には Findy Team+ がある

関連: [問題の大きさと事例](problem-and-cases.md)（Backstage の始まり）、[ツール同士をつなぐ](linking-and-sync.md)

---

## 1. 開発者ポータル

- **Backstage**
  - 形: OSS のフレームワーク（CNCF）
  - 内容: ソフトウェアカタログ・TechDocs（docs as code）・Software Templates。
    自分で組み立てる
  - 出典: [Backstage 101](https://backstage.spotify.com/backstage-101)
- **Port**
  - 形: マネージドの SaaS（ノーコード）
  - 内容: Jira・PagerDuty・Sentry・Grafana などとの連携、スコアカード
  - 出典: [Port による Backstage の代替の記事](https://www.port.io/blog/top-backstage-alternatives)
- **Cortex**
  - 形: SaaS
  - 内容: マイクロサービスの一覧、SLO や運用の成熟度を守らせるスコアカード、GitHub・PagerDuty・Datadog などとの連携
  - 出典: [Cortex の記事](https://www.cortex.io/post/what-is-port)
- **Atlassian Compass（終了の予定）**
  - 形: SaaS
  - 状態: 2026-05-13 から新しい顧客は使えない。
    契約の終わりか、サポートを終える 2027-12-31（予定）に使えなくなる
  - 移る先: カタログとスコアカードは DX（DX Fabric）。
    スコアカードは自動では移らず、作り直す。
    アラートとオンコールは Jira Service Management
  - 出典: [The Next Chapter for Compass](https://www.atlassian.com/blog/company-news/the-next-chapter-for-compass)、[Migrate from Compass to DX](https://support.atlassian.com/compass/docs/migrate-from-compass-to-dx/)、[Compass changelog](https://developer.atlassian.com/cloud/compass/changelog/)
- **DX（ページによって DX Fabric・DX Service Cloud と呼ぶ）**
  - 形: SaaS（DX は Atlassian の会社）
  - 内容: カタログ・スコアカード・セルフサービス。
    単体でも、Backstage につないでも使える
  - 出典: [Introducing software catalogs, scorecards, and self-service](https://getdx.com/blog/introducing-software-catalogs-scorecards-and-self-service/)

- DX の分析: ポータルを Slack や Jira などの普段の作業の流れに組み込まないと、開発者の使い方が浅くなりやすい。
  出典の比較記事は消えていて、2026-12-23 には確かめられなかった
- DX の今の記事は、広く始めると定着しにくいので、1 つのチーム・1 つのカタログ・1 つのスコアカードから始めるよう勧めている（[What is an internal developer portal?](https://getdx.com/blog/developer-portals/)）
- Port の費用が規模によって高いという声を、Cortex の比較ページが紹介している（競合の資料なので割り引いて読む）

---

## 2. データ分析（開発組織の計測）

### Faros Community Edition（OSS）

- **Airbyte**: データの取り込み（GitHub・GitLab・Bitbucket・Jira など、50 以上のコネクタ）
- **Hasura**: GraphQL の API
- **Metabase**: BI のダッシュボード
- **n8n**: 自動化

- 「エンジニアリングのデータを 1 つの画面で」と説明している
- 動かすには Docker Desktop と git が要る（README）
- 出典: [Faros Community Edition の発表](https://www.faros.ai/blog/announcing-faros-community-edition-the-open-source-engops-platform)、[faros-ai（GitHub）](https://github.com/faros-ai)、[Airbyte の事例](https://airbyte.com/success-stories/faros-ai)、[DEV Community の記事](https://dev.to/thomasgerber/how-we-learned-to-stop-worrying-and-love-data-movement-with-airbyte-51ba)

### データウェアハウスで組む部品

- **Fivetran の dbt Jira パッケージ**
  - 内容: Fivetran で取り込んだ Jira のデータを、dbt で分析しやすい形に整える。
    行き先は BigQuery・Snowflake・Redshift・Databricks・PostgreSQL
  - 出典: [Jira dbt Package](https://fivetran.com/docs/transformations/data-models/jira)
- **Atlassian Analytics**
  - 内容: BigQuery などの外部のデータベースにつないでダッシュボードを作れる。
    20 種類以上のテンプレート。
    DevOps の効果のスコアカードのテンプレートは、Jira のデータを含む Atlassian Data Lake の接続でだけ使える
  - 出典: [Atlassian Analytics とは](https://www.atlassian.com/ja/platform/analytics/what-is-atlassian-analytics)、[スコアカードのテンプレート](https://support.atlassian.com/ja/analytics/docs/team-devops-effectiveness-scorecard-dashboard-template/)

### 開発生産性の SaaS

- **Findy Team+（国内）**
  - 内容: GitHub・GitLab・Bitbucket・Backlog・Jira などの開発データを解析し、Four Keys やサイクルタイムを出す。
    Jira と組み合わせて、企画から開発までを通して分析する。
    その後 Azure DevOps・Notion・Redmine なども加わり、9 つのサービスに対応したと報じられている
  - 出典: [CodeZine（2025）](https://codezine.jp/news/detail/27028)、[CodeZine](https://codezine.jp/news/detail/28513)
- **DX（Atlassian が買収）**
  - 内容: 開発者の生産性と体験を測り、比べる。
    DXI という指標を使う。
    Atlassian は、Rovo Dev・Jira・Bitbucket と組み合わせると説明
  - 出典: [Atlassian の発表](https://www.atlassian.com/blog/announcements/atlassian-acquires-dx)、[TechCrunch](https://techcrunch.com/2025/09/18/atlassian-acquires-dx-a-developer-productivity-platform-for-1b)

- DX の買収: 2025-09-18 に発表、約 10 億ドル（現金と譲渡制限付き株式）。
  DX の顧客のほとんどは、すでに Atlassian の顧客だった。
  買収の完了は 2025-11-10 に Atlassian が発表した（[SiliconANGLE](https://siliconangle.com/2025/09/18/atlassian-acquires-developer-productivity-startup-dx-1b/)、[完了のプレスリリース](https://www.nasdaq.com/press-release/atlassian-completes-acquisition-dx-advancing-engineering-intelligence-enterprises)）

---

## 確認できなかったこと

- Jira・GitHub・BigQuery・dbt を組み合わせた、国内のテックブログの事例
- Faros Community Edition と SaaS 版で、Jira・GitLab のコネクタの機能がどう違うか
- 各製品の料金の最新の情報
