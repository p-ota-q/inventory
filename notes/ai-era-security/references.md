# 参考文献

> - **結論**: 公的・公式・ベンダー・研究・報道に分けた、AI の時代の対策の出典の一覧。
> - **読むとき**: このフォルダーの文書の根拠をたどるとき。
> - **判断ガイド**: [セキュリティ対策](../../guides/security.md)

このフォルダーの文書で使った資料の一覧。
発行元と資料の種類を付けた。

- 調べた日: 2026-12-14
- 調べ方: Web 検索で探し、多くはページそのものを開いて確かめた。
  ビデオ会議の詐欺の件だけは、報道の見出しと抜粋に頼っている
- 種類の見方
  - **公的**: 公的機関・標準化の団体・非営利の団体の資料
  - **公式**: 製品を出している会社・プロジェクトのドキュメント
  - **ベンダー**: 会社のブログ・報告（自社に有利な書き方になりやすい）
  - **研究**: 論文
  - **報道**: ニュースサイト

---

## 1. エージェントと LLM アプリの守り

使ったところ: [facts/agent-and-llm-app-defense.md](facts/agent-and-llm-app-defense.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [LLM Top 10 2026](https://github.com/GenAI-Security-Project/GenAI-LLM-Top10/blob/main/2026/README.md) | OWASP | 公的 |
| [Agentic Applications Top 10](https://genai.owasp.org/2025/12/09/owasp-top-10-for-agentic-applications-the-benchmark-for-agentic-security-in-the-age-of-autonomous-ai/) | OWASP | 公的 |
| [NHI Top 10](https://owasp.org/projects/non-human-identities-top-10) | OWASP | 公的 |
| [Practical AI Agent Security](https://ai.meta.com/blog/practical-ai-agent-security/) | Meta | ベンダー |
| [MCP Security Best Practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices) | MCP | 公式 |
| [Entra Agent ID](https://learn.microsoft.com/en-us/entra/agent-id/what-is-microsoft-entra-agent-id) | Microsoft | 公式 |

## 2. AI を使った攻撃

使ったところ: [facts/ai-powered-attacks.md](facts/ai-powered-attacks.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [AI による諜報活動の阻止](https://www.anthropic.com/news/disrupting-AI-espionage) | Anthropic | ベンダー |
| [LLM Agent Honeypot](https://arxiv.org/abs/2410.13919) | arXiv | 研究 |
| [PSA I-051525-PSA](https://ic3.gov/PSA/2025/PSA250515) | FBI | 公的 |
| [Arup のディープフェイク詐欺](https://scmp.com/news/hong-kong/law-and-crime/article/3263151/uk-multinational-arup-confirmed-victim-hk200-million-deepfake-scam-used-digital-version-cfo-dupe) | SCMP | 報道 |
| [パッケージの幻覚](https://www.usenix.org/conference/usenixsecurity25/presentation/spracklen) | USENIX | 研究 |

## 3. AI の時代の守り方

使ったところ: [facts/ai-for-defense.md](facts/ai-for-defense.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [Phishing Triage Agent](https://learn.microsoft.com/en-us/defender-xdr/phishing-triage-agent) | Microsoft | 公式 |
| [AIxCC Results](https://darpa.mil/news/2025/aixcc-results) | DARPA | 公的 |
| [A summer of security](https://blog.google/innovation-and-ai/technology/safety-security/cybersecurity-updates-summer-2025/) | Google | ベンダー |
| [MCP Configuration Canarytoken](https://docs.canarytokens.org/guide/mcp-token) | Thinkst | 公式 |
| [Beelzebub](https://github.com/beelzebub-labs/beelzebub) | Beelzebub | 公式 |
| [AI Labyrinth](https://blog.cloudflare.com/ai-labyrinth/) | Cloudflare | ベンダー |
| [model-signing 1.0](https://blog.sigstore.dev/model-transparency-v1.0) | Sigstore | 公式 |
| [AI/ML-BOM の手引き](https://cyclonedx.org/guides/OWASP_CycloneDX-Authoritative-Guide-to-AI-ML-BOM-en.pdf) | OWASP CycloneDX | 公的 |
| [C2PA 仕様 2.5](https://spec.c2pa.org/specifications/specifications/2.5/specs/C2PA_Specification.html) | C2PA | 公的 |
