# 構成まで含めたセキュリティ検査

> - **結論**: 何でも見る 1 本は無いので、OSV-Scanner・gitleaks・Checkov・zizmor・Semgrep CE を組み合わせる。
> - **読むとき**: コード以外（依存・IaC・鍵・CI）の検査を始めたいときの入口。
> - **判断ガイド**: [セキュリティ対策](../../guides/security.md)

アプリのコードだけでなく、依存・コンテナ・IaC・クラウドの設定・シークレット・CI の設定まで検査する OSS の調べものと、選び方。
事実（`facts/`）と考察（`design/`）を分けている。

## まとめ

- 何でも見る 1 本は無いので、係を分けて組み合わせる
- 一人なら、OSV-Scanner・gitleaks・Checkov・zizmor・Semgrep CE の 5 本で足りる（考察）
- Azure の Bicep を読むのは Checkov と KICS で、Trivy は読まない
- 2026 年に Trivy と KICS の配布物が乗っ取られた。
  道具はダイジェストや SHA で固定し、秘密を渡さない
- 動いているクラウドは Prowler で、読み取り専用の権限で手元から調べる

動かせる形は [lab/config-scan](../../lab/config-scan/README.md) にある。

## 文書

- [facts/tools.md](facts/tools.md): 事実: 道具ごとのライセンス・版・見るものと、何を見るかの表
- [facts/supply-chain-incidents.md](facts/supply-chain-incidents.md): 事実: 2026 年に検査の道具が乗っ取られた事件（Trivy・KICS）
- [design/minimal-set.md](design/minimal-set.md): 考察: 一人で使う最小の組み合わせ・入れる順番・道具そのものを守る

関連:

- [セキュリティテストの事実](../testing/facts/security-testing.md)（検査の種類・基準・AI の時代の事実）
- [セキュリティテストの設計](../testing/design/security-testing.md)
- [クラウド開発のアンチパターン](../cloud-antipatterns/facts/iac-cicd.md)（検査で見つけたい形: 手での変更・依存の放置・人の目だけのガードレール）
