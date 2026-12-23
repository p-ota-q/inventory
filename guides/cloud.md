# クラウドと設計

クラウドの構成・費用・運用の決め方と、動く見本の Web アプリを、状況から選ぶための判断ガイドです。

## まとめ

- **後から直しにくいものを先に決める**: アカウントの分け方・ID・データの置き方
- **手作業を残さない**: インフラもコードにし、ビルドは 1 回だけにする
- **業務のデータは表の DB から**: 参照し合うデータは PostgreSQL を第一の候補にする
- **料金は変わる**: 見積もりは 2026-12-23 に確かめた単価なので、使う前に公式で確かめる

## 構成を決める

| 状況・条件 | 案 | 文書 |
|---|---|---|
| Web アプリの見本が欲しい | React ＋ BFF ＋ Go の API | [modern-web-stack](../lab/modern-web-stack/README.md) |
| 画面と API の役割を分ける | 認可の判断は API が毎回行う | [全体の構成](../lab/modern-web-stack/docs/design/architecture.md) |
| DB の種類に迷う | 参照し合うなら PostgreSQL | [データの設計](../lab/modern-web-stack/docs/design/data.md) |
| サブネットの分け方に迷う | 公開・アプリ・データの 3 段 | [ネットワーク](../lab/modern-web-stack/docs/design/network.md) |
| 複数のクラウドを使うか迷う | 理由と役割があるときだけ | [マルチクラウド](../notes/cloud-antipatterns/facts/multicloud-lockin.md) |

## 費用を見積もる・減らす

| 状況・条件 | 案 | 文書 |
|---|---|---|
| 小さな本番を AWS に置く | 月約 $298（NAT が最大） | [AWS の構成](../lab/modern-web-stack/docs/design/aws.md) |
| 小さな本番を Azure に置く | 月約 $226、DB の HA ありで約 $511 | [Azure の構成](../lab/modern-web-stack/docs/design/azure.md) |
| AWS の単価を見る | 東京リージョンの単価 | [AWS の単価](../lab/modern-web-stack/docs/facts/pricing-aws.md) |
| Azure の単価を見る | 東日本リージョンの単価 | [Azure の単価](../lab/modern-web-stack/docs/facts/pricing-azure.md) |
| クラウドの費用が増えた | 持ち主のない資源とタグを見る | [コスト](../notes/cloud-antipatterns/facts/cost.md) |

## 作り方と運用を見直す

| 状況・条件 | 案 | 文書 |
|---|---|---|
| 設計レビューをする | 4 つの時期のチェックリスト | [レビューの一覧](../notes/cloud-antipatterns/design/review-checklist.md) |
| どれから直すか迷う | 分け方 → 変更の通り道の順 | [起きる理由と順番](../notes/cloud-antipatterns/design/causes-and-avoidance.md) |
| 障害が広がりやすい | リトライとタイムアウトを見直す | [設計と信頼性](../notes/cloud-antipatterns/facts/architecture.md) |
| 手でデプロイしている | IaC と段階的な公開 | [IaC と CI/CD](../notes/cloud-antipatterns/facts/iac-cicd.md) |
| デプロイの順番を決める | 同じイメージを本番まで進める | [見本の CI/CD](../lab/modern-web-stack/docs/design/cicd.md) |
| アラートが多すぎる | 行動が要るものだけ人に送る | [運用と監視](../notes/cloud-antipatterns/facts/operations.md) |
| バックアップが不安 | 復元を試す | [データ](../notes/cloud-antipatterns/facts/data.md) |

## 詳細ページ

この分野の文書の一覧です。
どんなときに読むかは、各文書の冒頭にあります。

### modern-web-stack

- [Taskboard（いまの理想の構成で作った試しのアプリ）](../lab/modern-web-stack/README.md)
- [全体の構成と、BFF・バックエンドの設計](../lab/modern-web-stack/docs/design/architecture.md)
- [認証・認可・トークンの持ち方](../lab/modern-web-stack/docs/design/auth.md)
- [AWS に移すなら](../lab/modern-web-stack/docs/design/aws.md)
- [Azure に移すなら](../lab/modern-web-stack/docs/design/azure.md)
- [CI/CD](../lab/modern-web-stack/docs/design/cicd.md)
- [データの設計（DB の選び方）](../lab/modern-web-stack/docs/design/data.md)
- [ネットワークの設計](../lab/modern-web-stack/docs/design/network.md)
- [ブラウザーのアプリの認証の標準](../lab/modern-web-stack/docs/facts/auth-standards.md)
- [AWS の単価（東京リージョン）](../lab/modern-web-stack/docs/facts/pricing-aws.md)
- [Azure の単価（東日本リージョン）](../lab/modern-web-stack/docs/facts/pricing-azure.md)

### cloud-antipatterns

- [クラウド開発のアンチパターン](../notes/cloud-antipatterns/README.md)
- [アンチパターンが起きる理由と避け方](../notes/cloud-antipatterns/design/causes-and-avoidance.md)
- [クラウドの設計レビューのチェックリスト](../notes/cloud-antipatterns/design/review-checklist.md)
- [設計・信頼性・性能のアンチパターン](../notes/cloud-antipatterns/facts/architecture.md)
- [コストのアンチパターン](../notes/cloud-antipatterns/facts/cost.md)
- [データのアンチパターン](../notes/cloud-antipatterns/facts/data.md)
- [IaC と CI/CD のアンチパターン](../notes/cloud-antipatterns/facts/iac-cicd.md)
- [マルチクラウドとロックインのアンチパターン](../notes/cloud-antipatterns/facts/multicloud-lockin.md)
- [運用と監視のアンチパターン](../notes/cloud-antipatterns/facts/operations.md)
- [セキュリティと IAM のアンチパターン](../notes/cloud-antipatterns/facts/security-iam.md)
- [参考文献](../notes/cloud-antipatterns/references.md)
