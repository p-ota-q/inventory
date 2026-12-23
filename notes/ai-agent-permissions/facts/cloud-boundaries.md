# クラウドで範囲を区切る仕組み

> - **結論**: 専用のサブスクリプションやアカウントで分け、上の階層から決まりをかけると、中で書き込みを許しても外へ広がりにくい。
> - **読むとき**: AI に書き込みを許す環境の、壁の作り方と限界を確かめるとき。
> - **判断ガイド**: [セキュリティ対策](../../../guides/security.md)

> **事実**。
> Microsoft・AWS・Google Cloud・GitHub の公式ドキュメントで確かめた。
> 調べた日: 2026-12-23

## まとめ

- **専用の環境は、公式の設計の形**: Microsoft も AWS も、試すための環境を本番と分けるよう書いている
- **Contributor は、決まりを外せない**: ロールとポリシーの変更が除かれている
- **予算は、ほとんどが通知だけ**: 自動で止まる仕組みは、クラウドと契約で違う
- **権限の変更は、すぐには効かないことがある**: 発行済みのトークンが残る

## 1. Azure: 箱と決まり

Microsoft の設計の手引き（Cloud Adoption Framework）は、サンドボックスを次の形で勧めている。

- サンドボックスごとに、専用のサブスクリプションを持つ
- サンドボックス用の管理グループに置き、ポリシーを受け継がせる
- 外のネットワークとピアリングしない。
  VPN や ExpressRoute の作成も禁じる
- 予算・期限・監査ログを付け、機密のデータを入れない

この手引きは人の利用者を想定していて、利用者に Owner を渡す形で書かれている。
AI に渡す場合は、決まりを外せない Contributor にとどめるほうがよい（考察）。

| ロール | できること | 決まりの変更 |
|---|---|---|
| Owner | すべて | できる |
| Contributor | リソースの作成・変更・削除 | できない |
| 条件付きの RBAC Administrator | 決めたロールの割り当て | 決めた範囲だけ |

- Contributor は、`Microsoft.Authorization` の書き込みと削除が除かれている。
  ロール・ポリシー・ロックがここに入る
- 除かれているだけで、拒否ではない。
  別のロールが許していれば、できてしまう
- 利用者が自分で「拒否の割り当て」を作る機能は、限られた人向けのプレビュー。
  今は、デプロイスタックの拒否の設定などを通して作られる

出典: [サンドボックス環境](https://learn.microsoft.com/en-us/azure/cloud-adoption-framework/ready/considerations/sandbox-environments)・[特権の組み込みロール](https://learn.microsoft.com/en-us/azure/role-based-access-control/built-in-roles/privileged)・[条件付きの委任](https://learn.microsoft.com/en-us/azure/role-based-access-control/delegate-role-assignments-overview)・[拒否の割り当て](https://learn.microsoft.com/en-us/azure/role-based-access-control/deny-assignments)・[デプロイスタック](https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/deployment-stacks)

### Azure Policy で断れること

| 組み込みのポリシー | 断るもの |
|---|---|
| Allowed locations | 決めた地域の外での作成 |
| Not allowed resource types | 決めた種類のリソース |
| Allowed virtual machine size SKUs | 決めた大きさ以外の VM |
| Require a tag on resource groups | タグのないリソースグループ |
| Network interfaces should not have public IPs | 公開の IP |

- `deny` は、作成と変更の要求を 403 で断る。
  すでにあるものは、違反と表示されるだけで消えない
- 決まりは、管理グループから下へ受け継がれる

出典: [deny の効果](https://learn.microsoft.com/en-us/azure/governance/policy/concepts/effect-deny)・[組み込みのポリシー](https://learn.microsoft.com/en-us/azure/governance/policy/samples/built-in-policies)・[管理グループ](https://learn.microsoft.com/en-us/azure/governance/management-groups/overview)

## 2. AWS: 箱と決まり

| 仕組み | 役割 | 効かないところ |
|---|---|---|
| 専用のアカウント（Sandbox の OU） | 本番と分ける | — |
| SCP | アカウントで使える権限の上限 | 管理アカウント |
| 権限の境界 | ロールごとの上限 | 付けていないロール |
| セッションポリシー | その回だけの上限 | 元より広げられない |

- SCP も権限の境界も、許可は与えない。
  上限を決めるだけ
- SCP は、サービスにリンクされたロールにも効かない
- Innovation Sandbox on AWS は、既存のアカウントを期限や費用の上限付きで貸し出し、終わったら掃除して使い回す公式のソリューション。
  動かすだけでも費用がかかる

出典: [SCP](https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html)・[権限の境界](https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_boundaries.html)・[おすすめの OU](https://docs.aws.amazon.com/whitepapers/latest/organizing-your-aws-environment/recommended-ous-and-accounts.html)・[Innovation Sandbox on AWS](https://docs.aws.amazon.com/solutions/latest/innovation-sandbox-on-aws/solution-overview.html)・[条件キー](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-keys.html)

## 3. Google Cloud: 箱と決まり

- **プロジェクト**を分けて、箱にする（考察）
- **組織のポリシー**: 組織・フォルダー・プロジェクトに、使い方の制約をかける
- **拒否のポリシー**: 付いているロールに関係なく、決めた権限を使わせない

出典: [組織のポリシー](https://docs.cloud.google.com/organization-policy/overview)・[拒否のポリシー](https://docs.cloud.google.com/iam/docs/deny-overview)

## 4. 予算の上限

| 仕組み | 超えたとき |
|---|---|
| Azure の予算 | 通知だけ。リソースは止まらない |
| Azure の使用制限 | 止まる。クレジット付きの契約だけ |
| AWS の予算の操作 | IAM・SCP の適用、EC2・RDS の操作 |
| Google Cloud の普通の予算 | 通知だけ |
| Google Cloud の上限付きの予算 | 対象のサービスの新しい利用を止める |

- Azure の費用のデータは、使ってから 8〜24 時間ほどで届き、予算は 24 時間ごとに判定される
- Azure の予算を、操作グループにつないで自動の処理を動かすことはできる。
  それでも、判定の遅れは残る
- Google Cloud の上限付きの予算でも、動き続ける VM やストレージの料金は止まらない
- Google Cloud には、請求を切り離して全部止める手順もある。
  リソースが戻せない形で消えるおそれがあると、警告されている

出典: [Azure の予算](https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/tutorial-acm-create-budgets)・[予算からの自動の処理](https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/cost-management-budget-scenario)・[Azure の使用制限](https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/spending-limit)・[AWS の予算の操作](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-controls.html)・[Google Cloud の予算](https://docs.cloud.google.com/billing/docs/how-to/budgets)・[上限付きの予算](https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps)・[請求の停止](https://docs.cloud.google.com/billing/docs/how-to/disable-billing-with-notifications)

## 5. 資格情報の寿命

| 資格情報 | 寿命 |
|---|---|
| Entra のアクセストークン | 既定で 60〜90 分 |
| 同じく、CAE に対応する組み合わせ | 最長で 28 時間ほど |
| AWS の `AssumeRole` | 15 分から。上限はロールの設定 |
| AWS で、ロールから次のロール | 最長 1 時間 |

- マネージド ID のトークンは、Azure の側で 24 時間ほどキャッシュされる。
  グループやアプリのロールの変更は、効くまで数時間かかることがある
- CAE のトークンは長いが、アカウントの停止などの出来事ではすぐに無効になる

出典: [トークンの寿命](https://learn.microsoft.com/en-us/entra/identity-platform/configurable-token-lifetimes)・[マネージド ID の勧め](https://learn.microsoft.com/en-us/entra/identity/managed-identities-azure-resources/managed-identity-best-practice-recommendations)・[AWS のロールの引き受け](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_manage-assume.html)

## 6. 自動で消す仕組み

- Azure の手引きは、サブスクリプションに期限のタグを付け、自動の処理で取り消すか消す形を勧めている
- **Azure Deployment Environments は選ばない**。
  期限付きの削除ができるが、2027-02-22 に終了する
- AWS は、上の Innovation Sandbox on AWS が期限と掃除を持つ
- デプロイスタックは、まとめて管理し、テンプレートから外したリソースを消す設定ができる

出典: [サンドボックス環境](https://learn.microsoft.com/en-us/azure/cloud-adoption-framework/ready/considerations/sandbox-environments)・[Azure Deployment Environments の終了](https://learn.microsoft.com/en-us/azure/deployment-environments/overview-what-is-azure-deployment-environments)

## 7. 本番への入口

GitHub の environment は、使うジョブに次の条件を付けられる。

- 決めた人の承認。
  始めた人が自分で承認することも禁じられる
- 反映できるブランチとタグの限定
- 契約によっては、承認者の設定は公開リポジトリだけで使える

クラウドの側では、OIDC の条件を environment まで絞ると、ほかのジョブから本番の権限を使えなくなる。

出典: [Deployments and environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)・[Azure の OIDC](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-azure)
