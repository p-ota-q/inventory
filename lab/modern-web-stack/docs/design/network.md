# ネットワークの設計

> - **結論**: 外からの入口は CDN の 1 か所にし、公開・アプリ・データの 3 段のサブネットに分ける。
> - **読むとき**: コンテナの Web アプリのネットワークの分け方と、通信の許可を決めるとき。
> - **判断ガイド**: [クラウドと設計](../../../../guides/cloud.md)

> **考察（推測を含む）**。
> 手元の docker compose のネットワークの分け方と、それを AWS と Azure のサブネットにどう写すか。
> 書いた日: 2026-12-19

## まとめ

- 手元でも、クラウドのサブネットと同じ考えでネットワークを 6 つに分けた。
  「誰が誰と話してよいか」を、つなぐネットワークで決める
- 外から入れるのはエッジ（`127.0.0.1:8080`）と IdP（`127.0.0.1:8180`）だけ。
  ほかは `internal: true` で外に出られず、外からも入れない
- BFF と API は、DB やセッションの置き場に直接はつながらない組み合わせにした。
  BFF は DB に、API は Valkey に届かない
- クラウドでは、公開・アプリ・データの 3 段のサブネットを 2 つの AZ に置く。
  コンテナと DB はプライベートなサブネットだけに置く
- 入口は CDN（CloudFront ／ Front Door）の 1 か所。
  オリジン（ALB ／ Container Apps）には CDN からしか届かないようにする
- BFF と API は IdP に出ていく通信が要る。
  AWS は NAT Gateway、Azure は Container Apps の既定の出口を使う

## 手元（docker compose）

```mermaid
flowchart TB
  user["ブラウザー（手元の PC）"]
  subgraph public["public"]
    edge["edge（Caddy）:8080"]
    kc["keycloak :8180"]
  end
  subgraph web["web（内部）"]
    bff["bff :3000"]
  end
  subgraph app["app（内部）"]
    api["api :8080"]
  end
  subgraph data["data（内部）"]
    pg[("postgres")]
    mig["migrate"]
  end
  subgraph session["session（内部）"]
    vk[("valkey")]
  end

  user --> edge
  user --> kc
  edge --> bff
  bff --> api
  bff --> vk
  bff -->|"idp（内部）"| kc
  api -->|"idp（内部）"| kc
  api --> pg
  mig --> pg
```

| ネットワーク | つながるもの | クラウドでの役 |
| --- | --- | --- |
| public | edge・keycloak | 公開のサブネット・CDN |
| web | edge・bff | CDN から BFF への道 |
| app | bff・api | アプリのサブネット |
| idp | bff・api・keycloak | IdP への出口 |
| session | bff・valkey | セッションのサブネット |
| data | api・migrate・postgres | データのサブネット |

- ポートは `127.0.0.1` にだけ開く。
  同じ LAN のほかの機械からは触れない
- コンテナは読み取り専用のファイルシステム・権限（capability）無し・root でない利用者で動かす
- エッジは CSP・`nosniff`・`Referrer-Policy` などのヘッダーを付け、`X-Request-Id` を作って BFF に渡す

## クラウドでの分け方

### サブネット

```mermaid
flowchart TB
  cdn["CDN と WAF<br/>CloudFront ／ Front Door"]
  subgraph vnet["VPC ／ VNet（2 つの AZ にまたがる）"]
    subgraph pub["公開のサブネット"]
      nat["NAT Gateway（AWS）"]
    end
    subgraph appsub["アプリのサブネット（プライベート）"]
      lb["内部の ALB（AWS）"]
      bff["BFF"]
      api["API"]
    end
    subgraph datasub["データのサブネット（プライベート）"]
      db[("PostgreSQL")]
      cache[("Valkey ／ Redis")]
    end
  end
  idp["IdP（Cognito ／ Entra ID）"]

  cdn -->|"VPC オリジン ／ オリジンの制限"| lb
  lb --> bff
  bff --> api
  bff --> cache
  api --> db
  bff --> nat
  api --> nat
  nat --> idp
```

| サブネット | 置くもの | インターネットとの間 |
| --- | --- | --- |
| 公開 | NAT Gateway | 出入りできる |
| アプリ | 内部の ALB・BFF・API | 出るのは NAT 経由だけ。入れない |
| データ | DB・キャッシュ | どちらも無い |

- AZ を 2 つ使い、各サブネットを AZ ごとに作る
- SPA の静的なファイルは、VPC の外の S3 ／ Storage に置き、CDN から読む

### 通信の許可（セキュリティグループ ／ NSG）

| 送り元 | 宛先 | ポート |
| --- | --- | --- |
| CDN（VPC オリジン） | 内部の ALB | 443 |
| 内部の ALB | BFF | 3000 |
| BFF | API | 8080 |
| BFF | Valkey ／ Redis | 6379 などの TLS のポート |
| API・マイグレーション | PostgreSQL | 5432 |
| BFF・API | IdP（NAT 経由） | 443 |

- 許可は IP の範囲ではなく、セキュリティグループどうしで書く（AWS）
- API は ALB を通さず、BFF からだけ呼べる。
  AWS は ECS Service Connect、Azure は Container Apps の環境の中の名前で呼ぶ

## AWS と Azure の違い

| 点 | AWS | Azure |
| --- | --- | --- |
| CDN からオリジンへ | CloudFront の VPC オリジン（内部の ALB） | Standard は公開の入口と Front Door の ID の確認 |
| 内部の呼び出し | ECS Service Connect | Container Apps の内部の入口 |
| 外への出口 | NAT Gateway | 環境の既定の出口 |
| DB への道 | 同じ VPC のサブネット | VNet 統合（専用のサブネット） |
| キャッシュへの道 | 同じ VPC のサブネット | プライベートエンドポイント |

- Azure で CDN からオリジンまでを閉じた道にするには、Front Door の Premium（Private Link）が要る。
  Standard では、自分の Front Door から来たかを `X-Azure-FDID` のヘッダーで確かめる処理を BFF に足す（今は無い）
- 詳しい構成と料金は [AWS](aws.md) と [Azure](azure.md)

## TLS

- 手元は HTTP。
  `http://localhost` はブラウザーが安全な文脈として扱うので、`Secure` のクッキーも使える
- クラウドでは、ブラウザーから CDN までを TLS にし、CDN からオリジンも TLS にする
- VPC ／ VNet の中（ALB から BFF、BFF から API）は、今は HTTP とトークンで守る形にした。
  中も暗号化するなら、ECS Service Connect の TLS や、Container Apps の環境の中の通信の暗号化を使う

## 関連

- [全体の構成](architecture.md)
- [認証・認可・トークンの持ち方](auth.md)
