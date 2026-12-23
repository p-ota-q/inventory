# Azure の単価（東日本リージョン）

> - **結論**: PostgreSQL の高可用性は汎用以上、Front Door のマネージド WAF と Private Link は Premium が要る（2026-12-23）。
> - **読むとき**: コンテナの Web アプリの Azure の月額を、単価から見積もるとき。
> - **判断ガイド**: [クラウドと設計](../../../../guides/cloud.md)

> **事実のまとめ**。
> この構成を Azure に移すときに使うサービスの、東日本（japaneast）の従量課金の単価。
> 調べた日: 2026-12-19（主な単価は 2026-12-23 に料金ページで確かめ直した）

## まとめ

- 単価は Microsoft の公式の [Retail Prices API](https://learn.microsoft.com/en-us/rest/api/cost-management/retail-prices/azure-retail-prices) から取った。
  値は米ドルで、税を含まない
- Container Apps の従量（Consumption）は秒単位で、毎月の無料枠がサブスクリプションごとにある
- Container Apps には、2026-11-01 から「Environment」の時間の課金（$0.1 / 時）が API に載っている。
  どの環境にかかるかは、公式の資料の書き方が揃っていない
- PostgreSQL Flexible Server の高可用性（HA）は、Burstable では使えない。
  汎用（General Purpose）以上が要る
- Front Door は Standard が月 $35、Premium が月 $330 の基本料金。
  マネージドの WAF ルールとオリジンへの Private Link は Premium だけ
- Entra External ID は、1 か月 5 万 MAU まで無料。
  超えた分は $0.03 / MAU

## 調べ方

- Retail Prices API に `serviceName` と `armRegionName eq 'japaneast'` で問い合わせ、`type` が `Consumption` のものを見た
- NAT Gateway・Private Link・Front Door・Entra External ID は、地域ではなく
  `Global` や `Zone 2` で載っている
- 予約（Reserved）や節約プランの割引は入れていない

## コンテナ（Container Apps）

| 項目 | 単価 |
| --- | --- |
| vCPU（動いている） | $0.000024 / vCPU・秒 |
| vCPU（待機中） | $0.000003 / vCPU・秒 |
| メモリ（動いている・待機中とも） | $0.000003 / GiB・秒 |
| リクエスト | $0.40 / 100 万回 |
| Environment の時間の課金 | $0.1 / 時 |
| Dedicated の vCPU | $0.057077 / vCPU・時 |

[課金の資料](https://learn.microsoft.com/en-us/azure/container-apps/billing)（2026-03-25 更新）に書かれていること:

- 無料枠は、サブスクリプションごとに毎月 18 万 vCPU 秒・36 万 GiB 秒・200 万リクエスト
- 最小のレプリカ数が 1 以上で、CPU が 0.01 コア未満などの条件を満たすと、待機中（idle）の安い単価になる
- 0 まで縮めたときは、何も課金されない
- 課金されるのは、環境の外から来たリクエストだけ。
  ヘルスプローブは数えない
- 「プライベートエンドポイントや計画メンテナンスには、プランに関係なく管理の料金がかかる」と書く一方で、
  「Dedicated のプロファイルが無ければ管理の料金はかからない」とも書いている

Environment の時間の課金について:

- Retail Prices API には `Environment Management Hour`・`Environment Private Endpoint`・
  `Environment Planned Maintenance Hour` が、どれも $0.1 / 時・2026-11-01 から載っている
- [Microsoft Q&A の回答](https://learn.microsoft.com/en-us/answers/questions/6066720/is-a-planned-maintenance-window-honored-and-billed)
  （2026-11）では、計画メンテナンスの時間帯を設定したことで $0.10 / 時がかかった、と説明している

## 入口とネットワーク

| 項目 | 単価 |
| --- | --- |
| Front Door Standard の基本料金 | $35 / 月 |
| Front Door Premium の基本料金 | $330 / 月 |
| Front Door の転送（Zone 2・最初の 10 TB） | $0.115 / GB |
| Front Door のリクエスト（Zone 2） | $0.0108 / 1 万回 |
| NAT Gateway | $0.045 / 時 |
| NAT Gateway の処理量 | $0.045 / GB |
| プライベートエンドポイント | $0.01 / 時 |
| プライベートエンドポイントの処理量 | $0.01 / GB |
| パブリック IPv4（Standard） | $0.005 / 時 |

- Zone 2 は、日本を含むアジア太平洋の区分。
  [帯域の料金のページ](https://azure.microsoft.com/en-us/pricing/details/bandwidth/)などで、東日本・西日本が Zone 2 に入っている
- [Front Door の階層の比べ方](https://learn.microsoft.com/en-us/azure/frontdoor/front-door-cdn-comparison)によると、
  Standard の WAF はカスタムルールだけ
- [Front Door の料金の資料](https://learn.microsoft.com/en-us/azure/frontdoor/understanding-pricing)によると、
  Premium ではマネージドの WAF ルールと Private Link に追加の料金が無い

## データベース（PostgreSQL）

| 項目 | 単価 |
| --- | --- |
| Burstable B1ms | $0.026 / 時 |
| Burstable B2s | $0.104 / 時 |
| 汎用 D2ds v5（2 vCore） | $0.244 / 時 |
| ストレージ | $0.138 / GB・月 |
| バックアップの保存（LRS） | $0.095 / GB・月 |

- [HA の資料](https://learn.microsoft.com/en-us/azure/postgresql/high-availability/how-to-configure-high-availability)によると、
  Burstable は HA に対応していない。
  汎用（General Purpose）とメモリ最適化だけが対応している
- HA を有効にすると、待機用のサーバーの分もかかる（[HA の考え方](https://learn.microsoft.com/en-us/azure/postgresql/high-availability/concepts-high-availability)）

## セッションの置き場（Azure Managed Redis）

| 項目 | 1 ノード | 2 ノード（高可用性） |
| --- | --- | --- |
| Balanced B0 | $0.02 / 時 | $0.04 / 時 |
| Balanced B1 | $0.041 / 時 | $0.082 / 時 |
| Balanced B3 | $0.083 / 時 | $0.166 / 時 |

- [料金のページ](https://azure.microsoft.com/en-us/pricing/details/managed-redis/)は、本番では 2 ノードの高可用性を強く勧めている
- Retail Prices API の「B0 Cache Instance」（$0.02 / 時）は、料金のページの 1 ノードの値と同じ（2026-12-23 に確認）

## 認証（Entra External ID）

| 項目 | 単価 |
| --- | --- |
| Basic（5 万 MAU まで） | $0 |
| Basic（5 万 MAU から） | $0.03 / MAU |

- 料金のページの区分は Basic だけ（2026-12-23 に確認）
- Retail Prices API には「Core」の $0.01625 / MAU も載っている。
  一般提供のときの告知では、これは **2025 年 5 月までの割引の値段**（[Microsoft の開発者ブログ](https://devblogs.microsoft.com/identity/external-id-ga/)。検索の抜粋で確認）

## そのほか

| 項目 | 単価 |
| --- | --- |
| Key Vault の操作 | $0.03 / 1 万回 |
| Container Registry Basic | $0.1666 / 日 |
| Log Analytics の取り込み（5 GB まで） | $0 |
| Log Analytics の取り込み（5 GB から） | $3.34 / GB |
| Blob（Hot・LRS・最初の 50 TB） | $0.02 / GB・月 |

## 出典

- 単価の元: [Azure Retail Prices API](https://learn.microsoft.com/en-us/rest/api/cost-management/retail-prices/azure-retail-prices)
- 料金のページ:
  [Container Apps](https://azure.microsoft.com/en-us/pricing/details/container-apps/)・
  [Front Door](https://azure.microsoft.com/en-us/pricing/details/frontdoor/)・
  [PostgreSQL Flexible Server](https://azure.microsoft.com/en-us/pricing/details/postgresql/flexible-server/)・
  [Managed Redis](https://azure.microsoft.com/en-us/pricing/details/managed-redis/)・
  [Entra External ID](https://azure.microsoft.com/en-us/pricing/details/microsoft-entra-external-id/)
- 料金のページ（続き）:
  [NAT Gateway](https://azure.microsoft.com/en-us/pricing/details/azure-nat-gateway/)・
  [Private Link](https://azure.microsoft.com/en-us/pricing/details/private-link/)・
  [Key Vault](https://azure.microsoft.com/en-us/pricing/details/key-vault/)・
  [Container Registry](https://azure.microsoft.com/en-us/pricing/details/container-registry/)・
  [Azure Monitor](https://azure.microsoft.com/en-us/pricing/details/monitor/)・
  [Blob Storage](https://azure.microsoft.com/en-us/pricing/details/storage/blobs/)
