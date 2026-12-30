# セキュリティ対策

守りの重ね方・検査の道具・AI の時代に足す対策・おとりを、状況から選ぶための判断ガイドです。

## まとめ

- **守りは独立した層で重ねる**: 数より、同じ鍵や設定に頼っていないかを見る
- **検査は鍵と CI から**: 最初は報告だけにし、落ち着いてから「高」だけで落とす
- **AI を使うなら環境から**: 本番に触れない環境を用意し、その中で自由に任せる
- **おとりは補助**: 侵入を早く見つけるもので、侵入は防がない

## 守り方を決める

| 状況・条件 | 案 | 文書 |
|---|---|---|
| 何から守るか整理したい | 層ごとに止めるものを書く | [多層防御の当てはめ方](../notes/defense-in-depth/design/applying.md) |
| 多層防御とゼロトラストで混乱 | 違いを短くつかむ | [多層防御の入口](../notes/defense-in-depth/README.md) |
| ゼロトラストの根拠が要る | NIST・NSA・CISA を見る | [ゼロトラスト](../notes/defense-in-depth/facts/zero-trust.md) |
| 図で人に説明したい | 60 分の HTML 資料 | [勉強会の資料](../learning/azure/zt-shiftleft-lecture/README.md) |
| クラウドの権限を見直す | 長期のキーと常時の特権をなくす | [セキュリティと IAM](../notes/cloud-antipatterns/facts/security-iam.md) |
| Web アプリの穴を減らす | XSS の書き方と CSP から | [XSS](../notes/web-security/xss.md) |

## 検査の道具を入れる

| 状況・条件 | 案 | 文書 |
|---|---|---|
| 一人や小さなチームで始める | 鍵と CI の検査から | [最小の組み合わせ](../notes/security-scanning/design/minimal-set.md) |
| すぐに動かしたい | `scan.sh` で 6 つを順に実行 | [config-scan](../lab/config-scan/README.md) |
| 道具を比べたい | 見る範囲とライセンスで選ぶ | [検査の道具](../notes/security-scanning/facts/tools.md) |
| 道具そのものが心配 | SHA やダイジェストで固定 | [供給網の事件](../notes/security-scanning/facts/supply-chain-incidents.md) |
| 手を動かして攻め方を学ぶ | 手元の Juice Shop に ZAP から | [学ぶ順](../notes/pentest-oss/design/learning-path.md) |
| 開発の流れに組み込む | 速い検査は PR、重い検査は夜間 | [セキュリティテスト](../notes/testing/design/security-testing.md) |

## AI の時代の対策とおとり

| 状況・条件 | 案 | 文書 |
|---|---|---|
| AI の対策の順番に迷う | 権限 → 鍵の棚卸し → おとり | [始める順番](../notes/ai-era-security/design/priorities.md) |
| AI に承認なしで任せたい | 区切った環境の中で自由に | [おすすめの構成](../notes/ai-agent-permissions/design/recommended-setup.md) |
| Copilot と Claude Code の制限 | 既定値と対象の範囲で比べる | [仕組みの比較](../notes/ai-agent-permissions/design/comparison.md) |
| AI の書き込みから本番を守る | ruleset と、CI/CD だけの反映 | [GitHub と CI/CD で守る](../notes/ai-agent-permissions/design/github-guardrails.md) |
| クラウドの操作も任せる | AI 専用のサブスクリプション | [AI 専用のクラウド環境](../notes/ai-agent-permissions/design/cloud-sandbox.md) |
| クラウドは触らせたくない | ローカルのエミュレーター | [エミュレーター](../notes/ai-agent-permissions/facts/local-emulators.md) |
| AI の制限を強めたい | 読み取り専用・規則・フックを足す | [制限を足す選択肢](../notes/ai-agent-permissions/design/extra-restrictions.md) |
| `az` や `gh` を使わせる | 専用の ID と狭いロール | [CLI に渡す権限](../notes/ai-agent-permissions/facts/cli-credentials.md) |
| Figma を AI に触らせる | 下書き・専用フォルダー・ブランチ | [Figma で任せる範囲](../notes/ai-agent-permissions/design/figma-sandbox.md) |
| チームや会社に広げる | 共有と強制を分けて段階で | [導入の段階](../notes/ai-agent-permissions/design/rollout.md) |
| LLM アプリや MCP を守る | プロンプトインジェクションに備える | [エージェントの守り](../notes/ai-era-security/facts/agent-and-llm-app-defense.md) |
| AI による攻撃を知りたい | 実例と出典を見る | [AI を使った攻撃](../notes/ai-era-security/facts/ai-powered-attacks.md) |
| 侵入に早く気づきたい | ハニートークンから始める | [おとりの入れ方](../notes/cyber-deception/design/adoption-and-lab.md) |
| おとりの道具を選ぶ | Canarytokens か OpenCanary | [おとりの道具](../notes/cyber-deception/facts/tools.md) |

## 詳細ページ

この分野の文書の一覧です。
どんなときに読むかは、各文書の冒頭にあります。

### config-scan

- [構成のセキュリティ検査（config-scan）](../lab/config-scan/README.md)
- [わざと危なく書いた見本](../lab/config-scan/samples/README.md)

### zt-shiftleft-lecture

- [ゼロトラストとシフトレフト（座学資料）](../learning/azure/zt-shiftleft-lecture/README.md)

### ai-agent-permissions

- [AI エージェントの権限と隔離](../notes/ai-agent-permissions/README.md)
- [AI 専用のクラウド環境](../notes/ai-agent-permissions/design/cloud-sandbox.md)
- [仕組みの比較](../notes/ai-agent-permissions/design/comparison.md)
- [Figma で AI に任せる範囲](../notes/ai-agent-permissions/design/figma-sandbox.md)
- [GitHub と CI/CD で本番を守る](../notes/ai-agent-permissions/design/github-guardrails.md)
- [制限を足す選択肢](../notes/ai-agent-permissions/design/extra-restrictions.md)
- [おすすめの構成と設定例](../notes/ai-agent-permissions/design/recommended-setup.md)
- [導入の段階とチームへの配り方](../notes/ai-agent-permissions/design/rollout.md)
- [Claude Code を制限する仕組み](../notes/ai-agent-permissions/facts/claude-code.md)
- [クラウドで範囲を区切る仕組み](../notes/ai-agent-permissions/facts/cloud-boundaries.md)
- [CLI に渡す権限と記録](../notes/ai-agent-permissions/facts/cli-credentials.md)
- [Figma を制限する仕組み](../notes/ai-agent-permissions/facts/figma.md)
- [GitHub Copilot を制限する仕組み](../notes/ai-agent-permissions/facts/copilot.md)
- [GitHub で本番を守る仕組み](../notes/ai-agent-permissions/facts/github-protection.md)
- [ローカルのエミュレーター](../notes/ai-agent-permissions/facts/local-emulators.md)
- [ツールをまたぐ隔離の仕組み](../notes/ai-agent-permissions/facts/isolation.md)
- [参考文献](../notes/ai-agent-permissions/references.md)

### ai-era-security

- [AI の時代に注目されるセキュリティ対策](../notes/ai-era-security/README.md)
- [AI の時代の対策の優先度](../notes/ai-era-security/design/priorities.md)
- [AI エージェントと LLM アプリの守り](../notes/ai-era-security/facts/agent-and-llm-app-defense.md)
- [AI の時代の守り方](../notes/ai-era-security/facts/ai-for-defense.md)
- [AI を使った攻撃](../notes/ai-era-security/facts/ai-powered-attacks.md)
- [参考文献](../notes/ai-era-security/references.md)

### cyber-deception

- [サイバーデセプション](../notes/cyber-deception/README.md)
- [デセプションの入れ方とラボ](../notes/cyber-deception/design/adoption-and-lab.md)
- [デセプションとは](../notes/cyber-deception/facts/overview.md)
- [デセプションの道具](../notes/cyber-deception/facts/tools.md)
- [参考文献](../notes/cyber-deception/references.md)

### defense-in-depth

- [多層防御](../notes/defense-in-depth/README.md)
- [多層防御の考え方と使い方](../notes/defense-in-depth/design/applying.md)
- [多層防御とは](../notes/defense-in-depth/facts/definition-and-layers.md)
- [ゼロトラストと多層防御](../notes/defense-in-depth/facts/zero-trust.md)
- [参考文献](../notes/defense-in-depth/references.md)

### pentest-lab

- [ペネトレーションテストの練習用ラボ](../lab/pentest-lab/README.md)

### pentest-oss

- [ペネトレーションテストの OSS](../notes/pentest-oss/README.md)
- [学ぶ順と使い方](../notes/pentest-oss/design/learning-path.md)
- [道具と練習用アプリ](../notes/pentest-oss/facts/tools.md)

### security-scanning

- [構成まで含めたセキュリティ検査](../notes/security-scanning/README.md)
- [一人で使う最小の組み合わせ](../notes/security-scanning/design/minimal-set.md)
- [検査の道具が乗っ取られた事件](../notes/security-scanning/facts/supply-chain-incidents.md)
- [構成まで検査する OSS の事実](../notes/security-scanning/facts/tools.md)
