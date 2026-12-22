# クラウド開発のアンチパターン

> - **結論**: 多いのは手作業・1 つに全部を入れる・作ったきり見直さないの 3 つで、後から直しにくい分け方から先に避ける。
> - **読むとき**: クラウドの避けたい形を、観点と ID から探すとき。
> - **判断ガイド**: [クラウドと設計](../../guides/cloud.md)

クラウドで作る・動かすときに、よかれと思ってやりがちで、あとで困るやり方（アンチパターン）の調べもの。
AWS と Microsoft（Azure）の公式ドキュメントを中心に、観点ごとに「どんなものか・なぜ起きるか・何がまずいか・どう避けるか」を並べた。
事実（`facts/`）と考察（`design/`）を分けている。

## まとめ

- **定義**: 最初は得に見えるが、思わぬ悪い結果を招きうるやり方（AWS の DevOps Guidance）
- **公式の一覧**: AWS は Well-Architected の各項目に「Common anti-patterns」を持ち、Azure は性能のアンチパターンを 10 個まとめている
- **観点を越えて多い形**: 手作業（変更・デプロイ・権限・後片付け）、1 つに全部を入れる（アカウント・DB・関数）、作ったきり見直さない（権限・閾値・約定・バックアップ）
- **なぜ起きるか**: 公式の資料はほとんど書いていない。
  多くは「小さく始めた形のまま育つ」「持ち主がいない」「既定値に任せる」で説明できる（考察）
- **避ける順番**: 後から直しにくい分け方（アカウント・ID・データ）から。
  次に IaC と CI/CD、監視と復元の試し、持ち主と見直しの順（考察）
- **マルチクラウド**: 運用が複雑になるので理由があるときに選ぶ。
  ロックインを避けること自体を目的にしない（Microsoft の CAF・第三者の記事）
- **資料の変化**: 2026 年の時点で、AWS の Well-Architected は URL と番号が変わり、Microsoft の CAF のアンチパターンのページは読めなくなっていた

## 文書

- [facts/architecture.md](facts/architecture.md): 事実: 設計・信頼性・性能（密結合・リトライの嵐・タイムアウト・単一 AZ・Lambda・Azure の性能の 10 個）
- [facts/cost.md](facts/cost.md): 事実: コスト（予算の当て方・タグ・持ち主のいないリソース・大きさと料金モデル・削りすぎ）
- [facts/security-iam.md](facts/security-iam.md): 事実: セキュリティと IAM（責任共有・アカウント・特権・権限・秘密・ネットワーク・公開・暗号化・ログ）
- [facts/operations.md](facts/operations.md): 事実: 運用と監視（アラーム・監視の抜け・ログ・相関・SLO・訓練・人を責める文化・変更の管理）
- [facts/iac-cicd.md](facts/iac-cicd.md): 事実: IaC と CI/CD（手での変更とドリフト・手でのデプロイ・ビルド・段階的な公開・ブランチ・ガードレール）
- [facts/data.md](facts/data.md): 事実: データ（1 つのストア・DB の共有・バックアップ・復元・RTO と RPO・DR・ガバナンス）
- [facts/multicloud-lockin.md](facts/multicloud-lockin.md): 事実: マルチクラウドとロックイン（CAF・Hohpe の記事・Technology Radar）
- [design/causes-and-avoidance.md](design/causes-and-avoidance.md): 考察: 起きる理由の 7 つの型・避ける順番・資料どうしの違い・調べものの限界
- [design/review-checklist.md](design/review-checklist.md): 考察: 立ち上げ・設計レビュー・リリース前・定期的な見直しのチェックリストと、AWS と Azure の対応
- [references.md](references.md): 参考文献

## 観点と ID

| 観点 | ID | 主な資料 |
|---|---|---|
| 設計・信頼性・性能 | ARC-1〜17 | REL・Lambda・Azure の性能 |
| コスト | COST-1〜14 | COST・Azure のコスト最適化 |
| セキュリティ・IAM | SEC-1〜14 | SEC・IAM・Azure のセキュリティ |
| 運用・監視 | OPS-1〜11 | DevOps Guidance・Azure の監視 |
| IaC・CI/CD | CICD-1〜12 | DevOps Guidance・Azure の IaC |
| データ | DATA-1〜8 | REL09・REL13・Azure のデータ |
| マルチクラウド | LOCK-1〜4 | CAF・第三者の記事 |

## 各項目の見方

facts の各項目は、同じ形で書いた。

- **内容**: どんなものか
- **起きる理由**: 資料に書いてあれば（資料）と付けた。
  無いものは、考察の [7 つの原因](design/causes-and-avoidance.md#1-起きる理由) のどれかに結んだ
- **まずい点**: 何がまずいか
- **避け方**: どう避けるか
- **AWS・Azure**: 出てくる機能と、AWS のリスクの高さ（High・Medium）
- **出典**: 使ったページ

AWS と Azure の両方に同じ話があるものは、1 つの項目にまとめた。
片方にしか公式の記述が無いものは、その片方だけを書いた。

関連:

- [多層防御](../defense-in-depth/README.md)（ネットワークと ID の層の重ね方）
- [構成まで含めたセキュリティ検査](../security-scanning/README.md)（IaC・クラウドの設定を自動で検査する道具）
- [Cognito ＋ SPA のトークンの扱い](../aws/cognito-spa-auth.md)・[Easy Auth と nginx でトークンを中継する](../azure/easy-auth-token-relay.md)（AWS・Azure での実装）
- [テストの認証の設計](../testing/design/auth-test-design.md)（CI から OIDC で入る、ランナーを分ける）
- [CI の設計](../testing/design/ci-pipeline.md)（一時環境の後片付け）
