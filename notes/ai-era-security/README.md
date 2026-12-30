# AI の時代に注目されるセキュリティ対策

> - **結論**: まずエージェントの権限と道具を絞り、エージェントの ID を管理し、AI の速さには AI とおとりで応える。
> - **読むとき**: ゼロトラストなどの基本に加えて、AI の時代に何を足すかをつかみたいとき。
> - **判断ガイド**: [セキュリティ対策](../../guides/security.md)

ゼロトラストのような基本の対策とは別に、AI の広がりで注目され始めた対策の調べもの。
事実（`facts/`）と考察（`design/`）を分けている。

## まとめ

- **AI エージェントの守り**: プロンプトインジェクションは止めきれない前提で、権限と道具を絞る（OWASP の Agentic Top 10・Meta の Rule of Two・MCP の手引き）
- **エージェントと人でない ID**: エージェントを専用の ID として管理し、短い期間の資格情報で動かす
- **AI の速さに応える**: AI に攻撃の大半を任せた例が出た。
  AI の SOC とデセプションで、速く・確かに見つける
- **AI 向けのおとり**: AI エージェントは見つけた物を試すので、偽の MCP の設定などで捕まえられる
- **なりすまし・コード・モデル**: ディープフェイクへの確認の手順、AI が書くコードの検査、モデルの署名と部品表

上の 3 つを、注目度の高い対策と考えている（[優先度](design/priorities.md)）。

## 文書

- [facts/agent-and-llm-app-defense.md](facts/agent-and-llm-app-defense.md): 事実: OWASP の LLM と Agentic の Top 10・Rule of Two・MCP の手引き・NHI と Entra Agent ID
- [facts/ai-powered-attacks.md](facts/ai-powered-attacks.md): 事実: AI エージェントによる攻撃・ディープフェイク・パッケージの幻覚
- [facts/ai-for-defense.md](facts/ai-for-defense.md): 事実: AI の SOC・AI で穴を探す・AI 向けのおとり・モデルの署名と ML-BOM・C2PA
- [design/priorities.md](design/priorities.md): 考察: 対策ごとの成熟度と使いどころ・始める順番
- [references.md](references.md): 参考文献

関連:

- [多層防御](../defense-in-depth/README.md)（ゼロトラストとの関係・AI の対策がどの層に入るか）
- [サイバーデセプション](../cyber-deception/README.md)
- [セキュリティテストの事実](../testing/facts/security-testing.md)（OWASP Top 10 for LLM を含む）
- [構成まで含めたセキュリティ検査](../security-scanning/README.md)
