# チーム・企業での開発に関わる事実

> - **結論**: 従業員 250 人超か年間売上 1,000 万ドル超の組織では、Docker Desktop が有料になる。
> - **読むとき**: 企業でテストと CI を運用するときの、ライセンス・ネットワーク・規制を確かめるとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

ライセンス・ネットワーク・セキュリティ・規制・アジャイル

> **事実のまとめ**。
> 企業やチームでテストと CI を運用するときに効いてくる条件を、出典つきで並べる。
> どう扱うかの考察は [design/team-and-enterprise-review.md](../design/team-and-enterprise-review.md) に分ける。
> 調べた日: 2026-12-04。
> 料金・規約・法令は変わるので、使う前に一次情報で確かめる

## まとめ

- **ライセンス**: Docker Desktop は、**従業員 250 人超か年間売上 1,000 万ドル超**の組織では有料のサブスクリプションが要る（Docker Engine は対象外）。
  Testcontainers・Docker Compose をローカルで使う前提に効く
- **ネットワーク**: GitHub ホストのランナーは、Azure の仮想ネットワークに参加させて社内の資源に届かせられる（Team 以上）。
  Playwright のブラウザは、プロキシ（`HTTPS_PROXY`）や社内のミラー（`PLAYWRIGHT_DOWNLOAD_HOST`）から取得できる
- **CI のセキュリティ**: GitHub は、Actions を**コミットの SHA で固定する**こと、`pull_request_target` で信頼できないコードを実行しないこと、トークンの権限を最小にすることを勧めている
- **AI エージェントのセキュリティ**: OWASP は LLM のリスクの 1 位にプロンプトインジェクション（外部の文書やページに埋め込まれた指示を含む）を置き、2025-12 にエージェント向けの Top 10 を出した
- **Claude Code の管理設定**: 組織が配る `managed-settings.json` は、ユーザーやプロジェクトの権限の設定より優先される
- **アクセシビリティの規制**: EU の欧州アクセシビリティ法は 2025-06-28 から適用。
  日本では改正障害者差別解消法で、2024-04-01 から事業者の合理的配慮の提供が義務になった。
  Playwright は axe でアクセシビリティを自動で検査できるが、自動で見つかるのは一部
- **アジャイル（スクラム）**: スプリントレビューは成果を利用者・関係者に見せて次の適応を決める「作業の場」。
  **完了の定義（DoD）を満たさないものは、スプリントレビューで見せることもできない**。
  品質を作り込むのは開発者の責任で、チームは機能横断。
  受け入れ条件は Three Amigos（ビジネス・開発・テストの 3 つの視点）で決める方法がある
- **品質の指標**: 「指標が目標になると、良い指標ではなくなる」（グッドハートの法則）
- **証拠の保存**: GitHub Actions の成果物とログは既定で 90 日で消える（組織で変更できる）

関連: [テストのコストと人の側面](costs-and-human-factors.md)、[認証・認可のある E2E](e2e-authentication.md)

---

## 1. ライセンス

### Docker Desktop

| 条件 | 内容 |
|---|---|
| 無料で使える | 従業員 250 人未満**かつ**年間売上 1,000 万ドル未満の組織、個人、教育、非商用の OSS |
| 有料が必要 | 従業員 250 人超（委託先を含む）**または**年間売上 1,000 万ドル超の組織、政府機関 |
| 対象外 | Docker Engine（Moby）そのもの |

- 出典: [Docker Desktop license agreement](https://docs.docker.com/subscription/desktop-license/)、[Docker FAQ](https://docker.io/pricing/faq/)

### その他、席（シート）で払うもの

- Figma の MCP サーバーは、席の種類とプランで使える回数が変わる（View・Collab の席は月 20 回まで、など。[シナリオの材料](scenario-sources.md#figma-mcp-サーバー)）
- AI のコーディングツール、クラウドのブラウザ・端末のサービスも、席か使用量で払う（[テストのコスト](costs-and-human-factors.md)）

---

## 2. ネットワーク

### GitHub ホストのランナーから社内の資源に届かせる

- **Azure のプライベートネットワーク**: ランナーのネットワークインターフェースを、自分の Azure の仮想ネットワーク（VNet）に注入する。
  VNet のネットワークのポリシーがランナーにも効き、外向きの通信を制御・監視できる
- 組織の単位なら Team プラン、企業の単位なら Enterprise Cloud で設定できる
- 大きいランナーでは固定の IP は使えない
- 出典: [About Azure private networking for GitHub-hosted runners](https://docs.github.com/en/organizations/managing-organization-settings/about-azure-private-networking-for-github-hosted-runners-in-your-organization)、[Private networking](https://docs.github.com/en/actions/concepts/runners/private-networking)

### プロキシの内側での Playwright

- **プロキシ**: `HTTPS_PROXY` を付けて `playwright install` を実行する。
  システムの依存を入れる `install-deps` は root で動くので、そちらにも渡す
- **社内のミラー**: `PLAYWRIGHT_DOWNLOAD_HOST` で、ブラウザの取得先を社内の成果物サーバーに変える
- **遅いとき**: `PLAYWRIGHT_DOWNLOAD_CONNECTION_TIMEOUT`

- 出典: [Playwright: Browsers](https://playwright.dev/python/docs/browsers)

---

## 3. CI のセキュリティ（GitHub Actions）

- **Actions を SHA で固定**: 外部の Actions はコミットの完全な SHA で指定する。
  リポジトリや組織のポリシーで強制できる。
  固定した SHA は自動で更新されないので、Dependabot で更新する
- `pull_request_target` に注意: 信頼できない PR のコードを取り出して実行すると危険。
  必要でなければ使わない。
  権限を分けたいなら `workflow_run`
- **トークンの権限を最小に**: ワークフロー・ジョブの `permissions` を必要最小限に明示する

- 出典: [Secure use reference](https://docs.github.com/en/actions/reference/security/secure-use)、[GitHub Well-Architected: Securing GitHub Actions Workflows](https://wellarchitected.github.com/library/application-security/recommendations/actions-security/)

### 成果物とログの保存期間

- 既定で **90 日**で自動的に消える。
  組織・リポジトリ・成果物ごと（`actions/upload-artifact` の `retention-days`）に変えられる
- 変更は新しい成果物にだけ効く
- 出典: [Configuring the retention period for GitHub Actions artifacts and logs](https://docs.github.com/en/organizations/managing-organization-settings/configuring-the-retention-period-for-github-actions-artifacts-and-logs-in-your-organization)

---

## 4. AI エージェントのセキュリティ

- **OWASP Top 10 for LLM Applications（2026 年版、2026-08）**: 1 位は**プロンプトインジェクション**。
  直接の入力だけでなく、モデルが後で読む文書・ウェブページ・ナレッジに隠した指示（間接のインジェクション）でも、モデルの動きが変わる。
  対策の例は、バックエンドへの権限を絞る、外部の内容と利用者の指示を分ける、ツールの呼び出しを記録する。
  「システムプロンプトで無視せよと書く」だけでは信頼できない
- **OWASP Top 10 for Agentic Applications（2025-12 公開、2026 年版）**: エージェント向けの初めての一覧。
  上位に「エージェントの目的の乗っ取り」「ツールの誤用」など
- **Claude Code の管理設定**: 組織が各マシンに配る `managed-settings.json` は、ユーザー・プロジェクト・ローカルの権限の設定より優先される。
  Windows での置き場所は `C:\Program Files\ClaudeCode\`。
  deny のルールを組織で強制できる

- 出典:
  - [OWASP GenAI Security Project](https://genai.owasp.org/)
  - [OWASP Top 10 for Agentic Applications の公開（2025-12-09）](https://genai.owasp.org/2025/12/09/owasp-genai-security-project-releases-top-10-risks-and-mitigations-for-agentic-ai-security/)
  - [HackerOne の解説](https://www.hackerone.com/blog/owasp-top-10-llms-2025-how-genai-risks-are-evolving)
  - [Claude Code: Managed settings](https://code.claude.com/docs/en/managed-settings)

---

## 5. アクセシビリティ

### 規制

- **EU**: **欧州アクセシビリティ法**（指令 2019/882）が 2025-06-28 から加盟国の法律を通じて適用。
  EU の消費者向けの電子商取引のサイト・アプリなどが対象。
  整合規格の EN 301 549（ウェブは WCAG に基づく）に従うと、適合が推定される
- **日本**: **改正障害者差別解消法**が 2024-04-01 に施行され、事業者による**合理的配慮の提供が努力義務から義務**になった

- 出典: [アイルランド国家障害者庁: European Accessibility Act](https://nda.ie/accessibility/european-accessibility-act)、[内閣府: 改正障害者差別解消法が施行されました](https://www.cao.go.jp/press/new_wave/20240520.html)

### 自動の検査

- Playwright の公式ドキュメントは、`@axe-core/playwright` の `AxeBuilder` でページを検査する方法を載せている（検査する範囲・ルールの絞り込み、共通の設定をフィクスチャにする）
- 自動の検査で見つかるのは一部（例: フォーカスの管理の問題は axe だけでは見つからない、とする解説がある）
- 出典: [Playwright: Accessibility testing](https://playwright.dev/docs/accessibility-testing)

---

## 6. アジャイル（スクラム）とテスト

### スクラムガイド（2020）

- **スプリントレビュー**: 目的は「スプリントの成果を確かめ、今後の適応を決める」こと。
  スクラムチームは成果を主要な利害関係者に見せ、プロダクトゴールへの進み具合を話し合う。
  **作業の場であり、発表だけにしない**。
  1 か月のスプリントで最大 4 時間
- **完了の定義（DoD）**: プロダクトに必要な品質の基準を満たしたときのインクリメントの状態の正式な記述。
  **DoD を満たさないプロダクトバックログアイテムは、リリースできず、スプリントレビューで見せることもできない**。
  プロダクトバックログに戻る
- **リファインメント**: プロダクトバックログアイテムを、より小さく正確なアイテムに分け、説明・順番・大きさなどの詳細を足していく継続的な活動
- **プロダクトオーナー**: プロダクトバックログの管理に責任を持つ。
  アイテムを作り、**はっきり伝える**こと、バックログが透明で理解されていることを含む
- **開発者**: 「**DoD を守ることで品質を作り込む**」責任を常に持つ
- **チーム**: 機能横断。
  各スプリントで価値を生むのに必要なスキルを、メンバーがすべて持つ

- 出典: [The Scrum Guide（2020）](https://scrumguides.org/scrum-guide.html)

### Three Amigos

- 作業の単位（ストーリーなど）を、開発の前・中・後に 3 つの視点で確かめる
  - **ビジネス**: どんな問題を解こうとしているか
  - **開発**: どう作れば解けるか
  - **テスト**: これはどうか、何が起こりうるか
- 視点の違う人が協力して「何をするか」を決め、「**正しくできたとどうやってわかるか**」に合意する
- 2009 年に George Dinwiddie がこの意味で使った。
  元のブログでは、プロダクトオーナー・開発者・テスターの 3 人が「このストーリーが終わったとどうやってわかるか」に合意する場面として書かれている
- 出典: [Agile Alliance: Three Amigos](https://www.agilealliance.org/glossary/three-amigos/)、[George Dinwiddie: If you don't automate acceptance tests?（2009）](http://blog.gdinwiddie.com/2009/06/17/if-you-dont-automate-acceptance-tests/)

### チーム全体で品質を持つ（Whole Team）

- Lisa Crispin と Janet Gregory は、品質とテストへの「Whole Team approach」を説いている。
  「デリバリーチームの全員が、最初から最後まで、テストと品質について考える」
- 出典: [Agile Testing（agiletester.ca）](https://agiletester.ca/)、[Holistic testing](https://agiletester.ca/holistic-testing-weave-quality-into-your-product/)

---

## 7. 品質の指標

### グッドハートの法則

- 「指標が目標になると、それは良い指標ではなくなる」。
  Marilyn Strathern（1997）による言い換えで、元は経済学者 Charles Goodhart の 1975 年の指摘
- 出典: [Wikipedia: Goodhart's law](https://en.wikipedia.org/wiki/Goodhart%27s_law)

### 関係する事実（ほかのドキュメント）

- AI のテストでカバレッジが水増しされやすくなった（Thoughtworks Radar Vol. 35、[AI エージェント時代のテスト](ai-agent-era-testing.md#10-technology-radar-vol-35)）
- レビューの深さをリスクに合わせる（Risk-tiered human oversight、同上）
- チームの認知負荷（Team Topologies、[テストのコストと人の側面](costs-and-human-factors.md#5-認知負荷)）
