# セキュリティと IAM のアンチパターン

> - **結論**: データ・ID・アクセスの管理は利用者の責任で、長期のキー・常時の特権・広すぎる権限を避ける。
> - **読むとき**: クラウドの権限・秘密・ネットワーク・公開の設定を見直すとき。
> - **判断ガイド**: [クラウドと設計](../../../guides/cloud.md)

> **事実のまとめ**。
> 責任共有・アカウントの分け方・ID と権限・秘密・ネットワーク・公開の設定・暗号化・ログのアンチパターンを、AWS と Microsoft の公式ドキュメントから並べる。
> 調べた日: 2026-12-16

## まとめ

- 出発点は**責任共有モデル**。
  どの形でも、データ・ID・アクセスの管理は利用者の責任として残る
- AWS の Well-Architected のセキュリティの項目は、ほとんどが**リスク High**
- ID では、長期のアクセスキー、ルートや管理者での日常の作業、常時の特権、広すぎる権限、使わなくなった権限の放置が挙がる
- 秘密は、コード・設定ファイル・パイプラインに置かない。
  見つかった秘密は漏れたものとして扱う
- ネットワークは、平らで境目の無い構成、外周だけの守り、既定のルールのままが挙がる
- 数字の目安: Azure のサブスクリプションの所有者は**最大 3 人**、AWS の長期キーの交換は例として 90 日ごと

---

## 1. 前提

### SEC-1 責任共有モデルの誤解

- **内容**: クラウドに移せば、守るのはクラウド事業者だと考える
- **起きる理由**: 資料には書いていない（考察: [原因 6](../design/causes-and-avoidance.md#原因-6-前の環境の考え方を持ち込む)）
- **まずい点**: 利用者が持つべき守りが、誰にも持たれない
- **避け方**: 使うサービスごとに、自分の責任の範囲を確かめる
- **AWS**: 事業者は「クラウドの」セキュリティ、利用者は「クラウドの中の」セキュリティを持つ。
  EC2 なら、ゲスト OS の更新・パッチ・セキュリティグループの設定は利用者の責任
- **Azure**: どの形（IaaS・PaaS・SaaS）でも、データ・端末・アカウント・アクセスの管理は利用者に残る。
  CAF の戦略のページも、PaaS や SaaS で全部の責任が移ると考えないよう書いている
- **出典**: [AWS の責任共有モデル](https://aws.amazon.com/compliance/shared-responsibility-model/)・[Shared responsibility in the cloud](https://learn.microsoft.com/azure/security/fundamentals/shared-responsibility)・[CAF: 戦略](https://learn.microsoft.com/azure/cloud-adoption-framework/strategy/)

## 2. アカウントと特権

### SEC-2 1 つのアカウントに全部を置く

- **内容**: 関係のないワークロードや、開発・検証・本番を 1 つのアカウントに同居させる。
  手作業でアカウントを作り、決まった手順と基本の統制を飛ばす
- **起きる理由**: 資料には書いていない（考察: [原因 1](../design/causes-and-avoidance.md#原因-1-小さく始めた形のまま育つ)）
- **まずい点**: 1 つの環境の変更や設定ミスが、ほかの環境に及ぶ。
  複数のチームで共有すると、持ち主がぼやける
- **避け方**: 環境や重要度でアカウントを分け、決まった払い出しの仕組みで作る。
  ログや ID は、中央の基盤のものを使う
- **AWS**: SEC01-BP01（リスク High）。
  AWS Organizations・Control Tower の Account Factory
- **出典**: [SEC01-BP01](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec01-bp01.html)

Azure でサブスクリプションをどう分けるかは、この調べものでは公式のアンチパターンとして見つからなかった（対応は [考察](../design/review-checklist.md#5-aws-と-azure-の対応)）。

### SEC-3 ルートや特権で日常の作業をする

- **内容**: AWS のルートユーザーや、強い管理者のロールで普段の作業をする
- **起きる理由**: 資料には書いていない（考察: [原因 3](../design/causes-and-avoidance.md#原因-3-既定値と手軽さに任せる)）
- **まずい点**: 乗っ取られたときの被害が最大になる
- **避け方**: 日常の作業用に管理のユーザーを作り、ルートはルートでしかできない作業だけに使う。
  ルートのアクセスキーは作らず、MFA を付ける
- **AWS**: ルートユーザーのベストプラクティス。
  AWS Organizations ではメンバーアカウントのルートの資格情報を消すか、SCP で制限する
- **Azure**: 業務のロールで足りるときは、特権管理者のロールを割り当てない（RBAC のベストプラクティス）
- **出典**: [ルートユーザーのベストプラクティス](https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html)・[Azure RBAC のベストプラクティス](https://learn.microsoft.com/azure/role-based-access-control/best-practices)

### SEC-4 常時の特権と多すぎる所有者

- **内容**: 特権を常に持たせておく。
  サブスクリプションの所有者を何人も置く
- **起きる理由**: 資料には書いていない（考察: [原因 3](../design/causes-and-avoidance.md#原因-3-既定値と手軽さに任せる)）
- **まずい点**: 乗っ取られた ID の被害が大きく、長く続く
- **避け方**: 必要なときだけ有効にする（JIT）と、必要な分だけ（JEA）にする。
  緊急用（break glass）は別の手順にする
- **Azure**: Privileged Identity Management（PIM）で「対象」として割り当て、承認・MFA・期限・理由を求める。
  サブスクリプションの所有者は**最大 3 人**（Defender for Cloud で監視できる）
- **出典**: [WAF: ID とアクセス管理](https://learn.microsoft.com/azure/well-architected/security/identity-access)・[PIM とは](https://learn.microsoft.com/entra/id-governance/privileged-identity-management/pim-configure)・[Azure RBAC のベストプラクティス](https://learn.microsoft.com/azure/role-based-access-control/best-practices)

## 3. 権限

### SEC-5 広すぎる権限

- **内容**: 機能ごとでなく広い権限で動かす。
  1 つのロールを複数の部品で共有する、部品に自分の権限を変えられる管理権限を持たせる
- **起きる理由**: 資料には書いていない（考察: [原因 3](../design/causes-and-avoidance.md#原因-3-既定値と手軽さに任せる)）
- **まずい点**: 1 つの部品が乗っ取られたとき、届く範囲が広い。
  監査の記録も誰の操作か分かりにくい
- **避け方**: 部品ごとに専用の ID を持たせ、実際の操作の記録から最小の権限を作る。
  開発環境に本番と同じ権限を与えない
- **AWS**: SEC03-BP01（リスク High）。
  IAM Access Analyzer のポリシー生成・CloudTrail・権限の境界・SCP
- **Azure**: 便利そうでも、広いロールを広いスコープに割り当てない。
  カスタムロールでワイルドカード（`*`）を使わない。
  マネージド ID に、要らないのにサブスクリプションの共同作成者を付けない
- **出典**: [SEC03-BP01](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec03-bp01.html)・[Azure RBAC のベストプラクティス](https://learn.microsoft.com/azure/role-based-access-control/best-practices)・[マネージド ID のベストプラクティス](https://learn.microsoft.com/entra/identity/managed-identities-azure-resources/managed-identity-best-practice-recommendations)

### SEC-6 使わなくなった権限を残す

- **内容**: 機能や連携を消した後も、そのために付けた権限が残る。
  ID を消しても、ロールの割り当てが残る
- **起きる理由**: 資料には書いていない（考察: [原因 2](../design/causes-and-avoidance.md#原因-2-持ち主がいない)）
- **まずい点**: 権限がたまり続け、誰も使わない入口が残る
- **避け方**: 使っていない ID・ロール・権限・資格情報を定期的に見つけて消す
- **AWS**: IAM Access Analyzer の未使用アクセスの分析。
  本番に上げる前に消す（SEC03-BP01）
- **Azure**: ID のアクセスは、アクセス先のリソースより長く残してはいけない。
  マネージド ID を消してもロールの割り当ては自動では消えない
- **出典**: [SEC03-BP01](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec03-bp01.html)・[IAM のベストプラクティス](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html)・[WAF: ID とアクセス管理](https://learn.microsoft.com/azure/well-architected/security/identity-access)・[マネージド ID のベストプラクティス](https://learn.microsoft.com/entra/identity/managed-identities-azure-resources/managed-identity-best-practice-recommendations)

### SEC-7 個人に直接権限を付ける

- **内容**: ロールを利用者 1 人 1 人に直接割り当てる。
  個別のリソースや個別のユーザーを名指しした権限を書く
- **起きる理由**: 資料には書いていない（考察: [原因 1](../design/causes-and-avoidance.md#原因-1-小さく始めた形のまま育つ)）
- **まずい点**: 割り当てが増えて管理できなくなり、サブスクリプションごとの割り当ての上限にもかかる
- **避け方**: グループにロールを割り当て、業務の機能の単位でロールを作る。
  スクリプトではロールの名前でなく ID を使う
- **Azure**: RBAC のベストプラクティス・WAF の ID とアクセス管理
- **出典**: [Azure RBAC のベストプラクティス](https://learn.microsoft.com/azure/role-based-access-control/best-practices)・[WAF: ID とアクセス管理](https://learn.microsoft.com/azure/well-architected/security/identity-access)

マネージド ID は逆で、グループに入れると反映に時間がかかる。
資料は、バックエンドがリソースごとに約 24 時間キャッシュするので、ユーザー割り当てのマネージド ID に直接権限を付けるよう勧めている。

## 4. 資格情報と秘密

### SEC-8 長期のアクセスキーを使う

- **内容**: 一時的な資格情報で足りるのに、IAM ユーザーの長期のアクセスキーを使う。
  キーをコードやモバイルアプリに埋め込む、人どうしで共有する、辞めた人が持ったまま
- **起きる理由**: 資料には書いていない（考察: [原因 3](../design/causes-and-avoidance.md#原因-3-既定値と手軽さに任せる)）
- **まずい点**: ソースコードなどに残ったキーは何年も出回り、漏れた後も失効させるまで使える
- **避け方**: 人はフェデレーションで、機械はロールで、一時的な資格情報を使う。
  残る長期キーは範囲を絞り、見張り、定期的に交換する
- **AWS**: SEC02-BP02（リスク High）。
  IAM Identity Center・IAM ロール・IAM Roles Anywhere
- **Azure**: マネージド ID で、資格情報を持つこと自体を無くす
- **出典**: [SEC02-BP02](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec02-bp02.html)・[WAF: アプリケーションの秘密](https://learn.microsoft.com/azure/well-architected/security/application-secrets)

CI から AWS・Azure に入るときの OIDC の使い方は、[テストの認証の設計](../../testing/design/auth-test-design.md)の「ランナーを分ける」にある。

### SEC-9 秘密をコード・設定・パイプラインに置く

- **内容**: パスワードや API キーを、コード・設定ファイル・ビルドとデプロイのパイプラインに固定の文字列で書く
- **起きる理由**: 資料には書いていない（考察: [原因 3](../design/causes-and-avoidance.md#原因-3-既定値と手軽さに任せる)）
- **まずい点**: 読み取りの権限を持つ全員（公開なら世界中）に秘密が見える
- **避け方**: 秘密の保管庫に置き、デプロイや実行のときに取り出す。
  コミットの前に検出の道具で調べ、見つかった秘密は漏れたものとして失効させる
- **AWS**: SEC02-BP03（リスク High）。
  保管庫は Secrets Manager。
  DevOps Guidance も「秘密のチェックイン」をアンチパターンに挙げている
- **Azure**: Key Vault。
  どの環境の秘密も、アプリの設定ファイルや CI/CD のパイプラインに置かない
- **出典**: [SEC02-BP03](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec02-bp03.html)・[DevOps Guidance: Everything as code](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/anti-patterns-for-everything-as-code.html)・[WAF: アプリケーションの秘密](https://learn.microsoft.com/azure/well-architected/security/application-secrets)

Azure の同じページは、ほかにも次を避けるよう書いている。

- 同じ使い方の利用者どうしでも、鍵を共有する
- 本番と本番以外で同じ鍵を使う
- 1 つのスコープに多くの秘密を置き、多くの部品から使えるようにする
- 秘密でない設定（API の URL など）を、秘密と同じ厳しさで扱う（App Configuration に置く）

### SEC-10 資格情報を監査・交換しない

- **内容**: 資格情報の使われ方を監査しない、長期の資格情報を交換しない。
  MFA を一度有効にしたきり、残っているか確かめない
- **起きる理由**: 資料には書いていない（考察: [原因 5](../design/causes-and-avoidance.md#原因-5-作ったきり確かめない)）
- **まずい点**: 1 回の不正なアクセスが、ずっと続く
- **避け方**: 資格情報のレポートや Access Analyzer で定期的に監査し、長期キーは決まった間隔で交換する
- **AWS**: SEC02-BP05（リスク High）。
  間隔の例は 90 日ごと
- **Azure**: 交換のときは冗長な資格情報を用意し、緊急時を除いて使っている秘密をいきなり失効させない
- **出典**: [SEC02-BP05](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec02-bp05.html)・[WAF: アプリケーションの秘密](https://learn.microsoft.com/azure/well-architected/security/application-secrets)

## 5. ネットワークと公開

### SEC-11 平らなネットワークと外周だけの守り

- **内容**: 内部に境目の無い 1 つのネットワークにする、内部の部品を直接インターネットに出す。
  外周だけを守り、内側と外向きの通信を制限しない
- **起きる理由**: 資料には書いていない（考察: [原因 1](../design/causes-and-avoidance.md#原因-1-小さく始めた形のまま育つ)）
- **まずい点**: 1 か所が破られると、全体に広がる
- **避け方**: 層ごとに分けて、必要な通信だけを許し、ほかは拒否する。
  内向きだけでなく外向きも制御し、ルールは手作業でなくコードで配る
- **AWS**: SEC05 の「Common issues」。
  ポートとプロトコルだけで絞ると、不正な通信が許した経路に紛れる
- **Azure**: NSG の既定のルールは緩すぎるので、そこから絞る。
  NSG を付けられるサブネットには付け、Azure Policy で付いていないものを見つける
- **出典**: [SEC05](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec05.html)・[WAF: ネットワーク](https://learn.microsoft.com/azure/well-architected/security/networking)

Azure のネットワークのページは、ほかにも次を避けるよう書いている。

- `VirtualNetwork` タグや、地域の付かないサービスタグを使う（`Storage.WestUS` のように地域付きを使う）
- 既定で無効の「信頼された Azure サービス」を有効にする
- Microsoft ホストのビルドエージェントの IP の範囲を開ける（ほかの利用者や攻撃者にも開く）
- ロードバランサーや NAT をセキュリティの境目と考える（通信を振り分けるための仕組み）

分けすぎも注意されている。
WAF のセグメント化のページは、限度を超えた細かい分割は分離の利点を失う、と書いている（[WAF: セグメント化](https://learn.microsoft.com/azure/well-architected/security/segmentation)）。

### SEC-12 ストレージを公開のままにする

- **内容**: バケットやコンテナーを、誰でも読める状態にしておく
- **起きる理由**: 資料には書いていない（考察: [原因 3](../design/causes-and-avoidance.md#原因-3-既定値と手軽さに任せる)）
- **まずい点**: 誰でもデータを読める。
  AWS では、ブロックの設定を外すと、公開のポリシーや ACL が付いたものが再び公開される
- **避け方**: アカウントの単位で公開を止める。
  公開が要るものは、別のアカウントに分けてから止める
- **AWS**: S3 のブロックパブリックアクセスの 4 つの設定を全部有効にする。
  AWS Organizations を使うなら、組織の単位でもまとめて有効にできる（このときは 4 つが一組で、個別には選べない。2026-12-23 に確認）。
  有効にする前に、アプリが公開なしで動くか確かめる
- **Azure**: ストレージアカウントの匿名アクセスを無効にする（`AllowBlobPublicAccess` を False）。
  データを読む人には、アカウントキーを読める Owner・Contributor でなく、データのロールを付ける
- **出典**: [S3 のブロックパブリックアクセス](https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html)・[Blob の匿名アクセスを防ぐ](https://learn.microsoft.com/azure/storage/blobs/anonymous-read-access-prevent)

## 6. 暗号化とログ

### SEC-13 既定で暗号化しない・1 つの鍵で全部

- **内容**: 既定で暗号化しない設定でストレージを作る。
  使い方や分類にかかわらず、全部のデータを 1 つの鍵で守る
- **起きる理由**: 資料には書いていない（考察: [原因 3](../design/causes-and-avoidance.md#原因-3-既定値と手軽さに任せる)）
- **まずい点**: 暗号化されていないデータが残る。
  復号の鍵を広く使えると、アクセス制御が破られたときに中身まで読まれる
- **避け方**: 新しいリソースは既定で暗号化し、暗号化されていないものを自動で見つける。
  分類ごとに鍵を分け、鍵の使われ方を見張る
- **AWS**: SEC08-BP02（リスク High）。
  KMS・S3 と EBS の既定の暗号化・AWS Config のルール
- **Azure**: 1 つの秘密が届くのは 1 つのリソースのスコープだけにする（Key Vault を分けても追加の費用は無い）
- **出典**: [SEC08-BP02](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec08-bp02.html)・[WAF: アプリケーションの秘密](https://learn.microsoft.com/azure/well-architected/security/application-secrets)

### SEC-14 ログを取らない・守らない

- **内容**: 一部の部品だけログを取る、形式と置き場所がばらばら、保存期間を決めない。
  ログの置き場所にアクセス制御が無い、秘密や個人情報を伏せずに書く
- **起きる理由**: 資料には書いていない（考察: [原因 2](../design/causes-and-avoidance.md#原因-2-持ち主がいない)）
- **まずい点**: 調べるときに死角ができる。
  乗っ取った側がログを消したり、ログから秘密を読んだりできる
- **避け方**: 全アカウント・全リージョンのログを、別のアカウントに集めて守る。
  種類ごとに保存期間を決め、送る前に機密の値を伏せる
- **AWS**: SEC04-BP01（リスク High）。
  CloudTrail の組織の証跡・VPC フローログ・CloudWatch Logs のデータ保護
- **Azure**: 監視のデータを本番のデータとして扱う（[OPS-5](operations.md#ops-5-ログが少なすぎる多すぎる) の「データのガバナンス」）
- **出典**: [SEC04-BP01](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec04-bp01.html)・[監視の設計ガイド](https://learn.microsoft.com/azure/well-architected/design-guides/monitoring)
