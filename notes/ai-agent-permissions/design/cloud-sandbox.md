# AI 専用のクラウド環境

> - **結論**: AI 専用のサブスクリプションかアカウントを 1 つ作り、中は書き込み可、外は権限なしにする。
> - **読むとき**: AI に、クラウドのリソースの作成と動作確認まで任せるとき。
> - **判断ガイド**: [セキュリティ対策](../../../guides/security.md)

> **考察（推測を含む）**。
> 仕組みの根拠は [クラウドで範囲を区切る仕組み](../facts/cloud-boundaries.md) にある。
> 書いた日: 2026-12-23

[おすすめの構成](recommended-setup.md#3-段階を選ぶ)の L2 と L3 で使う環境の作り方。
Azure を中心に、AWS と Google Cloud での置き換えも書く。

## まとめ

- **箱を分ける**: タグや名前の決まりではなく、サブスクリプション・アカウントで分ける
- **箱の壁は、中の ID では動かせないようにする**: 決まりは上の階層に置く
- **お金は、上限だけに頼らない**: 通知は遅れるので、作れる種類と期限でも抑える
- **作ったものは消える前提**: 期限のタグがないものは、自動で消す
- **秘密と本番のデータは入れない**: 中のものは、漏れてもよいものだけにする

## 1. 区切る層

| 層 | Azure | AWS |
|---|---|---|
| 箱 | 専用のサブスクリプション | 専用のアカウント |
| 上からの決まり | 管理グループと Azure Policy | OU と SCP |
| 中の権限 | Contributor | 権限の境界を付けたロール |
| 予算 | 予算の通知 | 予算と自動の操作 |
| 記録 | Activity log を外へ送る | CloudTrail |

Google Cloud では、専用のプロジェクト・組織のポリシー・拒否のポリシー・予算が、同じ役割になる。

**箱の大きさの選び方**:

| 大きさ | 向く場面 | 弱いところ |
|---|---|---|
| サブスクリプション | チーム・会社 | 作る権限が要る |
| リソースグループ | 個人・小さな試し | 共有の設定や上限に影響が残る |

どちらでも、**人や作業ごとに箱を分ける**と、消すときに迷わない。

## 2. 外に影響が出る道をふさぐ

箱を分けても、次の道が残る。

| 残る道 | ふさぎ方 |
|---|---|
| 上の階層から受け継いだ権限 | AI の ID に、箱の外のロールを付けない |
| ネットワークの接続 | ピアリングと VPN の作成を禁じる |
| 共有のレジストリや DNS | 読み取りだけか、専用のものを作る |
| ほかのアカウントのロール | 引き受けられる相手を箱の中に限る |
| ディレクトリ（Entra ID） | アプリの登録や管理者のロールを渡さない |
| メール・SMS・決済・外部の API | テスト用の鍵か、偽の受け口を使う |
| 本番のデータの写し | 入れない。作ったデータを使う |

- メールや決済は、クラウドの権限では止まらない。
  動作確認を任せる前に、必ず差し替える
- 箱の外の権限は、ID を作ったあとに一覧で確かめる

```bash
az role assignment list \
  --assignee "$AI_PRINCIPAL_ID" --all --include-inherited -o table
```

`--all` が見るのは、今のサブスクリプションの中だけ。
ほかのサブスクリプションと管理グループも、それぞれ確かめる。

## 3. Azure の設定例

AI 専用のサブスクリプションに、人が 1 回だけ適用する。
`sandbox.bicep`:

```bicep
targetScope = 'subscription'

@description('AI 専用の ID のオブジェクト ID')
param aiPrincipalId string
param alertEmail string
param monthlyBudget int
@description('予算の開始日。月の初日（例: 2027-01-01）')
param budgetStart string
param locations array = ['japaneast']
param vmSkus array = ['Standard_B2s', 'Standard_B2ms']

// Contributor。このサブスクリプションの中だけで書き込める
var contributor = 'b24988ac-6180-42a0-ab88-20f7382dd24c'

resource aiRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(subscription().id, aiPrincipalId, contributor)
  properties: {
    principalId: aiPrincipalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId(
      'Microsoft.Authorization/roleDefinitions', contributor)
  }
}

// 組み込みのポリシー（どれも deny）
var policies = [
  {
    name: 'ai-locations'
    id: 'e56962a6-4747-49cd-b67b-bf8b01975c4c'
    parameters: { listOfAllowedLocations: { value: locations } }
  }
  {
    name: 'ai-vm-skus'
    id: 'cccc23c7-8427-4f53-ad12-b6a63eb452b3'
    parameters: { listOfAllowedSKUs: { value: vmSkus } }
  }
  {
    name: 'ai-expires-tag'
    id: '96670d01-0a4d-4649-9c89-2d3abc0a5025'
    parameters: { tagName: { value: 'expiresOn' } }
  }
  {
    // 本番や社内のネットワークとつながる口を作らせない
    name: 'ai-no-network-link'
    id: '6c112d4e-5bc7-47ae-a041-ea2d9dccd749'
    parameters: {
      listOfResourceTypesNotAllowed: {
        value: [
          'Microsoft.Network/virtualNetworks/virtualNetworkPeerings'
          'Microsoft.Network/virtualNetworkGateways'
          'Microsoft.Network/expressRouteCircuits'
          'Microsoft.Network/virtualWans'
        ]
      }
    }
  }
]

resource guardrails 'Microsoft.Authorization/policyAssignments@2024-04-01' = [
  for p in policies: {
    name: p.name
    properties: {
      displayName: p.name
      policyDefinitionId: tenantResourceId(
        'Microsoft.Authorization/policyDefinitions', p.id)
      parameters: p.parameters
    }
  }
]

resource budget 'Microsoft.Consumption/budgets@2023-11-01' = {
  name: 'ai-sandbox'
  properties: {
    category: 'Cost'
    amount: monthlyBudget
    timeGrain: 'Monthly'
    timePeriod: { startDate: budgetStart }
    notifications: {
      half: {
        enabled: true
        operator: 'GreaterThan'
        threshold: 50
        contactEmails: [alertEmail]
      }
      forecast: {
        enabled: true
        operator: 'GreaterThan'
        threshold: 100
        thresholdType: 'Forecasted'
        contactEmails: [alertEmail]
      }
    }
  }
}
```

```bash
az deployment sub create \
  --subscription "$SANDBOX_SUBSCRIPTION_ID" \
  --location japaneast --template-file sandbox.bicep \
  --parameters aiPrincipalId="$AI_PRINCIPAL_ID" \
    alertEmail="$ALERT_EMAIL" monthlyBudget=50 budgetStart=2027-01-01
```

- Contributor は、ロール・ポリシー・ロックを変えられない。
  だから、AI はこの決まりを自分で外せない
- ただし、**予算と、Activity log の送り先（診断設定）は、Contributor でも変えたり消したりできる**。
  月に 1 回の見直しで、残っているかを確かめる
- 会社では、ポリシーを管理グループに置き、サブスクリプションが増えても同じ決まりにする
- 許す地域と VM の大きさは例。
  高い種類のサービス（GPU・専用のクラスターなど）は、禁じる種類に足す
- Bicep の構文は、0.50.24 でビルドして確かめた。
  実際の Azure には適用していない。
  先に `what-if` で中身を見る

### アプリにロールを付ける必要があるとき

AI が作ったアプリに、Storage などのロールを付けたい場面がある。
Contributor ではできないので、次のどちらかにする。

- 人が、先にマネージド ID とロールを用意しておく
- 付けられるロールを限った、条件付きの Role Based Access Control Administrator を渡す。
  Owner や User Access Administrator は渡さない

## 4. ログインの渡し方

| AI を動かす場所 | 渡し方 |
|---|---|
| 箱の中の開発用の VM | マネージド ID（鍵なし） |
| GitHub Actions | OIDC の連携（鍵なし） |
| 手元のコンテナ | 専用のサービスプリンシパルの証明書 |

- おすすめは、箱の中の VM か Actions。
  長く残る鍵を配らずに済む
- VM に付けた ID は、その VM に入れる人なら誰でも使える。
  VM も AI 専用にする
- 手元で使うなら、証明書の期限を短くし、使い終わったら消す

作り方は [CLI に渡す権限と記録](../facts/cli-credentials.md#2-azure-の-id-の渡し方) にある。

## 5. 自動で消す

リソースグループに `expiresOn`（例: `2027-01-15`）を付けさせ、期限が切れたら消す。
タグがないグループの作成は、上のポリシーが断る。

`cleanup.sh`:

```bash
#!/usr/bin/env bash
# 期限切れのリソースグループを消す。--delete を付けるまでは、名前を出すだけ
set -euo pipefail
: "${SANDBOX_SUBSCRIPTION_ID:?AI 専用のサブスクリプションの ID を入れる}"

today=$(date -u +%F)
limit=$(date -u -d '+14 days' +%F) # これより先の期限は認めない

# AKS などが作る、管理されているグループは親と一緒に消えるので除く
groups=$(az group list --subscription "$SANDBOX_SUBSCRIPTION_ID" \
  --query '[?managedBy==`null`].[name, tags.expiresOn]' -o tsv)

while IFS=$'\t' read -r name expires; do
  [[ -z "$name" ]] && continue
  if [[ "$expires" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ &&
    ! "$expires" < "$today" && ! "$expires" > "$limit" ]]; then
    continue
  fi
  echo "消す対象: $name（expiresOn=$expires）"
  if [[ "${1:-}" == '--delete' ]]; then
    az group delete --subscription "$SANDBOX_SUBSCRIPTION_ID" \
      --name "$name" --yes --no-wait </dev/null
  fi
done <<<"$groups"
```

- **AI とは別の ID** で、1 日 1 回動かす。
  AI が使うリポジトリの外に置く
- 指定したサブスクリプションの中を全部対象にする。
  AI 専用の箱でだけ使い、`SANDBOX_SUBSCRIPTION_ID` を確かめてから `--delete` を付ける
- AI はタグを延ばせる。
  14 日より先は認めないが、毎日延ばせば残るので、月に 1 回は人が見る
- GNU の `date` を使う。
  macOS では書き方が違う
- `az` の代わりの仮のコマンドで試し、期限切れ・タグなし・遠すぎる期限だけが対象になった。
  一覧の取得に失敗したときは、何も消さずに止まった。
  実際の Azure では試していない

Key Vault のように、消したあとも一定の期間残るサービスがある。
名前がぶつかるので、名前に日付や乱数を入れる。

## 6. お金を抑える

| 手段 | 効き方 |
|---|---|
| 予算の通知 | 知らせるだけ。Azure は集計に時間がかかる |
| 作れる種類と大きさの制限 | 作る前に断る |
| 自動の削除 | 消し忘れを止める |
| 使用制限のある契約 | 超えると止まる。対象の契約だけ |

- Azure の従量課金には、使用制限が付けられない。
  予算の通知だけでは、止まる前に使いすぎることがある
- 1 日で最悪いくらになるかを、許した種類の値段から先に見積もる

## 7. AWS での例

専用のアカウントを Sandbox の OU に置き、次の SCP を付ける。

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "KeepAuditAndOrg",
      "Effect": "Deny",
      "Action": [
        "cloudtrail:StopLogging",
        "cloudtrail:DeleteTrail",
        "organizations:LeaveOrganization"
      ],
      "Resource": "*"
    },
    {
      "Sid": "NoOtherAccounts",
      "Effect": "Deny",
      "Action": "sts:AssumeRole",
      "Resource": "*",
      "Condition": {
        "StringNotEquals": {
          "aws:ResourceAccount": "${aws:PrincipalAccount}"
        }
      }
    }
  ]
}
```

- SCP は許可を増やさない。
  中で使うロールは別に作る
- SCP は管理アカウントには効かない。
  管理アカウントで AI を動かさない
- AI に IAM のロールを作らせるなら、権限の境界を必ず付けさせる。
  付けないと、自分より強いロールを作れる
- 実際の AWS には適用していない。
  公式も、組織の全体に付ける前に、小さな範囲で試すよう書いている

## 8. 記録と、止めるとき

- 記録は箱の外へ送る。
  中に置くと、AI が消せる
- 送り先の設定は、箱の中の Contributor で消せる。
  Activity log そのものは Azure に 90 日残り、AI には消せないので、送り先に届かなくなったら気づける通知を箱の外に置く
- 止めるときは、ID を無効にする → ロールの割り当てを外す → 残ったリソースを消す、の順
- 発行済みのトークンは、しばらく使えることがある。
  急ぐときは、ネットワークか実行している VM も止める

出典: [クラウドで範囲を区切る仕組み](../facts/cloud-boundaries.md)の各節
