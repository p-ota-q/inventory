# データの設計（DB の選び方）

> - **結論**: データが互いに参照し合う業務アプリなので PostgreSQL を選び、決まりは DB の制約にも書く。
> - **読むとき**: 表の DB とドキュメント DB の選び方や、DB の利用者の分け方を決めるとき。
> - **判断ガイド**: [クラウドと設計](../../../../guides/cloud.md)

> **考察（推測を含む）**。
> Taskboard のデータを、表（PostgreSQL）とドキュメント DB のどちらに置くかと、表の設計・権限・変更の流し方。
> 書いた日: 2026-12-19

## まとめ

- 業務のデータは **PostgreSQL（表）** に置いた。
  データが互いに参照し合い、複数の行にまたがる決まりを守る必要があるため
- ドキュメント DB が向くのは、1 つのまとまりを丸ごと読み書きし、まとまりをまたぐ決まりが少ないとき
- 形の決まっていないデータが出てきても、PostgreSQL の `jsonb` の列で受けられる
- 決まりは、できるだけ DB の制約（外部キー・CHECK・一意）にも書く。
  アプリに漏れがあっても DB が止める
- DB の利用者は 2 つに分けた。
  表を作り変えるマイグレーション用と、行の読み書きだけのアプリ用
- セッションは DB ではなく Valkey に置く。
  寿命（TTL）があり、消えても困らず、読み書きが多いため

## 表かドキュメントか

### このアプリのデータの性質

- 利用者・プロジェクト・メンバー・タスクが、互いに ID で参照し合う
- 「担当者はそのプロジェクトのメンバーでなければならない」のように、まとまりをまたぐ決まりがある
- 「最後のオーナーは外せない」は、複数の行を読んでから書く。
  同時に 2 人が外すと壊れるので、トランザクションとロックが要る
- 画面ごとに切り口が変わる（利用者ごとのプロジェクト、状態ごとのタスク、メールからの利用者）

### 比べ方

| 観点 | 表（PostgreSQL） | ドキュメント DB |
| --- | --- | --- |
| まとまりをまたぐ参照 | 外部キーと JOIN | アプリで突き合わせる |
| 複数のまとまりの更新 | ふつうのトランザクション | 対応はあるが制約が多い |
| 決まりの置き場 | DB の制約とアプリ | ほぼアプリだけ |
| 後から増える切り口 | インデックスを足せば SQL で書ける | 読み方に合わせて持ち方を変える |
| 形の自由さ | `jsonb` の列で一部だけ自由にできる | 自由 |
| 横への広げやすさ | 読み取りの複製まで。書き込みは 1 台 | 分割（シャーディング）が前提 |

- このアプリは上の 4 つが効き、下の 2 つは効かない（1 つの組織の業務アプリで、量が限られる）
- ドキュメント DB にするなら、「プロジェクトにメンバーとタスクを埋め込む」形になる。
  すると「私が入っているプロジェクトの一覧」に別の持ち方が要り、2 か所を揃えて更新し続けることになる

### ドキュメント DB を選ぶとき

- 1 つのまとまり（注文・記事・設定など）を、ほぼ丸ごと読み書きする
- 項目がまとまりごとに大きく違う（取り込んだ外部のデータなど）
- 読み方が少数で決まっていて、量や地域の広がりで 1 台の DB に収まらない
- その場合でも、決まりの多い部分（お金・権限）は表に残すことが多い

## 表の設計

```mermaid
erDiagram
  users ||--o{ project_members : "メンバーになる"
  projects ||--o{ project_members : "メンバーを持つ"
  projects ||--o{ tasks : "タスクを持つ"
  users |o--o{ tasks : "担当する"
  users {
    uuid id PK
    text subject UK "IdP の sub"
    text display_name
    text email
  }
  projects {
    uuid id PK
    text name "1〜100 字"
    uuid created_by FK
  }
  project_members {
    uuid project_id PK, FK
    uuid user_id PK, FK
    text role "owner・editor・viewer"
  }
  tasks {
    uuid id PK
    uuid project_id FK
    text title "1〜200 字"
    text status "todo・doing・done"
    uuid assignee_id FK
    date due_date
    int version "楽観的ロック"
  }
```

| 決めごと | 理由 |
| --- | --- |
| 主キーは UUIDv7（PostgreSQL 18 の `uuidv7()`） | 時刻の順に並び、インデックスが散らからない |
| 利用者の写しを `subject` で持つ | 本人の情報は IdP が正。業務のデータと結ぶ点だけ持つ |
| 長さと値の範囲を CHECK に書く | アプリの検証を抜けても DB が止める |
| プロジェクトを消すとメンバーとタスクも消える | 外部キーの `ON DELETE CASCADE` |
| タスクの `version` | 同時の更新で、後の人の上書きを 409 で止める |
| 利用者ごと・状態ごとのインデックス | 一覧の画面の読み方に合わせた |

- パスワードやトークンは DB に置かない。
  パスワードは IdP、トークンは BFF のセッション
- 利用者の削除は、IdP の側の話として今は扱っていない。
  入れるなら、論理削除と担当の付け替えを決める

## DB の利用者と権限

```mermaid
flowchart TB
  migrator["taskboard_migrator<br/>DB とテーブルの持ち主"]
  app["taskboard_app<br/>SELECT・INSERT・UPDATE・DELETE だけ"]
  job["マイグレーションのジョブ<br/>api migrate"]
  api["API<br/>api serve"]
  db[("taskboard の DB")]

  job --> migrator
  api --> app
  migrator --> db
  app --> db
```

- アプリが乗っ取られても、表を消したり変えたりできない
- 権限は `ALTER DEFAULT PRIVILEGES` で付ける。
  マイグレーションで表を足すたびに、付け忘れが起きない
- クラウドでは、パスワードの代わりに IAM 認証（AWS）や Entra ID 認証（Azure）にできる

## 変更の流し方（マイグレーション）

- 変更は goose の SQL のファイルで書き、API のバイナリに埋め込む。
  同じイメージを `api migrate` で動かすと流れる
- デプロイでは、マイグレーションを API より先に流す
- 1 回のリリースでは「足す」だけにする（列や表を足す、NULL を許して足す）
- 消す・名前を変えるは、使う側のコードが消えたあとの次のリリースで行う（expand と contract）
- こうすると、古い API と新しい API が同時に動く間も壊れない

## セッションを Valkey に置く理由

| 観点 | Valkey | PostgreSQL |
| --- | --- | --- |
| 寿命 | キーに TTL を付けるだけ | 消すための定期の処理が要る |
| 量と速さ | すべてのリクエストで読む。メモリで速い | 業務の DB の負荷が増える |
| 消えたとき | 全員がログインし直すだけ | 業務のデータと同じ守りが要る |

- Valkey は Redis から分かれたオープンソースの実装で、Redis の手順でそのまま使える
- 手元では永続化を切っている。
  クラウドでも、セッションだけならバックアップは要らない

## クラウドでの置き場

| 役割 | AWS | Azure |
| --- | --- | --- |
| 業務のデータ | RDS for PostgreSQL（Multi-AZ） | PostgreSQL Flexible Server |
| セッション | ElastiCache for Valkey（Serverless） | Azure Managed Redis |
| 秘密の値 | Secrets Manager | Key Vault |

- 量が増えて読み取りが多くなったら、読み取りの複製を足す。
  書き込みが 1 台で足りなくなるまでは、DB を分けない
- 詳しい構成と料金は [AWS](aws.md) と [Azure](azure.md)

## 関連

- [全体の構成](architecture.md)
- [認証・認可・トークンの持ち方](auth.md)
