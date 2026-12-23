# AI エージェントと LLM アプリの守り

> - **結論**: LLM アプリでもエージェントでも、最大のリスクはプロンプトインジェクション（エージェントでは目的の乗っ取り）。
> - **読むとき**: LLM アプリ・エージェント・MCP サーバーの守り方を、公式の資料で確かめるとき。
> - **判断ガイド**: [セキュリティ対策](../../../guides/security.md)

> **事実のまとめ**。
> LLM を組み込んだアプリと AI エージェントを守るための、OWASP・MCP・各社の公式の資料を並べる。
> 調べた日: 2026-12-14（OWASP の LLM の一覧・MCP・Entra Agent ID は 2026-12-23 に確かめ直した）

## まとめ

- LLM アプリのリスクは **OWASP Top 10 for LLM Applications 2026**（2026-08）にまとまっている。
  エージェントは **OWASP Top 10 for Agentic Applications 2026**（2025-12）にまとまっている
- どちらも、1 位はプロンプトインジェクション（エージェントでは「目的の乗っ取り」）
- Meta の **Agents Rule of Two**: 1 つのセッションで「信用できない入力」「機微なデータ」「外への書き込み」の 3 つを同時に持たせない
- MCP の公式は、トークンの素通し禁止・同意の画面・SSRF 対策・ローカルのサーバーのサンドボックス・スコープの最小化を求めている
- エージェントは「人でない ID」として管理する。
  OWASP の **NHI Top 10** や、Microsoft Entra Agent ID が出てきた

---

## 1. OWASP の LLM の Top 10

OWASP Top 10 for LLM Applications 2026 は、LLM を組み込んだアプリの、よくあるリスクの一覧。
2026-08-04 に公開され、2025 年版から順位が変わった。

| 2026 年版 | リスク | 2025 年版 |
|---|---|---|
| LLM01 | プロンプトインジェクション | LLM01 |
| LLM02 | 機微な情報の漏えい | LLM02 |
| LLM03 | 過剰な権限（Excessive Agency） | LLM06 |
| LLM04 | サプライチェーン | LLM03 |
| LLM05 | データとモデルの汚染 | LLM04 |
| LLM06 | 際限のない消費 | LLM10 |
| LLM07 | 誤情報 | LLM09 |
| LLM08 | 隠れた文脈の露出（Hidden Context Exposure） | LLM07 |
| LLM09 | ベクトルと埋め込みの弱点 | LLM08 |
| LLM10 | 出力の扱いの不備 | LLM05 |

- **番号だけで書くと取り違える**: 同じ番号が別のリスクを指すので、「LLM05:2026」のように年を付ける
- **LLM08**: 2025 年版の「システムプロンプトの漏えい」を広げたもの。
  RAG で取り込んだ方針の文や、ツールの定義も含む
- **順位の決め方**: 専門家の投票が 4 分の 3、実際の事故の記録が 4 分の 1。
  事故の記録だけなら、プロンプトインジェクションは 10 位に入らない。
  OWASP は、守る側が力を入れているために記録に出にくいのだと説明している
- **範囲**: モデルがアプリの部品である場合のリスク。
  モデルがツールを使って自分で動く場合は、次の Agentic の一覧と合わせて読む

出典: [OWASP Top 10 for LLM Applications 2026（GitHub の原稿）](https://github.com/GenAI-Security-Project/GenAI-LLM-Top10/blob/main/2026/README.md)、[公開のページ](https://genai.owasp.org/resource/owasp-genai-llm-top-10-2026/)

---

## 2. OWASP の Agentic の Top 10

OWASP Top 10 for Agentic Applications 2026 は、自分で計画し、ツールを使って動く AI エージェントに特有のリスクの一覧。
2025-12-09 に公開された。

| 番号 | リスク |
|---|---|
| ASI01 | エージェントの目的の乗っ取り |
| ASI02 | ツールの悪用 |
| ASI03 | ID と権限の悪用 |
| ASI04 | エージェントのサプライチェーン |
| ASI05 | 意図しないコードの実行 |
| ASI06 | 記憶と文脈の汚染 |
| ASI07 | エージェント間の通信の不備 |
| ASI08 | 失敗の連鎖 |
| ASI09 | 人の信頼の悪用 |
| ASI10 | 制御を外れたエージェント |

LLM の一覧との違いは、「エージェントが自分で動くこと」「ほかのエージェントや道具とつながること」から来るリスクが多いこと。
記憶の汚染や、エージェントどうしの通信は、LLM の一覧には無い。

出典: [OWASP Top 10 for Agentic Applications](https://genai.owasp.org/2025/12/09/owasp-top-10-for-agentic-applications-the-benchmark-for-agentic-security-in-the-age-of-autonomous-ai/)

---

## 3. Agents Rule of Two

Meta が 2025-10-31 に出した、プロンプトインジェクションの被害を抑える考え方。

エージェントの性質を 3 つに分ける。

- **[A]**: 信用できない入力を読む（Web・メール・他人の書いた文書）
- **[B]**: 機微なシステムや個人のデータに触れる
- **[C]**: 状態を変える、または外へ送る（書き込み・送信）

プロンプトインジェクションを確実に見分けられるようになるまでは、1 つのセッションで持たせるのは 3 つのうち 2 つまで、という決まり。
3 つとも要る作業は、人の承認を挟むか、文脈を空にした新しいセッションに分ける。

出典: [Practical AI Agent Security（Meta）](https://ai.meta.com/blog/practical-ai-agent-security/)

---

## 4. MCP のセキュリティの決まり

MCP（Model Context Protocol）の公式は、セキュリティの手引きを出している。
2026-12 時点の最新の仕様は 2026-07-28 版。

### 主な攻撃と対策

- **混乱した代理人（Confused Deputy）**: MCP サーバーが中継するとき、利用者の同意を飛ばされる。
  対策は、クライアントごとの同意の画面と、リダイレクト先の完全一致の確認
- **トークンの素通し**: 自分あてでないトークンを受け取って、そのまま先の API に渡す。
  MCP サーバーは、自分あてに発行されたトークン以外を受け取ってはいけない（MUST NOT）
- **SSRF**: 悪意のある MCP サーバーが、クライアントに社内やクラウドのメタデータの URL を読ませる。
  対策は、HTTPS の強制・内部の IP への接続を止める・外向きの通信をプロキシで絞る
- **状態のハンドルの乗っ取り**: 推測しやすい ID で、他人の状態に触る。
  ハンドルを持っていることを認証の代わりにしない
- **ローカルの MCP サーバー**: 設定に紛れた起動コマンドで、任意のコードが動く。
  実行するコマンドを全部見せて同意を取り、サンドボックスで動かす
- **スコープ**: 最初から全部の権限を求めない。
  必要になったときに、段階的に権限を足す

出典: [MCP の Security Best Practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices)

---

## 5. 人でない ID（NHI）とエージェントの ID

サービスアカウント・API キー・ロール・エージェントのように、人でない ID が急に増えている。
AI エージェントは、その中でも権限が広くなりがち。

### OWASP NHI Top 10（2025）

| 番号 | リスク |
|---|---|
| NHI1 | 不要になった ID の放置 |
| NHI2 | シークレットの漏えい |
| NHI3 | 第三者の NHI の弱さ |
| NHI4 | 弱い認証 |
| NHI5 | 過剰な権限 |
| NHI6 | クラウドの設定の不備 |
| NHI7 | 長く使える秘密 |
| NHI8 | 環境の分離の不足 |
| NHI9 | NHI の使い回し |
| NHI10 | 人が NHI を使う |

出典: [OWASP Non-Human Identities Top 10](https://owasp.org/projects/non-human-identities-top-10)

### Microsoft Entra Agent ID

Entra ID を AI エージェントに広げる仕組み。
エージェントを利用者や普通のアプリと分けて、専用の ID として扱う。

- **ひな形**: 「エージェント ID のブループリント」から ID を作り、同じ方針を多くのエージェントに当てる
- **守り**: 条件付きアクセス・リスクの検知・ライフサイクルの管理・監査のログを、人と同じように当てる
- **つながる先**: OAuth 2.0・MCP・エージェント間の通信（A2A）に対応する。
  AWS Bedrock などほかの基盤のエージェントもつなげる
- **ライセンス**: Microsoft のセキュリティ機能をエージェントに広げるには、Microsoft 365 E7 などが要る

出典: [What is Microsoft Entra Agent ID](https://learn.microsoft.com/en-us/entra/agent-id/what-is-microsoft-entra-agent-id)
