# notes

汎用的な技術調査メモを管理するディレクトリです。  
特定のアプリに依存しない技術調査や学習メモを配置します。

<!-- github-only -->
> ブラウザやスマホで読むなら、検索と目次のある [ドキュメントサイト](https://p-ota-q.github.io/inventory/docs/) が便利です（push すると自動で更新されます）。
<!-- /github-only -->

どの文書を読めばよいか迷ったら、[判断ガイド](../guides/README.md) から探せる。

## 書き方

スマホでも読みやすく書くための目安は、[notes の書き方](writing-guide.md) にまとめている。
書いたあとは `python3 site/docs/style_check.py 書いたファイル.md` で確かめられる。

## ディレクトリ構成

```text
notes/
├── ai-agent-permissions/  # AI エージェントの権限と隔離（区切った環境・クラウド・Copilot・Claude Code・Figma・配り方）
├── ai-coding-practices/  # トークンを節約しつつ精度を保つ使い方（月ごとの年表・Claude Code・Copilot）
├── ai-era-security/    # AI の時代に注目されるセキュリティ対策（エージェント・ID・AI の攻撃と守り）
├── ai-handoff/         # AI どうしの共通メモの置き場（Google ドライブ・Obsidian・Notion の比較・メモの型）
├── ai-use-cases/       # 生成 AI の活用事例
├── aws/                # AWS での実装メモ
├── azure/              # Azure での実装メモ
├── cloud-antipatterns/  # クラウド開発のアンチパターン（設計・コスト・IAM・運用・IaC・データ・ロックイン）
├── coding-ai/          # AI コーディングツール・モデル関連
├── cross-tool-knowledge/  # ツールをまたいだ情報の見つけやすさ（横断検索・MCP・連携・分析）
├── cyber-deception/    # サイバーデセプション（ハニーポット・ハニートークン・AI 向けのおとり）
├── dashboard-oss/      # 情報を俯瞰するダッシュボードの OSS（BI・監視・コードで書くレポート）
├── defense-in-depth/   # 多層防御（定義・層の分け方・ゼロトラストとの関係）
├── dev-environments/   # チームでそろえる開発環境（Dev Container・mise・devbox・クラウド型）
├── eeg-wearable/       # 脳波で操作する自作デバイス（研究者役の討論・方式・機材と費用・安全）
├── figma/              # Figma（プラン・料金・製品・AI・プロトタイプ）
├── gemini-customization/  # Gemini アプリのカスタマイズ（指示・スキル・モデル）
├── languages-and-frameworks/  # 言語とフレームワークの動向（Rattle・人気・Go と Rust・処理速度・現場と国・脱仮想 DOM）
├── open-knowledge-format/  # Open Knowledge Format（OKF）の仕様・経緯・評価と、このナレッジ集に取り入れるか
├── passkeys/           # パスキーとパスワード（ログイン方式の違い・数字の PIN の強さ）
├── pentest-oss/        # ペネトレーションテストの OSS（道具・練習用アプリ・学ぶ順）
├── prompt/             # AI に渡すプロンプトの下書き
├── security-scanning/  # 構成まで含めたセキュリティ検査（IaC・依存・鍵・CI の OSS）
├── spec-to-e2e/        # デザイン・仕様から機能ごとのまとめと E2E シナリオを作る仕組み（Figma・Confluence・Claude Code）
├── testing/            # テストの考え方・E2E・CI（AI エージェント時代）
├── upstream-prototyping/  # AI 時代の上流工程とプロトタイプ（事例・得意先との会議・案）
├── wearable-ai/        # G2 とウォッチから AI と会話を続ける（公式の対応・個人開発の事例・おすすめ）
├── web-security/       # Web セキュリティ・認証の基礎
└── windows/            # Windows の設定・運用メモ
```

## ドキュメント一覧

### ai-agent-permissions/ — AI エージェントの権限と隔離

影響の範囲を区切った環境を用意し、その中では AI に自由に任せるための、仕組みの比較と設定例。
事実（`facts/`）と考察（`design/`）を分けている。
入口は [ai-agent-permissions/README.md](ai-agent-permissions/README.md)、出典は [references.md](ai-agent-permissions/references.md)。

- [facts/cloud-boundaries.md](ai-agent-permissions/facts/cloud-boundaries.md): 事実: 専用のサブスクリプション・Policy・SCP・予算・資格情報の寿命
- [facts/github-protection.md](ai-agent-permissions/facts/github-protection.md): 事実: ruleset・必須の検査・environment で止まるものと穴
- [facts/local-emulators.md](ai-agent-permissions/facts/local-emulators.md): 事実: Azurite などのエミュレーターと、本物との違い
- [facts/copilot.md](ai-agent-permissions/facts/copilot.md): 事実: Copilot のサンドボックス・ファイアウォール・管理設定
- [facts/claude-code.md](ai-agent-permissions/facts/claude-code.md): 事実: Claude Code の権限・サンドボックス・フック・管理設定
- [facts/isolation.md](ai-agent-permissions/facts/isolation.md): 事実: コンテナ・VM・Dev Container・通信の制限
- [facts/cli-credentials.md](ai-agent-permissions/facts/cli-credentials.md): 事実: Azure・AWS・Google Cloud・GitHub の権限と監査ログ
- [facts/figma.md](ai-agent-permissions/facts/figma.md): 事実: Figma の MCP・席・権限・トークン・agent・プラグインの制限
- [design/comparison.md](ai-agent-permissions/design/comparison.md): 考察: 仕組みの比較と、作業ごとの選び方
- [design/recommended-setup.md](ai-agent-permissions/design/recommended-setup.md): 考察: 区切った環境の段階・設定例・厳しいチーム向けの形
- [design/github-guardrails.md](ai-agent-permissions/design/github-guardrails.md): 考察: ブランチの保護・必須の検査・CI/CD だけの反映の設定例
- [design/cloud-sandbox.md](ai-agent-permissions/design/cloud-sandbox.md): 考察: AI 専用のクラウド環境の作り方（Bicep・自動の削除・SCP）
- [design/extra-restrictions.md](ai-agent-permissions/design/extra-restrictions.md): 考察: 読み取り専用の ID・フック・組織の設定を足す場面と限界
- [design/figma-sandbox.md](ai-agent-permissions/design/figma-sandbox.md): 考察: Figma を下書き・専用フォルダー・ブランチで区切る方法
- [design/rollout.md](ai-agent-permissions/design/rollout.md): 考察: 導入の段階・配り方・個人と会社の違い

### ai-coding-practices/ — トークンを節約しつつ精度を保つ使い方

GitHub Copilot と Claude Code の使い方の変化を月ごとに並べ、今のおすすめをまとめたもの。
事実（`facts/`）と考察（`design/`）を分けている。
入口は [ai-coding-practices/README.md](ai-coding-practices/README.md)、出典は [references.md](ai-coding-practices/references.md)。

- [design/best-practices-claude-code.md](ai-coding-practices/design/best-practices-claude-code.md): 考察: Claude Code の今のおすすめと、やめてよい助言
- [design/best-practices-copilot.md](ai-coding-practices/design/best-practices-copilot.md): 考察: Copilot の今のおすすめと、やめてよい助言
- [facts/timeline-overview.md](ai-coding-practices/facts/timeline-overview.md): 事実: 2 つのツールを並べた、月ごとの早見表
- [facts/timeline-claude-code.md](ai-coding-practices/facts/timeline-claude-code.md): 事実: Claude Code の月ごとの年表
- [facts/timeline-copilot.md](ai-coding-practices/facts/timeline-copilot.md): 事実: GitHub Copilot の月ごとの年表

### ai-era-security/ — AI の時代のセキュリティ対策

ゼロトラストのような基本とは別に、AI の広がりで注目され始めた対策。
事実（`facts/`）と考察（`design/`）を分けている。
入口は [ai-era-security/README.md](ai-era-security/README.md)、出典は [references.md](ai-era-security/references.md)。

- [facts/agent-and-llm-app-defense.md](ai-era-security/facts/agent-and-llm-app-defense.md): 事実: OWASP の LLM と Agentic の Top 10・Rule of Two・MCP の手引き・NHI と Entra Agent ID
- [facts/ai-powered-attacks.md](ai-era-security/facts/ai-powered-attacks.md): 事実: AI エージェントによる攻撃・ディープフェイク・パッケージの幻覚
- [facts/ai-for-defense.md](ai-era-security/facts/ai-for-defense.md): 事実: AI の SOC・AI で穴を探す・AI 向けのおとり・モデルの署名と ML-BOM・C2PA
- [design/priorities.md](ai-era-security/design/priorities.md): 考察: 対策ごとの成熟度と使いどころ・始める順番

### ai-handoff/ — AI どうしの共通メモの置き場

Claude Duet・Muse・Gemini のように、会社の違う AI がメモで仕事を引き継ぐ方法の調べ物。
事実（`facts/`）と考察（`design/`）を分けている。
入口は [ai-handoff/README.md](ai-handoff/README.md)。

- [facts/ai-access.md](ai-handoff/facts/ai-access.md): 事実: 各 AI がドライブのファイルを読み書きできる範囲
- [facts/storage-options.md](ai-handoff/facts/storage-options.md): 事実: 置き場の候補の比較（ドライブ・Obsidian・Notion・GitHub・Keep）
- [design/recommendation.md](ai-handoff/design/recommendation.md): 考察: おすすめと試す手順・個人のメモ・Obsidian の構成
- [design/handoff-format.md](ai-handoff/design/handoff-format.md): 考察: 引き継ぎメモの型・AI への指示・AI が増えたとき

### ai-use-cases/ — 生成 AI の活用事例

- [生成AIユースケース.md](ai-use-cases/生成AIユースケース.md): GitHub Copilot Agent による Dependabot 対応の自動化の記録

### aws/ — AWS での実装

- [cognito-spa-auth.md](aws/cognito-spa-auth.md): Cognito を使う SPA（S3 ＋ CloudFront）のトークンの扱いと構成の選び方。
  扱う内容: Cognito と CloudFront の前提知識・構成ごとのメリットとデメリット・ログイン状態の保持
- [bff-and-alb-auth.md](aws/bff-and-alb-auth.md): Cognito ＋ SPA で BFF・ALB を使う。
  扱う内容: Lambda の BFF・API サーバーが BFF を兼ねる形・ALB の Cognito 認証・CloudFront で同じオリジンにするときの注意点

### azure/ — Azure での実装

- [easy-auth-token-relay.md](azure/easy-auth-token-relay.md): App Service の Easy Auth と nginx でトークンを中継する。
  扱う内容: トークンの扱い方の案の比較・nginx の設定・同じイメージで複数環境・`/.auth/me` を Front Door で遮断
- [internal-spa-platform-auth.md](azure/internal-spa-platform-auth.md): 社内共通 UI ライブラリへの認証の組み込み（Easy Auth ＋ APIM ＋ AKS・アプリ登録の設計・APIM ポリシー・Vue と Axios のライブラリ・移行手順）

### cloud-antipatterns/ — クラウド開発のアンチパターン

クラウドで作る・動かすときにやりがちで、あとで困るやり方を、AWS と Azure の公式ドキュメントから観点ごとに並べた。
事実（`facts/`）と考察（`design/`）を分けている。
入口は [cloud-antipatterns/README.md](cloud-antipatterns/README.md)、出典は [references.md](cloud-antipatterns/references.md)。

- [facts/architecture.md](cloud-antipatterns/facts/architecture.md): 事実: 設計・信頼性・性能（密結合・リトライの嵐・単一 AZ・Lambda・Azure の性能の 10 個）
- [facts/cost.md](cloud-antipatterns/facts/cost.md): 事実: コスト（タグ・持ち主のいないリソース・大きさと料金モデル・削りすぎ）
- [facts/security-iam.md](cloud-antipatterns/facts/security-iam.md): 事実: セキュリティと IAM（責任共有・特権・権限・秘密・ネットワーク・公開・ログ）
- [facts/operations.md](cloud-antipatterns/facts/operations.md): 事実: 運用と監視（アラーム・監視の抜け・ログ・SLO・訓練・変更の管理）
- [facts/iac-cicd.md](cloud-antipatterns/facts/iac-cicd.md): 事実: IaC と CI/CD（手での変更とドリフト・手でのデプロイ・段階的な公開・ガードレール）
- [facts/data.md](cloud-antipatterns/facts/data.md): 事実: データ（1 つのストア・DB の共有・バックアップと復元・RTO と RPO・DR）
- [facts/multicloud-lockin.md](cloud-antipatterns/facts/multicloud-lockin.md): 事実: マルチクラウドとロックイン（CAF・第三者の記事）
- [design/causes-and-avoidance.md](cloud-antipatterns/design/causes-and-avoidance.md): 考察: 起きる理由の 7 つの型・避ける順番・資料どうしの違い
- [design/review-checklist.md](cloud-antipatterns/design/review-checklist.md): 考察: 時期ごとのチェックリストと AWS・Azure の対応

### coding-ai/ — AI コーディングツール・モデル

- [models-overview.md](coding-ai/models-overview.md): GitHub Copilot 対応 AI モデル一覧（全モデル横断比較・AI Credits の課金・提供が終わったモデル）
- [models-anthropic-claude.md](coding-ai/models-anthropic-claude.md): Anthropic Claude モデル比較（Fable / Opus / Sonnet / Haiku）
- [models-openai-gpt.md](coding-ai/models-openai-gpt.md): OpenAI GPT モデル比較（GPT-6 世代の Astra / Sol / Terra / Luna）
- [models-google-gemini.md](coding-ai/models-google-gemini.md): Google Gemini モデル比較（Gemini 4 世代と 3.8 Flash）
- [ai-coding-tools-comparison.md](coding-ai/ai-coding-tools-comparison.md): AI コーディングツール比較（Copilot / Grok Build（旧 Cursor） / Claude Code / Antigravity）
- [ai-review-auto-merge.md](coding-ai/ai-review-auto-merge.md): 別の AI のレビューで PR を自動マージする手段の比較（料金・承認・規約）
- [github-copilot-harness.md](coding-ai/github-copilot-harness.md): VS Code の Copilot ハーネス調査（Local と Copilot の違い・組み込み GitHub MCP・セキュリティ）

### cross-tool-knowledge/ — ツールをまたいだ情報の見つけやすさ

Confluence・FigJam・Figma・GitHub／GitLab・Jira を使い分けたまま、散らばった情報を見つけやすくする方法。
事実（`facts/`）と考察（`design/`）を分けている。
入口は [cross-tool-knowledge/README.md](cross-tool-knowledge/README.md)、出典は [references.md](cross-tool-knowledge/references.md)。

- [design/solutions.md](cross-tool-knowledge/design/solutions.md): 考察: 解決策の一覧（「見つからない」の 4 種類・30 の案・選ぶ軸・落とし穴）
- [design/getting-started.md](cross-tool-knowledge/design/getting-started.md): 考察: 始め方（進める順番・正の置き場所の表・Jira キーの約束・玄関ページ・リンク欠損率・週次ダイジェスト）
- [facts/problem-and-cases.md](cross-tool-knowledge/facts/problem-and-cases.md): 事実: 問題の大きさ・置き場所の方針の例・国内の事例
- [facts/search-and-ai.md](cross-tool-knowledge/facts/search-and-ai.md): 事実: 横断検索・業務 AI・公式の MCP サーバー・ナレッジグラフ
- [facts/linking-and-sync.md](cross-tool-knowledge/facts/linking-and-sync.md): 事実: Jira × GitLab・Figma for Jira・両方向の同期・議事録と ADR・個人の入口
- [facts/portals-and-analytics.md](cross-tool-knowledge/facts/portals-and-analytics.md): 事実: 開発者ポータル・データ分析・開発生産性の SaaS
- [references.md](cross-tool-knowledge/references.md): 参考文献

### cyber-deception/ — サイバーデセプション

おとり（ハニーポット・ハニートークン・おとりのアカウント）で侵入を早く見つける守り方。
事実（`facts/`）と考察（`design/`）を分けている。
入口は [cyber-deception/README.md](cyber-deception/README.md)、出典は [references.md](cyber-deception/references.md)。

- [facts/overview.md](cyber-deception/facts/overview.md): 事実: 定義（NIST・MITRE Engage）・おとりの種類・長所と限界
- [facts/tools.md](cyber-deception/facts/tools.md): 事実: OSS（OpenCanary・T-Pot・Canarytokens・Beelzebub・Galah）と商用製品
- [design/adoption-and-lab.md](cyber-deception/design/adoption-and-lab.md): 考察: 入れる順番・運用・注意すること・自分のラボで試す手順

### dashboard-oss/ — 情報を俯瞰するダッシュボード

- [comparison.md](dashboard-oss/comparison.md): Metabase・Superset・Grafana・Evidence・Observable Framework・Glance・Homepage・Backstage の比較と、個人のリポジトリに使うときの考え

### defense-in-depth/ — 多層防御

守りを何層も重ね、1 つが破られても次で止める考え方と、ゼロトラストとの関係。
事実（`facts/`）と考察（`design/`）を分けている。
入口は [defense-in-depth/README.md](defense-in-depth/README.md)、出典は [references.md](defense-in-depth/references.md)。

- [facts/definition-and-layers.md](defense-in-depth/facts/definition-and-layers.md): 事実: 定義（NIST・OWASP）・由来（DoD）・層の分け方（Microsoft・CISA）・多様性・スイスチーズモデル
- [facts/zero-trust.md](defense-in-depth/facts/zero-trust.md): 事実: ゼロトラストの定義と原則（NIST SP 800-207・NSA・CISA）と境界型の扱い
- [design/applying.md](defense-in-depth/design/applying.md): 考察: ゼロトラストとの関係・よくある誤解・SPA と Azure での層の並べ方・新しい対策の位置

### dev-environments/ — チームでそろえる開発環境

Dev Container の負荷を下げつつ、チームの環境をそろえる道具の比較と、おすすめの構成。
事実（`facts/`）と考察（`design/`）を分けている。
入口は [dev-environments/README.md](dev-environments/README.md)、出典は [references.md](dev-environments/references.md)。

- [facts/container-runtimes.md](dev-environments/facts/container-runtimes.md): 事実: Docker Desktop・Podman・Rancher Desktop・WSL のコンテナ機能
- [facts/local-tools.md](dev-environments/facts/local-tools.md): 事実: mise・asdf・devbox・devenv・Flox・Nix flakes
- [facts/cloud-and-devpod.md](dev-environments/facts/cloud-and-devpod.md): 事実: Codespaces・Dev Box の終了・Coder・DevPod の現状
- [facts/security-and-network.md](dev-environments/facts/security-and-network.md): 事実: テレメトリ・出どころ・管理者権限・通信の制限
- [design/comparison.md](dev-environments/design/comparison.md): 考察: 観点ごとの比較
- [design/recommended-setup.md](dev-environments/design/recommended-setup.md): 考察: おすすめの構成・ひな形・段階的な移行

### eeg-wearable/ — 脳波で操作する自作デバイス

ニット帽に電極を入れ、脳波などで G2 やモニターを直感的に操作する自作デバイスの調べ物。
研究者役の 3 日間の討論で、作って学ぶことを主な目的にし、最初の試作を眼電位 1ch にすると決めた。
事実（`facts/`）と考察（`design/`）を分けている。
入口は [eeg-wearable/README.md](eeg-wearable/README.md)、出典は [references.md](eeg-wearable/references.md)。

- [facts/hardware-and-prices.md](eeg-wearable/facts/hardware-and-prices.md): 事実: 機材の仕様と価格（Muse・OpenBCI・PiEEG・BioAmp・G2 と Even Hub の SDK）
- [facts/import-and-radio-law.md](eeg-wearable/facts/import-and-radio-law.md): 事実: 輸入・電波法・医療機器（関税と消費税・技適の特例制度・薬機法）
- [facts/signals-and-accuracy.md](eeg-wearable/facts/signals-and-accuracy.md): 事実: 信号の種類と精度（SSVEP の乾式電極・運動想像の向き不向き）
- [facts/spellers.md](eeg-wearable/facts/spellers.md): 事実: 脳波で文字を打つ方式と速さ（SSVEP・c-VEP・P300・スキャン・予測変換・点滅の注意）
- [conclusion.md](eeg-wearable/conclusion.md): 3 日間の討論の最終結論（目的・操作の形・最初の試作・費用・マイルストーン）
- [debate/README.md](eeg-wearable/debate/README.md): 討論: 研究者役の討論（役・今の結論・決着していない点）
- [debate/round-01.md](eeg-wearable/debate/round-01.md): 討論: ラウンド 1（文字入力をやめるか・脳波の役目・試作の段階）
- [debate/round-02.md](eeg-wearable/debate/round-02.md): 討論: ラウンド 2（目的を先に決める・手首の筋電・声・作って学ぶ）
- [debate/round-03.md](eeg-wearable/debate/round-03.md): 討論: ラウンド 3（記録・評価・部品表・承認・日本語の声）
- [debate/round-04.md](eeg-wearable/debate/round-04.md): 討論: ラウンド 4（在宅を前提に、声・待ち窓への移動・体の負担を見直す）
- [debate/round-05.md](eeg-wearable/debate/round-05.md): 討論: ラウンド 5（元の動機に立ち返る・自作を毎日使う形に・G2 の画面）
- [debate/round-06.md](eeg-wearable/debate/round-06.md): 討論: ラウンド 6（訂正を受けて目的を組み直す・眼電位の目配せと誤りの気づき）
- [debate/round-07.md](eeg-wearable/debate/round-07.md): 討論: ラウンド 7（自作でしかできない操作は残るか・G2 の頭の動きと眼電位・時機）
- [debate/round-08.md](eeg-wearable/debate/round-08.md): 討論: ラウンド 8（主な目的を作って学ぶに・自作の段と費用・脳波の置き場所）
- [debate/round-09.md](eeg-wearable/debate/round-09.md): 討論: ラウンド 9（最初の試作と E の基準）
- [design/build-options.md](eeg-wearable/design/build-options.md): 考察: 作り方の選択肢と費用（方式・機材・電極の置き方・本人専用の学習）
- [design/roadmap.md](eeg-wearable/design/roadmap.md): 考察: キー入力までの道のり（7 つの段階・較正・予測変換・G2 での確かめ方）
- [design/safety.md](eeg-wearable/design/safety.md): 考察: 安全面（電源と絶縁・点滅・電池・電極と肌・帽子）

### figma/ — Figma（プラン・製品・AI・プロトタイプ）

Figma でプロトタイプを作ることを考えるための下調べ。
今は事実（`facts/`）だけを置いている。
入口は [figma/README.md](figma/README.md)、出典は [references.md](figma/references.md)。

- [facts/plans-and-pricing.md](figma/facts/plans-and-pricing.md): 事実: プランと料金（席の種類・米ドルの料金・円での支払い・2025-03 の改定・Starter の制限・プランの違い・Education）
- [facts/products.md](figma/facts/products.md): 事実: 製品（Design・FigJam・Dev Mode・Slides・Make・Sites・Draw・Buzz・Motion・Specs・Weave・code layers・発表の時期）
- [facts/ai-tools.md](figma/facts/ai-tools.md): 事実: AI 機能とクレジット（席ごとの量・追加購入・機能ごとの消費量・Figma の agent・MCP サーバーの回数の上限）
- [facts/prototyping.md](figma/facts/prototyping.md): 事実: プロトタイプの機能（きっかけと動作・変数と条件分岐・見せ方・共有とパスワード・Make のプロトタイプ・プランごとの制約）
- [references.md](figma/references.md): 参考文献

### gemini-customization/ — Gemini アプリのカスタマイズ

事実（`facts/`）と考察（`design/`）を分けている。
入口は [gemini-customization/README.md](gemini-customization/README.md)。

- [facts/app-personalization.md](gemini-customization/facts/app-personalization.md): 事実: アプリのカスタマイズ機能（Gemini への指示・メモリー・スキル・Gems の廃止・Live・末尾の提案）
- [facts/models-and-prompting.md](gemini-customization/facts/models-and-prompting.md): 事実: アプリで選べるモデル・利用上限・公式の書き方の指針（Gemini 3・4）
- [design/layering.md](gemini-customization/design/layering.md): 考察: どの層で何を直すか（困りごとと層の対応・指示とスキルの分け方・調整の回し方）

### languages-and-frameworks/ — 言語とフレームワークの動向

2026 年 12 月の時点の、言語とフレームワークの流行り・処理速度・現場や国ごとの違い。
新しく公開された Rattle、Go と Rust、フロントエンドの「脱仮想 DOM」を中心にした。
事実（`facts/`）と考察（`design/`）を分けている。
入口は [languages-and-frameworks/README.md](languages-and-frameworks/README.md)、出典は [references.md](languages-and-frameworks/references.md)。

- [facts/rattle.md](languages-and-frameworks/facts/rattle.md): 事実: Rattle（Anthropic の検証つき言語）の中身・検証の流れ・既知の穴
- [facts/popularity.md](languages-and-frameworks/facts/popularity.md): 事実: 人気の指標（TIOBE・Stack Overflow・Octoverse・State of JS・paiza）
- [facts/language-updates.md](languages-and-frameworks/facts/language-updates.md): 事実: 言語ごとの 2026 年の動き（Go・Rust・TypeScript 7・Python・Java）
- [facts/performance.md](languages-and-frameworks/facts/performance.md): 事実: 処理速度（Benchmarks Game の比較と条件）
- [facts/domains.md](languages-and-frameworks/facts/domains.md): 事実: 現場ごとの言語と職種ごとの年収
- [facts/regions.md](languages-and-frameworks/facts/regions.md): 事実: 国ごとの開発者の数・中国と日本・年収
- [facts/frontend.md](languages-and-frameworks/facts/frontend.md): 事実: React・Vue Vapor・Svelte・Solid・Angular とシグナル
- [design/outlook.md](languages-and-frameworks/design/outlook.md): 考察: Go と Rust・現場ごとの選び方・脱仮想 DOM の行方・Rattle の意味

### open-knowledge-format/ — Open Knowledge Format（OKF）

Google Cloud 発の、AI エージェントと人の両方が読むための知識の書き方（Markdown ＋ YAML の frontmatter）。
仕様・経緯・評価と、この `notes/` に取り入れるべきかを考えた。
事実（`facts/`）と考察（`design/`）を分けている。
入口は [open-knowledge-format/README.md](open-knowledge-format/README.md)、出典は [references.md](open-knowledge-format/references.md)。

- [facts/spec.md](open-knowledge-format/facts/spec.md): 事実: 仕様 v0.3（バンドルの形・frontmatter・出どころと信頼と鮮度・リンク・版）
- [facts/ecosystem.md](open-knowledge-format/facts/ecosystem.md): 事実: 経緯・LLM Wiki・公式と第三者の道具・外からの評価・ほかの仕組みとの関係
- [design/adoption.md](open-knowledge-format/design/adoption.md): 考察: ナレッジ集に取り入れるか（メリットとデメリット・軽い frontmatter の案・試し方）

### passkeys/ — パスキーとパスワード（ログイン方式の違い）

パスワード・ワンタイムコード・パスキーの違いと、「数字の PIN は桁が少なくて弱いのでは？」への答え。
事実（`facts/`）と考察（`design/`）を分けている。
入口は [passkeys/README.md](passkeys/README.md)。

- [design/pin-and-choices.md](passkeys/design/pin-and-choices.md): 考察: 数字の PIN は弱いのか（「数字の PIN」3 種類・桁数の計算・攻撃者に必要なもの・方式の強さの並び・おすすめの設定・サービスを作る側の注意）
- [facts/mechanisms.md](passkeys/facts/mechanisms.md): 事実: ログイン方式の仕組み（パスワード・ワンタイムコード・パスキー・Windows Hello の PIN・同期と端末固定・NIST SP 800-63B-4）
- [facts/recent-events.md](passkeys/facts/recent-events.md): 事実: 最近の出来事（証券口座の乗っ取りの件数・証券業界での必須化・Google と Apple のアカウント経由の悪用・Windows Hello の PIN の総当たりの研究）

### pentest-oss/ — ペネトレーションテストの OSS

自分のアプリの穴を手を動かして探す練習のための、道具と練習用アプリの下調べ。
事実（`facts/`）と考察（`design/`）を分けている。
入口は [pentest-oss/README.md](pentest-oss/README.md)、手元で動かすラボは [lab/pentest-lab](../lab/pentest-lab/README.md)。

- [facts/tools.md](pentest-oss/facts/tools.md): 事実: ZAP・Nuclei・Nikto・sqlmap・ffuf・Nmap・練習用アプリ・AI のエージェントの役割・ライセンス・版
- [design/learning-path.md](pentest-oss/design/learning-path.md): 考察: 向けてよい相手・学ぶ順・仕事の脆弱性対応への生かし方

### prompt/ — プロンプトの下書き

- [AppService_アクセストークン.md](prompt/AppService_アクセストークン.md): App Service（Easy Auth）のトークンを API Management で検証する Vue アプリを、`lab/` に作らせるプロンプト
- [デザインシステム.md](prompt/デザインシステム.md): （未記入）

### security-scanning/ — 構成まで含めたセキュリティ検査

依存・コンテナ・IaC・クラウドの設定・鍵・CI の設定を検査する OSS の比較と選び方。
事実（`facts/`）と考察（`design/`）を分けている。
入口は [security-scanning/README.md](security-scanning/README.md)、動かせる形は [lab/config-scan](../lab/config-scan/README.md)。

- [facts/tools.md](security-scanning/facts/tools.md): 事実: 道具ごとのライセンス・版・見るものの表（Trivy・Checkov・KICS・Semgrep・OSV-Scanner・gitleaks・zizmor・Prowler など）
- [facts/supply-chain-incidents.md](security-scanning/facts/supply-chain-incidents.md): 事実: 2026 年に検査の道具が乗っ取られた事件（Trivy・KICS）
- [design/minimal-set.md](security-scanning/design/minimal-set.md): 考察: 一人で使う最小の組み合わせ・入れる順番・道具そのものを守る

### spec-to-e2e/ — デザイン・仕様から機能ごとのまとめと E2E シナリオを作る

Figma・FigJam・Confluence のデザイン・仕様・設計を AI エージェントで機能ごとにまとめ、コードに依存しない E2E のシナリオを作る仕組みの作り方。
事実（`facts/`）と考察（`design/`）を分けている。
入口は [spec-to-e2e/README.md](spec-to-e2e/README.md)、出典は [references.md](spec-to-e2e/references.md)。

- [design/approaches-and-roadmap.md](spec-to-e2e/design/approaches-and-roadmap.md): 考察: まとめ方の比較（置き場所・単位・形・組み方・回し方）とおすすめの進め方
- [design/feature-brief-agent.md](spec-to-e2e/design/feature-brief-agent.md): 考察: 機能ごとのまとめを作る仕組み（台帳・出典・読む役と確かめる役・作り直し）
- [design/scenario-agent.md](spec-to-e2e/design/scenario-agent.md): 考察: コードに依存しない E2E シナリオを作る仕組み（宣言的な Gherkin・ステップの辞書・検査と承認）
- [design/starter-kit.md](spec-to-e2e/design/starter-kit.md): 考察: 最初に置くファイル一式（エージェント・スキル・フック・検査のスクリプト・CI）
- [design/zozo-reuse.md](spec-to-e2e/design/zozo-reuse.md): 考察: ZOZO の UI 差分検知から流用できる点・できない点
- [facts/figma-confluence-access.md](spec-to-e2e/facts/figma-confluence-access.md): 事実: Figma・FigJam・Confluence から読む手段（MCP・REST API・webhook・CQL）
- [facts/claude-code-parts.md](spec-to-e2e/facts/claude-code-parts.md): 事実: Claude Code の部品（サブエージェント・スキル・MCP・ヘッドレス・CI）とエージェントの組み方
- [facts/scenario-formats.md](spec-to-e2e/facts/scenario-formats.md): 事実: シナリオの書き方の形式（Gherkin・宣言的な書き方・Playwright の計画）
- [facts/zozo-ui-diff-case.md](spec-to-e2e/facts/zozo-ui-diff-case.md): 事実: ZOZO の Figma を正解にした UI 差分検知
- [references.md](spec-to-e2e/references.md): 参考文献

### testing/ — テスト（AI エージェント時代のテスト設計）

事実（`facts/`）と考察（`design/`）を分けている。
入口は [testing/README.md](testing/README.md)。

- [design/e2e-playbook.md](testing/design/e2e-playbook.md): 考察: E2E テストの進め方（分け方・書き方・シナリオの持ち方・データ・作るもの・費用・段階）
- [design/contract-testing.md](testing/design/contract-testing.md): 考察: 契約テストの進め方（OpenAPI を契約にして、設計の差分・画面のモック・API の応答を照らす）
- [design/signup-e2e-on-aws.md](testing/design/signup-e2e-on-aws.md): 考察: 会員登録の E2E を実際の AWS で通す（SES の受信・SMS のコードを受け取る案とチェックリスト・片付け）
- [design/e2e-scope.md](testing/design/e2e-scope.md): 考察: AI 開発時代の E2E の範囲（何を E2E にし、何をユニットテストに任せるか・「主要な動線」の判断基準）
- [design/test-strategy.md](testing/design/test-strategy.md): 考察: AI エージェント時代のテスト設計（期待値を誰が決め、何で守るか・層ごとの役割・E2E をどこまで増やすか）
- [design/ci-pipeline.md](testing/design/ci-pipeline.md): 考察: CI とテスト環境の設計（6 段階・Compose / Testcontainers / エミュレーター / クラウドの選び方・テストの完全性の検査）
- [design/auth-test-design.md](testing/design/auth-test-design.md): 考察: 認証・認可のテスト設計（Cognito・Entra ID・Easy Auth・ALB・BFF）
- [design/signup-onboarding-email-tests.md](testing/design/signup-onboarding-email-tests.md): 考察: 会員登録・初期設定・メールのテスト設計（受信箱の選び方・確認コードの通し方・使い捨てのユーザー）
- [design/memory-token-e2e.md](testing/design/memory-token-e2e.md): 考察: トークンをメモリに置く SPA の E2E（フィクスチャでのログイン・使い捨てのユーザー・CI の権限）
- [design/test-state-and-cleanup.md](testing/design/test-state-and-cleanup.md): 考察: E2E の状態づくりと後片付け（runner に管理用 API を持たせない案の比較・DB の片付け）
- [design/scenario-workflow.md](testing/design/scenario-workflow.md): 考察: シナリオの作り方（Example Mapping・Figma の遷移と状態から）
- [design/reviewing-ai-tests.md](testing/design/reviewing-ai-tests.md): 考察: AI が書いたテストのレビュー
- [design/agent-instructions.md](testing/design/agent-instructions.md): 考察: エージェントへの指示とガードレール（Claude Code の例）
- [design/team-and-enterprise-review.md](testing/design/team-and-enterprise-review.md): 考察: チーム開発・企業での開発の視点（テストはチームが持つ・スプリントレビューと完了の定義・社内の制約・セキュリティ・非機能）
- [design/split-repos-e2e.md](testing/design/split-repos-e2e.md): 考察: FE と BE のリポジトリが分かれているときの E2E（契約・モック・フラグ・統合環境）
- [design/cost-and-cognitive-load.md](testing/design/cost-and-cognitive-load.md): 考察: コスト・学習・保守・認知負荷から見たテスト設計（ランナー代の試算・保守と認知負荷の下げ方）
- [design/templates.md](testing/design/templates.md): 考察: テンプレート集（テスト方針・受け入れ基準・PR・バグ）
- [facts/classic-test-strategies.md](testing/facts/classic-test-strategies.md): 事実: 従来のテスト戦略（ピラミッド・トロフィー・ハニカムなど）
- [facts/ai-agent-era-testing.md](testing/facts/ai-agent-era-testing.md): 事実: AI エージェント時代のテスト（発言・調査・ツールの動き）
- [facts/e2e-tools-and-architectures.md](testing/facts/e2e-tools-and-architectures.md): 事実: E2E の実装方法とアーキテクチャごとの勧め
- [facts/e2e-authentication.md](testing/facts/e2e-authentication.md): 事実: 認証・認可のある E2E
- [facts/test-environments.md](testing/facts/test-environments.md): 事実: テスト環境の選択肢
- [facts/test-quality-techniques.md](testing/facts/test-quality-techniques.md): 事実: テストの品質を測る技法
- [facts/aws-signup-e2e-services.md](testing/facts/aws-signup-e2e-services.md): 事実: 会員登録の E2E に使う AWS の部品（Cognito のトリガー・SES の受信・AWS Emulator・料金）
- [facts/signup-and-email-testing.md](testing/facts/signup-and-email-testing.md): 事実: 会員登録・初期設定・メールのテスト（Mailpit・SES・Cognito・CAPTCHA のテスト用キー）
- [facts/test-state-and-cleanup.md](testing/facts/test-state-and-cleanup.md): 事実: E2E の状態づくりと後片付け（予約済みのドメイン・管理用 API を使わない操作・夜のジョブ・DB の片付け）
- [facts/scenario-sources.md](testing/facts/scenario-sources.md): 事実: シナリオの材料（技法・Figma・AI のツール）
- [facts/costs-and-human-factors.md](testing/facts/costs-and-human-factors.md): 事実: テストのコストと人の側面（CI の料金・保守・flaky・認知負荷・学習）
- [facts/contract-testing-tools.md](testing/facts/contract-testing-tools.md): 事実: 契約テストの定義と道具（Pact・oasdiff・Orval・MSW・openapi_first・Schemathesis）
- [facts/split-repositories.md](testing/facts/split-repositories.md): 事実: リポジトリが分かれているときに使える仕組み（契約テスト・モック・フラグ・互換性・CI の連携）
- [facts/team-and-enterprise.md](testing/facts/team-and-enterprise.md): 事実: チーム・企業での開発に関わる条件（ライセンス・ネットワーク・セキュリティ・規制・スクラム）
- [facts/glossary.md](testing/facts/glossary.md): 用語集

### upstream-prototyping/ — AI 時代の上流工程とプロトタイプ

要件定義・デザイン・プロトタイプを AI で速くする事例と、デザイナーのデザインを AI で動くプロトタイプにして得意先との会議で使う案。
事実（`facts/`）と考察（`design/`）を分けている。
入口は [upstream-prototyping/README.md](upstream-prototyping/README.md)、出典は [references.md](upstream-prototyping/references.md)。

- [design/ideas.md](upstream-prototyping/design/ideas.md): 考察: できることの案 50 個（作り方・文脈の渡し方・会議での使い方・見せ方と共有・AI の制約への対応・運用の仕組み）
- [design/by-environment.md](upstream-prototyping/design/by-environment.md): 考察: 使える道具（Figma だけ〜自作の道具）と共有のルール（URL・ファイル・画面共有）ごとの進め方
- [design/in-house-vs-figma.md](upstream-prototyping/design/in-house-vs-figma.md): 考察: Figma で作るか、自作のプロトタイプの道具を持つか（比較・8 つの問い・進め方）
- [design/choosing-by-company.md](upstream-prototyping/design/choosing-by-company.md): 考察: 会社の条件ごとの選び方（6 つの問い・見せ方の決め方・会社の型 9 つ・始め方・落とし穴）
- [facts/company-cases.md](upstream-prototyping/facts/company-cases.md): 事実: 事例（メルカリ・DeNA・LINE ヤフー・NTT データ・Goodpatch・AI-DLC・Shopify・Figma・Uber・Atlassian・Anthropic など）
- [facts/in-house-tools.md](upstream-prototyping/facts/in-house-tools.md): 事実: 自作のプロトタイプの環境（Reddit・Zalando・GOV.UK）と Make kit
- [facts/tools-and-context.md](upstream-prototyping/facts/tools-and-context.md): 事実: 道具・文脈の渡し方（Figma MCP・Code Connect・Code to Canvas・Storybook MCP）・共有と管理の仕組み
- [references.md](upstream-prototyping/references.md): 参考文献

### wearable-ai/ — G2 とウォッチから AI と会話を続ける

Even G2 と Pixel Watch から、スマホや PC と同じ AI の会話を続ける方法の調べ物。
事実（`facts/`）と考察（`design/`）を分けている。
入口は [wearable-ai/README.md](wearable-ai/README.md)。

- [facts/official-support.md](wearable-ai/facts/official-support.md): 事実: 公式の対応と料金（Claude・Muse・Gemini・ChatGPT・規約）
- [facts/personal-projects.md](wearable-ai/facts/personal-projects.md): 事実: 個人開発の事例（会話の共有のしかた・声の入力・中継サーバーの有無）
- [facts/even-ai-trigger.md](wearable-ai/facts/even-ai-trigger.md): 事実: Even AI を外から起動できるか（公式の方法・SDK・事例）
- [design/recommendations.md](wearable-ai/design/recommendations.md): 考察: 条件に近い順のおすすめと、試す順番
- [design/watch-button.md](wearable-ai/design/watch-button.md): 考察: ウォッチから Even AI を呼ぶボタンの代わりと作り方

### web-security/ — Web セキュリティ・認証の基礎

- [oauth-oidc-basics.md](web-security/oauth-oidc-basics.md): 前提知識: OAuth 2.0 と OpenID Connect の基礎（トークンの種類・JWT の検証・認可コードフロー ＋ PKCE・公開クライアントと機密クライアント）
- [origin-cookie-cors-csrf.md](web-security/origin-cookie-cors-csrf.md): 前提知識: オリジンとサイト・クッキーが送られる条件・CORS・CSRF、BFF や API を同じオリジンに置く理由
- [xss.md](web-security/xss.md): XSS の種類・Vue / React でも起きる書き方・社内アプリでの経路・対策（エスケープ・リンター・CSP・依存の管理）
- [spa-token-storage.md](web-security/spa-token-storage.md): SPA のトークンの置き場所（localStorage と sessionStorage の違い・ログイン状態をどこまで保持するか・XSS 以外の漏れ方・IP 制限があるときのリスクの見積もり）
- [httponly-cookie.md](web-security/httponly-cookie.md): HttpOnly クッキーとは何か・使える場面と使えない場面・属性・CSRF
- [spa-auth-architecture.md](web-security/spa-auth-architecture.md): SPA の認証構成パターン（ブラウザで完結・トークン仲介型・BFF・S3 などの静的ホスティング・API を同じオリジンに置くか分けるか・Azure と AWS での対応）

### windows/ — Windows の設定・運用

- [keyboard-layout-per-device.md](windows/keyboard-layout-per-device.md): 内蔵キーボードと外付けキーボードで配列（JIS / US）を分ける方法
- [remote-access-with-tailscale.md](windows/remote-access-with-tailscale.md): 据え置き PC にスマホ・ノート PC から接続する。
  扱う内容: Tailscale・電源設定・Pro + RDP・Remote Control の常駐と通知・Windows Update の自動再起動の止め方・方式の比較
