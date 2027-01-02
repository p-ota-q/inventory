# inventory ドキュメント

<!-- github-only -->
> このファイルは、ドキュメントサイト（<https://p-ota-q.github.io/inventory/docs/>）のトップページの元です。
> 「やりたいことから探す」は手で書き、「最近の更新」と「分野から探す」はサイトを組み立てるときに自動で入ります（`site/docs/build.py`）。
<!-- /github-only -->

技術メモ・記事・検証の記録を、やりたいことや分野から探すためのページです。
言葉で探すときは、画面の上の検索（スマホでは右上の虫眼鏡）を使ってください。

## 状況から選ぶ

「こういうときは、この案・この文書」を、分野ごとに 1 枚の表にまとめています。
どれを読めばよいか迷ったら、[判断ガイド](../../guides/README.md)から始めてください。

[認証](../../guides/auth.md)・[セキュリティ](../../guides/security.md)・[クラウド](../../guides/cloud.md)・[テスト](../../guides/testing.md)・[デザイン](../../guides/design.md)・[AI ツール](../../guides/ai.md)・[情報の共有](../../guides/knowledge.md)・[開発環境](../../guides/dev-environment.md)・[言語](../../guides/languages.md)・[PC・デバイス](../../guides/devices.md)・[アプリと記事](../../guides/works.md)

## やりたいことから探す

### SPA にログインを付けたい

1. 基礎をつかむ: [OAuth 2.0 と OpenID Connect の基礎](../../notes/web-security/oauth-oidc-basics.md) → [オリジン・クッキー・CORS・CSRF](../../notes/web-security/origin-cookie-cors-csrf.md)
2. 形を決める: [SPA の認証構成パターン](../../notes/web-security/spa-auth-architecture.md)（ブラウザで完結・BFF・API を同じオリジンに置くか）
3. トークンの置き場所を決める: [SPA のトークンの置き場所](../../notes/web-security/spa-token-storage.md)・[HttpOnly クッキー](../../notes/web-security/httponly-cookie.md)
4. 作る
   - AWS: [Cognito を使う SPA](../../notes/aws/cognito-spa-auth.md) → [BFF・ALB を使う](../../notes/aws/bff-and-alb-auth.md)
   - Azure: [Easy Auth と nginx でトークンを中継する](../../notes/azure/easy-auth-token-relay.md)・[社内共通 UI ライブラリへの組み込み](../../notes/azure/internal-spa-platform-auth.md)・[検証プロジェクト](../../lab/AppService_AcceccToken/README.md)
5. 確かめる: [認証・認可のテスト設計](../../notes/testing/design/auth-test-design.md)

### Web アプリの安全性を見直したい

- [多層防御](../../notes/defense-in-depth/README.md) — 守りを何層も重ねる考え方と、ゼロトラストとの関係。[層の並べ方の例](../../notes/defense-in-depth/design/applying.md) もある
- [XSS（クロスサイトスクリプティング）](../../notes/web-security/xss.md) — Vue / React でも起きる書き方と対策
- [オリジン・クッキー・CORS・CSRF](../../notes/web-security/origin-cookie-cors-csrf.md)
- [SPA のトークンの置き場所](../../notes/web-security/spa-token-storage.md) — XSS 以外の漏れ方も含めて
- [セキュリティガイド](../../lab/AppService_AcceccToken/docs/security-guide.md)・[アクセストークンの扱い方の比較](../../lab/AppService_AcceccToken/docs/implementation-comparison.md)（Easy Auth の検証から）
- [構成まで含めたセキュリティ検査](../../notes/security-scanning/README.md) — IaC・依存・鍵・CI の設定を見る OSS の選び方と、[動かせる形](../../lab/config-scan/README.md)
- [ペネトレーションテストの OSS](../../notes/pentest-oss/README.md) — 手を動かして穴を探す練習。[手元だけで動くラボ](../../lab/pentest-lab/README.md) もある

### 侵入を早く見つけたい・AI の時代の対策を知りたい

- [サイバーデセプション](../../notes/cyber-deception/README.md) — ハニーポット・ハニートークンで侵入を見つける。[自分のラボで試す手順](../../notes/cyber-deception/design/adoption-and-lab.md) もある
- [AI の時代に注目されるセキュリティ対策](../../notes/ai-era-security/README.md) — AI エージェントの守り・エージェントの ID・AI を使った攻撃と守り

### AI にコードを書かせるときのテストを決めたい

1. 全体をつかむ: [AI エージェント時代のテスト設計](../../notes/testing/design/test-strategy.md)
2. 何を E2E にするか: [E2E の範囲](../../notes/testing/design/e2e-scope.md)
3. 回す: [AI が書いたテストのレビュー](../../notes/testing/design/reviewing-ai-tests.md)・[エージェントへの指示とガードレール](../../notes/testing/design/agent-instructions.md)
4. 始める: [テンプレート集](../../notes/testing/design/templates.md)

読む順番の全体は [テストのフォルダの入口](../../notes/testing/README.md) にあります。

### E2E テストを作りたい

- 進め方をまとめて決める: [E2E テストの進め方](../../notes/testing/design/e2e-playbook.md)（分け方・書き方・データ・作るもの・費用・段階。はじめに読む）
- 会員登録のメールと SMS を本物の AWS で通す: [会員登録の E2E](../../notes/testing/design/signup-e2e-on-aws.md)
- SMS のコードの受け取り方を選ぶ: [SMS の認証コードを E2E で受け取る](../../notes/testing/design/sms-code-e2e.md)（チェックリストつき）
- 道具を選ぶ: [E2E の実装方法とアーキテクチャごとの考え方](../../notes/testing/facts/e2e-tools-and-architectures.md)
- ログインが要る画面: [認証・認可のある E2E](../../notes/testing/facts/e2e-authentication.md)
- 会員登録やメール: [会員登録・初期設定・メールのテスト設計](../../notes/testing/design/signup-onboarding-email-tests.md)
- Cognito のメールのリンクを E2E で読む: [Cognito のメールのリンクを E2E で読む](../../notes/testing/design/cognito-email-link-e2e.md)（予約済みのドメインのまま・Runner に権限なし・パスキーにしたとき・SMS の認証コード）
- トークンをメモリだけに置く SPA: [トークンをメモリに置く SPA の E2E](../../notes/testing/design/memory-token-e2e.md)（フィクスチャでのログイン・使い捨てのユーザー・CI の権限）
- テストユーザーやデータの作り方と消し方: [E2E の状態づくりと後片付け](../../notes/testing/design/test-state-and-cleanup.md)（CI に管理用 API を持たせない案・DB の片付け）
- シナリオを日本語の Gherkin で書いて動かす: [gherkin-e2e](../../lab/typescript/gherkin-e2e/README.md)（playwright-bdd の見本。会員登録・ログイン・パスワードの再設定・予定の追加や絞り込み）
- CI で回す: [CI とテスト環境の設計](../../notes/testing/design/ci-pipeline.md)
- 画面と API のずれを E2E の前に見つける: [契約テストの進め方](../../notes/testing/design/contract-testing.md)（はじめての人向け。OpenAPI との照らし方・未実装の API・設計の変更）
- フロントとバックのリポジトリが別: [分かれたリポジトリの E2E](../../notes/testing/design/split-repos-e2e.md)

### アプリに AI（LLM・エージェント）の機能を入れて、品質を確かめたい

1. 考え方と CI への入れ方: [AI 機能のテスト設計](../../notes/testing/design/llm-feature-testing.md)
2. 根拠: [AI 機能の評価（evals）](../../notes/testing/facts/llm-evals.md)

### テストを広げたい（セキュリティ・性能・アクセシビリティ・flaky）

- 脆弱性の検査と、直した穴を回帰テストにする: [セキュリティテストの設計](../../notes/testing/design/security-testing.md)
- 負荷・画面の速さ・アクセシビリティ: [性能とアクセシビリティのテスト設計](../../notes/testing/design/nonfunctional-tests.md)
- flaky が多い・CI が遅い: [テストの運用](../../notes/testing/design/test-operations.md)

### AI に、書き込みや動作確認まで任せたい

1. 全体をつかむ: [AI エージェントの権限と隔離](../../notes/ai-agent-permissions/README.md)
2. 入れる: [おすすめの構成と設定例](../../notes/ai-agent-permissions/design/recommended-setup.md)（段階の選び方・コンテナ・厳しいチーム向けの形）
3. 本番を守る: [GitHub と CI/CD で本番を守る](../../notes/ai-agent-permissions/design/github-guardrails.md)（ruleset・必須の検査・environment）
4. クラウドまで任せる: [AI 専用のクラウド環境](../../notes/ai-agent-permissions/design/cloud-sandbox.md)（Azure Policy・予算・自動の削除）
5. 制限を足す: [制限を足す選択肢](../../notes/ai-agent-permissions/design/extra-restrictions.md)（読み取り専用の ID・フック・組織の設定）
6. Figma を任せる: [Figma で AI に任せる範囲](../../notes/ai-agent-permissions/design/figma-sandbox.md)（下書き・専用フォルダー・ブランチ）
7. 広げる: [導入の段階とチームへの配り方](../../notes/ai-agent-permissions/design/rollout.md)（個人と会社の違い）
8. 根拠を見る: [GitHub の守り](../../notes/ai-agent-permissions/facts/github-protection.md)・[クラウドの区切り](../../notes/ai-agent-permissions/facts/cloud-boundaries.md)・[エミュレーター](../../notes/ai-agent-permissions/facts/local-emulators.md)・[Copilot](../../notes/ai-agent-permissions/facts/copilot.md)・[Claude Code](../../notes/ai-agent-permissions/facts/claude-code.md)・[共通の隔離](../../notes/ai-agent-permissions/facts/isolation.md)・[CLI の権限と記録](../../notes/ai-agent-permissions/facts/cli-credentials.md)・[Figma](../../notes/ai-agent-permissions/facts/figma.md)

### AI のトークンを節約しつつ、精度も保ちたい

1. 全体をつかむ: [トークンを節約しつつ精度を保つ使い方](../../notes/ai-coding-practices/README.md)
2. 今のおすすめ: [Claude Code](../../notes/ai-coding-practices/design/best-practices-claude-code.md)・[Copilot](../../notes/ai-coding-practices/design/best-practices-copilot.md)
3. 変わり方を見る: [月ごとの早見表](../../notes/ai-coding-practices/facts/timeline-overview.md)

### AI コーディングツールやモデルを選びたい

1. ツール: [AI コーディングツール比較](../../notes/coding-ai/ai-coding-tools-comparison.md)（Copilot / Grok Build（旧 Cursor） / Claude Code / Antigravity）
2. モデル: [GitHub Copilot 対応モデル一覧](../../notes/coding-ai/models-overview.md) → [Claude](../../notes/coding-ai/models-anthropic-claude.md)・[GPT](../../notes/coding-ai/models-openai-gpt.md)・[Gemini](../../notes/coding-ai/models-google-gemini.md)
3. 仕組みを知る: [VS Code の Copilot ハーネス調査](../../notes/coding-ai/github-copilot-harness.md)
4. PR のレビューを任せる: [AI レビューで自動マージする手段](../../notes/coding-ai/ai-review-auto-merge.md)

### Gemini アプリを自分好みにしたい

- [どの層で何を直すか](../../notes/gemini-customization/design/layering.md)（指示・メモリー・スキルの使い分け）
- 入口: [Gemini アプリのカスタマイズ](../../notes/gemini-customization/README.md)

### 自分のログインを安全にしたい

- [数字の PIN は弱いのか・どの方式を選ぶか](../../notes/passkeys/design/pin-and-choices.md)
- 仕組みから知る: [ログイン方式の仕組み](../../notes/passkeys/facts/mechanisms.md)

### チームの開発環境をそろえたい

1. 比べる: [観点ごとの比較](../../notes/dev-environments/design/comparison.md)（Dev Container・mise・devbox・Nix・クラウド型）
2. 決めて試す: [おすすめの構成と移行案](../../notes/dev-environments/design/recommended-setup.md)
3. 社内の確認の材料: [セキュリティとネットワーク](../../notes/dev-environments/facts/security-and-network.md)

### スマホや外から家の PC を使いたい

- [据え置き PC にスマホ・ノート PC からリモート接続する](../../notes/windows/remote-access-with-tailscale.md)（Tailscale・RDP・Remote Control）

### G2 やウォッチから AI と話したい

1. 選ぶ: [おすすめの 3 つ](../../notes/wearable-ai/design/recommendations.md)（Claude Duet の通知と返信・Muse の公式対応・Claude Code）、[ウォッチから Even AI を呼ぶボタン](../../notes/wearable-ai/design/watch-button.md)
2. 比べる: [公式の対応と料金](../../notes/wearable-ai/facts/official-support.md)・[個人開発の事例](../../notes/wearable-ai/facts/personal-projects.md)

### 複数の AI で仕事を引き継ぎたい

1. 置き場を決める: [おすすめと試す手順](../../notes/ai-handoff/design/recommendation.md)（Google ドライブ・Obsidian を試すときの構成）
2. 書き方をそろえる: [引き継ぎメモの型](../../notes/ai-handoff/design/handoff-format.md)（テンプレートと AI への指示）
3. 根拠を見る: [各 AI が読み書きできる範囲](../../notes/ai-handoff/facts/ai-access.md)・[置き場の候補の比較](../../notes/ai-handoff/facts/storage-options.md)

### デザインを AI で動くプロトタイプにしたい

1. 事例を知る: [上流工程の工夫の事例](../../notes/upstream-prototyping/facts/company-cases.md)（国内・海外）
2. 自分の現場から選ぶ: [使える道具と共有のルールごとの進め方](../../notes/upstream-prototyping/design/by-environment.md)（Figma だけ・MCP・Claude Code・自作の道具 × URL・ファイル・画面共有）
3. 案を見る: [できることの案](../../notes/upstream-prototyping/design/ideas.md) → [会社の条件ごとの選び方](../../notes/upstream-prototyping/design/choosing-by-company.md)
4. 自作の道具を考える: [Figma で作るか、自作の道具を持つか](../../notes/upstream-prototyping/design/in-house-vs-figma.md)
5. 機能ごとの会議の前に動かす: [会議の前に code layers で動かす](../../notes/upstream-prototyping/design/code-layers-refinement.md)
6. Figma で作るなら: [Figma のプロトタイプの機能](../../notes/figma/facts/prototyping.md)・[プランと料金](../../notes/figma/facts/plans-and-pricing.md)
7. 画面の流れだけ先に作るなら: [Flow Sketch](../../lab/typescript/figma-flow-sketch/README.md)（流れの文字から Figma のワイヤーとつながりを作るプラグイン）
8. Figma を使わずに動く画面を見せるなら: [flow-proto](../../lab/typescript/flow-proto/README.md)（同じ流れの文字から、クリックで画面を移れる HTML を 1 ファイルで作る。[見本](https://p-ota-q.github.io/inventory/flow-proto/)はスマホでも触れる）
9. Figma のデザインをファイルで渡すなら: [Flow Pack](../../lab/typescript/figma-flow-pack/README.md)（画面とつながりを、オフラインで触れる 1 ファイルの HTML に書き出すプラグイン）

### 職場で情報を見つけやすくしたい

- [解決策の一覧](../../notes/cross-tool-knowledge/design/solutions.md) → [始め方](../../notes/cross-tool-knowledge/design/getting-started.md)
- 全体を一目で見る道具を選ぶ: [情報を俯瞰するダッシュボードの OSS](../../notes/dashboard-oss/comparison.md)（作った例: [リポジトリの様子](../../lab/python/repo-dashboard/README.md)）

### 脳波で操作するデバイスを作りたい

1. 方向を決める: [3 日間の討論の最終結論](../../notes/eeg-wearable/conclusion.md)（作って学ぶを主な目的に・最初の試作は眼電位）と [研究者役の討論](../../notes/eeg-wearable/debate/README.md)
2. 見直し前の案: [作り方の選択肢と費用](../../notes/eeg-wearable/design/build-options.md)（SSVEP の文字盤・OpenBCI の Cyton・電極の置き方）と [文字を打つ方式と速さ](../../notes/eeg-wearable/facts/spellers.md)
3. 買う前に: [機材の仕様と価格](../../notes/eeg-wearable/facts/hardware-and-prices.md)・[輸入・電波法・医療機器](../../notes/eeg-wearable/facts/import-and-radio-law.md)
4. 作る: [安全面](../../notes/eeg-wearable/design/safety.md) → [キー入力までの道のり](../../notes/eeg-wearable/design/roadmap.md)（較正・予測変換・G2 での確かめ方）

### 作ったもの・書いたものを見る

- 記事: [ISUCON2026 に「パートナーズ」で参加しました](../../articles/isucon2026-partners.md)・[AI 時代の ISUCON2026](../../articles/isucon2026-ai.md)
- 検証: [G2 Watch リモコン](../../lab/g2-watch-remote/README.md)（[作った経過](../../lab/g2-watch-remote/docs/devlog.md)）・[Pixel Pal](../../lab/typescript/vscode-grogu/README.md)（VS Code にドット絵のペット）・[Flow Sketch](../../lab/typescript/figma-flow-sketch/README.md)・[Flow Pack](../../lab/typescript/figma-flow-pack/README.md)（Figma のプラグイン）・[flow-proto](../../lab/typescript/flow-proto/README.md)（流れの文字から 1 ファイルで動くプロトタイプ）
- アプリ: [アプリの一覧](../../apps/README.md)
- 勉強会資料: [ゼロトラストとシフトレフト](../../learning/azure/zt-shiftleft-lecture/README.md)

## 最近の更新

<!-- auto:recent -->

## 分野から探す

<!-- auto:sections -->
