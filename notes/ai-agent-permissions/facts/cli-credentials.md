# CLI に渡す権限と記録

> - **結論**: AI には専用の ID を作り、区切った範囲の中だけの権限を、短い期間の資格情報で渡す。
> - **読むとき**: `az`・`gh`・`git`・`aws`・`gcloud` を AI に使わせるとき。
> - **判断ガイド**: [セキュリティ対策](../../../guides/security.md)

> **事実**。
> 各社の公式ドキュメントと、Azure CLI 2.94.1 を手元で動かした結果。
> 調べた日: 2026-12-23

## まとめ

- **自分のログインを使わせない**: CLI は、ログインした人の権限のすべてで動く
- **強さより範囲を先に決める**: 書き込めるロールでも、専用の環境の中だけなら被害は限られる
- **`az` の設定は分けられる**: `AZURE_CONFIG_DIR` で、人と AI のログインを別にする
- **記録には抜けがある**: Azure の Activity log は、読み取りを普通は残さない
- **手元のログに秘密が残る**: `az` のファイルログには、引数がそのまま書かれる

## 1. Azure のロール

| ロール | できること | 注意 |
|---|---|---|
| Reader | リソースの設定を見る | 中のデータは見えない |
| Storage Blob Data Reader | Blob の中身を読む | 個人情報に注意 |
| AKS RBAC Reader | Kubernetes の状態を見る | Secret は見えない |
| AKS RBAC Writer | 書き換える | Secret も読め、昇格の余地がある |
| Contributor | ロール以外のほぼ全部を変える | AI 専用の環境の中だけ |
| Owner | 決まりも変えられる | AI には渡さない |

- 書き込みを渡す範囲は、[AI 専用の環境](../design/cloud-sandbox.md)の中だけにする。
  共有の環境では、リソースグループか 1 つのリソースまで絞り、読み取りにとどめる
- Reader はデータを読めないが、アプリの設定やタグに秘密を書いていると見えるおそれがある（考察）
- カスタムロールの `NotActions` は拒否ではない。
  別のロールが許していれば、その操作はできる

出典: [Azure built-in roles](https://learn.microsoft.com/en-us/azure/role-based-access-control/built-in-roles/general)・[Custom roles](https://learn.microsoft.com/en-us/azure/role-based-access-control/custom-roles)・[Blob のデータのロール](https://learn.microsoft.com/en-us/azure/storage/blobs/assign-azure-role-data-access)・[AKS の Azure RBAC](https://learn.microsoft.com/en-us/azure/aks/manage-azure-rbac)

## 2. Azure の ID の渡し方

| 動かす場所 | 渡し方 | 長く残る鍵 |
|---|---|---|
| Azure の VM など | マネージド ID | なし |
| GitHub Actions | ワークロード ID の連携 | なし |
| 手元の PC | 専用のサービスプリンシパル | 証明書。期限を短くする |
| 必要なときだけ強い権限 | PIM で人が有効にする | なし |

- サービスプリンシパルを作るときは、`--role` と `--scopes` を必ず書く
- `az login` は `AZURE_CONFIG_DIR` のフォルダーに保存される。
  手元で別のフォルダーを指すと、ログインしていない状態から始まった
- PIM は、エージェントの ID にも「必要なときだけ」の割り当てができる。
  プレビューで、ライセンスが要る

出典: [マネージド ID で az を使う](https://learn.microsoft.com/en-us/cli/azure/authenticate-azure-cli-managed-identity)・[ワークロード ID の連携](https://learn.microsoft.com/en-us/entra/workload-id/workload-identity-federation)・[サービスプリンシパル](https://learn.microsoft.com/en-us/cli/azure/azure-cli-sp-tutorial-1)・[Azure CLI の設定](https://learn.microsoft.com/en-us/cli/azure/azure-cli-configuration)・[PIM](https://learn.microsoft.com/en-us/entra/id-governance/privileged-identity-management/pim-configure)

## 3. Azure の側で止めるもの

| 仕組み | 止めるもの | 届かないところ |
|---|---|---|
| RBAC | 許していない操作 | 許した範囲の間違い |
| リソースロック | 削除・変更 | 中のデータの削除 |
| Azure Policy の `deny` | 決まりに合わない作成 | 規則に書いていないこと |

- 読み取り専用のロックは、アカウントキーの一覧の取得のような、POST を使う操作も止める
- 変更の下見は `what-if` を使う。
  普段はデプロイと同じ権限が要るが、2.76.0 以降は次の形で、読み取りだけの ID でも試せる

```bash
az deployment group what-if \
  --resource-group rg-app-dev \
  --template-file main.bicep \
  --validation-level ProviderNoRbac
```

この形で通っても、デプロイする ID に権限があるとは限らない。

出典: [リソースロック](https://learn.microsoft.com/en-us/azure/azure-resource-manager/management/lock-resources)・[Azure Policy](https://learn.microsoft.com/en-us/azure/governance/policy/overview)・[what-if](https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/deploy-what-if)

## 4. AWS と Google Cloud

| クラウド | 狭い権限の渡し方 | 特徴 |
|---|---|---|
| AWS | `AssumeRole` とセッションポリシー | 元のロールより広がらない |
| Google Cloud | サービスアカウントの借用 | 鍵なしの短い資格情報 |

- AWS のセッションポリシーは、ロールの権限と重なる部分だけを許す。
  1 つのロールから、AI 用の狭い資格情報を作れる
- `gcloud` は `--impersonate-service-account` を付けて使う。
  借りる側に Token Creator のロールが要る
- 借りられる元のログインが AI から見えると、狭めた意味がなくなる（考察）

出典: [AssumeRole の権限](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_temp_control-access_assumerole.html)・[サービスアカウントの借用](https://docs.cloud.google.com/docs/authentication/use-service-account-impersonation)

## 5. GitHub と git

- **トークン**: fine-grained の個人用トークンは、リポジトリと権限の種類を選べる。
  組織は承認を必須にできる
- **サーバー側の規則**: ruleset で、PR を必須にし、force push と削除を禁じられる。
  手元のフックと違い、飛ばせない
- **Actions からクラウドへ**: OIDC の `sub` を、リポジトリと environment まで絞る
- 権限ごとにできることと、ruleset の穴は、[GitHub で本番を守る仕組み](github-protection.md) にまとめた

出典: [個人用トークン](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens)・[ruleset の規則](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)・[OIDC](https://docs.github.com/en/actions/reference/security/oidc)

## 6. MCP サーバーから触るとき

Azure MCP Server は、起動のオプションで絞れる。

- `read-only`: 書き込みの操作を使えなくする
- `namespace`・`tool`: 使えるサービスやツールを限る
- 秘密を返す操作は、人に確認する。
  この確認を切るオプションは、非推奨と書かれている

出典: [Azure MCP Server のツール](https://learn.microsoft.com/en-us/azure/developer/azure-mcp-server/tools/)

## 7. 監査ログ

| 記録 | 分かること | 抜け |
|---|---|---|
| Azure の Activity log | 作成・変更・削除 | 読み取りは普通は出ない |
| 診断設定のログ | 中のデータの操作 | 設定しないと残らない |
| Entra のサインインログ | どの ID が、いつ入ったか | 何をしたかは別 |
| エージェントのログ | 打とうとしたコマンド | 手元では消せる |

- Activity log は 90 日で消える。
  長く残すなら、別の場所へ送る
- AI 専用の ID にしておくと、人の操作と分けて探せる

**手元のログの落とし穴**: `az` の `logging.enable_log_file` を有効にすると、打ったコマンドが残る。
手元で試すと、`az login` の `-p` に渡したパスワードも、そのまま書かれた（2.94.1）。
ログを集めるなら、秘密を引数で渡さず、証明書かマネージド ID を使う。

出典: [Activity log](https://learn.microsoft.com/en-us/azure/azure-monitor/fundamentals/activity-log)・[サービスプリンシパルのサインインログ](https://learn.microsoft.com/en-us/entra/identity/monitoring-health/concept-service-principal-sign-ins)・[Azure CLI の設定](https://learn.microsoft.com/en-us/cli/azure/azure-cli-configuration)
