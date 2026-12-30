# セキュリティテスト（シフトレフト・シフトライト）

> - **結論**: 検査の種類ごとに見えるものが違い、AI の生成コードの 45% に脆弱性が入った調査がある。
> - **読むとき**: セキュリティの検査の種類・基準・道具の出典が要るとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

> **事実のまとめ**。
> 開発の流れの中で脆弱性を見つけるテストの種類・基準・道具と、AI がコードを書く時代に出てきた事実を、出典つきで並べる。
> 使い方の考察は [design/security-testing.md](../design/security-testing.md) に分ける。
> 調べた日: 2026-12-11（LLM Top 10 と WSTG の版は 2026-12-23）

## まとめ

- **種類**: 依存（SCA）・コード（SAST）・シークレット・動いているアプリ（DAST）・ファジング・人による診断（ペネトレーションテスト）。
  見るものと見えないものが違うので、組み合わせる
- **基準**:
  - **OWASP Top 10:2025** で、「ソフトウェアのサプライチェーンの失敗」（A03）と「例外的な状況の扱いの誤り」（A10）が新しく入った。
    SSRF はアクセス制御の不備（A01）にまとめられた
  - 何を確かめるかの一覧は **OWASP ASVS 5.0**（2025-05）、確かめ方は **WSTG**（v4.2）
  - LLM を組み込んだアプリには **OWASP Top 10 for LLM Applications 2026**（2026-08）
- **AI の時代の事実**:
  - Veracode（2025-07）: 100 以上の LLM に 80 の課題を書かせると、**45%** で OWASP Top 10 の脆弱性が入った。
    大きいモデルほど安全というわけではなかった
  - LLM は**存在しないパッケージ**を勧めることがある（商用のモデルで平均 5.2%、OSS のモデルで 21.7%）。
    その名前で悪意のあるパッケージを登録される危険がある
  - 2025-09、npm で自分を広げるワーム（Shai-Hulud）が 500 以上のパッケージを汚染し、開発者の資格情報を盗んだ（CISA）
  - AI によるセキュリティレビュー（Claude Code の `/security-review`、GitHub の Copilot Autofix）が出てきた
- **GitHub**: 公開リポジトリでは、コードスキャン（CodeQL）・シークレットのスキャン・プッシュの保護・依存関係のレビューが標準で使える

関連: [チーム・企業での開発に関わる事実（CI のセキュリティ）](team-and-enterprise.md#3-ci-のセキュリティgithub-actions)、Web の脆弱性そのものは [XSS](../../web-security/xss.md)・[オリジン・クッキー・CORS・CSRF](../../web-security/origin-cookie-cors-csrf.md)

---

## 1. テストの種類

- **SCA（依存の検査）**
  - 何を見るか: 使っているライブラリの既知の脆弱性・ライセンス
  - いつ: PR・定期
  - 見えないもの: 自分のコードの脆弱性。
    まだ知られていない脆弱性
  - 道具の例: Dependabot、OSV-Scanner、npm audit
- **SAST（静的解析）**
  - 何を見るか: ソースコードの危ない書き方（SQL の組み立て・危ない関数）
  - いつ: エディター・PR
  - 見えないもの: 動かさないとわからない設定・認可のロジック
  - 道具の例: CodeQL、Semgrep
- **シークレットの検出**
  - 何を見るか: コードや履歴に入った鍵・トークン
  - いつ: コミット前・プッシュ時・PR
  - 見えないもの: 外に漏れた後のもの
  - 道具の例: GitHub のシークレットのスキャンとプッシュの保護、gitleaks
- **IaC・設定の検査**
  - 何を見るか: Terraform・Bicep・Dockerfile の危ない設定
  - いつ: PR
  - 見えないもの: 動いている環境との差
  - 道具の例: Checkov、Trivy
- **DAST（動的検査）**
  - 何を見るか: 動いているアプリに外から HTTP を送って確かめる
  - いつ: ステージング・夜間・本番（受け身だけ）
  - 見えないもの: コードのどこが原因か。
    ログインの奥・業務のロジック
  - 道具の例: ZAP
- **ファジング**
  - 何を見るか: 大量のでたらめな入力で、落ちる・止まる・壊れるところを探す
  - いつ: 夜間・長時間
  - 見えないもの: 正しく動いているが危ない仕様
  - 道具の例: Go の `go test -fuzz`、OSS-Fuzz
- **ペネトレーションテスト**
  - 何を見るか: 人が攻撃者の目で、組み合わせ・業務のロジックを突く
  - いつ: リリース前・定期
  - 見えないもの: 毎回の変更（高くて頻繁にできない）
  - 道具の例: 人（Burp Suite など）

- 「シフトレフト」は、これらを開発の早い段階（左）に寄せる考え方。
  「シフトライト」は、本番での監視・WAF・バグバウンティなど、出した後（右）でも見つける考え方
- この一覧は下の各出典と一般的な分類をまとめたもの

---

## 2. 基準

### OWASP Top 10:2025

| 番号 | 分類 | 2021 からの変化 |
|---|---|---|
| A01 | アクセス制御の不備（Broken Access Control） | 1 位のまま。SSRF をここにまとめた |
| A02 | セキュリティの設定ミス | 5 位から 2 位へ |
| A03 | ソフトウェアのサプライチェーンの失敗 | **新規**。2021 の「脆弱で古いコンポーネント」を広げた |
| A04 | 暗号の失敗 | 2 位から 4 位へ |
| A05 | インジェクション | 3 位から 5 位へ |
| A06 | 安全でない設計 | 4 位から 6 位へ |
| A07 | 認証の失敗 | 7 位のまま。名前を変えた |
| A08 | ソフトウェアやデータの完全性の失敗 | 8 位のまま |
| A09 | セキュリティのログとアラートの失敗 | 9 位のまま。アラートを強調した |
| A10 | 例外的な状況の扱いの誤り | **新規** |

出典: [OWASP Top 10:2025](https://top10.owasp.org/2025/0x00_2025-Introduction/)

### 何を確かめるか・どう確かめるか

- **ASVS（Application Security Verification Standard）**
  - 内容: アプリが満たすべきセキュリティの要件の一覧。
    レベル分けされていて、受け入れ基準やテストの観点にできる
  - 版: 5.0.0（2025-05）
- **WSTG（Web Security Testing Guide）**
  - 内容: Web アプリのセキュリティを確かめる手順の手引き
  - 版: 安定版は v4.2（2026-12-23 に確認）。
    v5.0 は作業中で、番号が変わる項目がある

出典: [OWASP ASVS](https://github.com/OWASP/ASVS)、[OWASP WSTG](https://owasp.org/www-project-web-security-testing-guide/)

### LLM アプリのリスク

OWASP Top 10 for LLM Applications 2026（2026-08-04 公開）。
2025 年版から並びと番号が変わったので、番号で書くときは年も添える。

| 番号 | リスク | 2025 年版 |
|---|---|---|
| LLM01 | プロンプトインジェクション | LLM01 |
| LLM02 | 機密情報の漏えい | LLM02 |
| LLM03 | 過剰な権限（Excessive Agency） | LLM06 |
| LLM04 | サプライチェーン | LLM03 |
| LLM05 | データとモデルの汚染 | LLM04 |
| LLM06 | 際限のない消費（費用・資源） | LLM10 |
| LLM07 | 誤情報 | LLM09 |
| LLM08 | 隠れた文脈の露出（システムプロンプトの漏えいを含む） | LLM07 |
| LLM09 | ベクトルと埋め込みの弱点 | LLM08 |
| LLM10 | 出力の不適切な扱い（LLM の出力をそのまま HTML・SQL・コマンドに使う） | LLM05 |

出典: [OWASP: LLM Top 10 の 2026 年版の原稿](https://github.com/GenAI-Security-Project/GenAI-LLM-Top10/blob/main/2026/README.md)、[OWASP GenAI Security Project: LLM Top 10](https://genai.owasp.org/llm-top-10/)

---

## 3. 道具の事実

### ZAP（DAST）

- **ベースライン（`zap-baseline.py`）**: クローラーを 1 分（既定）動かし、**受け身の検査だけ**をする。
  攻撃はしない。
  公式は「CI/CD で、本番のサイトに対してでも動かせる」としている
- **API（`zap-api-scan.py`）**: OpenAPI・SOAP・GraphQL の定義を読み込み、**能動的な検査（攻撃）**をする。
  API 向けに調整されている（XSS などは探さない）

- ルールごとに `IGNORE`・`WARN`・`FAIL` を設定ファイルで決められる。
  既定はすべて `WARN`。
  終了コードは FAIL があれば 1、WARN だけなら 2
- 能動的な検査は攻撃と同じなので、**自分が許可を得た環境**にだけ向ける（これは一般的な注意で、上の公式ページには書かれていない）

```bash
# 受け身の検査（ステージング）。設定ファイルで、落とすルールを決める
docker run -v "$(pwd):/zap/wrk/:rw" -t ghcr.io/zaproxy/zaproxy:stable \
  zap-baseline.py -t https://staging.example.com -c zap-rules.conf -r zap-report.html
```

出典: [ZAP: Baseline Scan](https://www.zaproxy.org/docs/docker/baseline-scan/)、[ZAP: API Scan](https://www.zaproxy.org/docs/docker/api-scan)

### GitHub のセキュリティ機能

- 公開リポジトリでは標準で使える
  - コードスキャンと CodeQL CLI
  - シークレットのスキャンのアラート
  - プッシュの保護（鍵の入ったプッシュを止める）
  - 依存関係のレビュー
  - **Copilot Autofix**（コードスキャンのアラートに直し方を提案する）
- Dependabot のアラートとセキュリティ更新は、すべてのプランで使える
- 非公開リポジトリでは、「GitHub Secret Protection」と「GitHub Code Security」という製品で提供される（Team・Enterprise Cloud）
- 出典: [GitHub security features](https://docs.github.com/en/code-security/getting-started/github-security-features)

### ファジング（Go の例）

- Go は 1.18 から、標準のツールでファジングできる（`func FuzzXxx(f *testing.F)`）
- `f.Add` で与えた種（シード）は、普段の `go test` で**普通のテストとして**動く。
  `go test -fuzz=FuzzXxx` でファジングを始める
- 見つかった失敗の入力は最小化され、`testdata/fuzz/FuzzXxx/` に保存され、**以後は回帰テストとして毎回動く**
- 見つけるもの: パニック・テストの失敗・`os.Exit` やスタックオーバーフロー・1 回 1 秒を超える実行（デッドロックや無限ループ）
- 出典: [Go Fuzzing](https://go.dev/doc/security/fuzz/)

### AI によるセキュリティレビュー

- Claude Code の `/security-review`（2025-08-06 発表）: コミット前にコードベースの脆弱性を探して説明し、直すこともできる。
  GitHub Actions 版は PR ごとに自動でレビューし、行にコメントする。
  SQL インジェクション・XSS・認証と認可の欠陥・危ないデータの扱い・依存の脆弱性を見るとしている
- 出典: [Claude: Automate security reviews with Claude Code](https://claude.com/resources/articles/automate-security-reviews-with-claude-code)
- 発表は、ほかのツール（SAST・DAST）との関係や、見逃しの率には触れていない

---

## 4. AI がコードを書く時代の事実

- **100 以上の LLM に 80 の課題を書かせると、45% で OWASP Top 10 の脆弱性が入った**。
  Java は 70% 超。
  XSS（CWE-80）は 86%、ログのインジェクション（CWE-117）は 88% で防げなかった。
  「大きいモデルが小さいモデルより大きく良いわけではない」。
  出典: [Veracode（2025-07-30）](https://www.veracode.com/press-release/ai-generated-code-poses-major-security-risks-in-nearly-half-of-all-development-tasks-veracode-research-reveals/)。
  2025-10 の更新でも「大きく新しいモデルでも安全性は良くならなかった」としている（[ブログ](https://www.veracode.com/blog/2025-genai-code-security-report/)）。
  ベンダーの調査
- **16 の LLM で 57.6 万件のコードを作ると、存在しないパッケージ名が、商用のモデルで平均 5.2%、OSS のモデルで 21.7% 出た**。
  重複を除いて 20 万 5 千以上の名前。
  出典: [Spracklen ほか（USENIX Security 2025）](https://arxiv.org/abs/2406.10279v3)
- **2025-09、npm で自分を広げるワーム「Shai-Hulud」が 500 以上のパッケージを汚染**。
  GitHub の個人アクセストークンやクラウドの鍵を盗み、盗んだ開発者として別のパッケージに広がった。
  CISA は、版の固定・資格情報の入れ替え・フィッシングに強い MFA・シークレットのスキャンと Dependabot の有効化などを勧めた。
  出典: [CISA](https://www.cisa.gov/news-events/alerts/2025/09/23/widespread-supply-chain-compromise-impacting-npm-ecosystem)
- **エージェントが開いたページや Issue の本文に埋め込まれた指示に従う（間接のプロンプトインジェクション）**: [team-and-enterprise.md](team-and-enterprise.md#4-ai-エージェントのセキュリティ) にまとめた
