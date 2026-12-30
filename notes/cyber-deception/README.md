# サイバーデセプション

> - **結論**: おとりは誤検知が少なく侵入の後に強いが、侵入そのものは防がない。
> - **読むとき**: ハニーポットやハニートークンで何ができるかを、短くつかみたいとき。
> - **判断ガイド**: [セキュリティ対策](../../guides/security.md)

攻撃者に偽物（おとり）を触らせて、侵入を早く見つける守り方の調べもの。
事実（`facts/`）と考察（`design/`）を分けている。

## まとめ

- **デセプション**: 本物の利用者は触らない偽のサーバー・アカウント・鍵・ファイルを置き、触られたら知らせる
- **強み**: 正しい利用者は触らないので、知らせが来れば「ほぼ黒」。
  誤検知が少なく、侵入した後の動き（横展開・偵察）に強い
- **限界**: 侵入を防ぐものではない。
  攻撃者がおとりを避ければ何も起きない
- **一人で始めるなら**: まず Canarytokens の偽の鍵やファイルを置き、次に OpenCanary を 1 台立てる（考察）
- **AI の時代**: AI エージェントは見つけたものを何でも試す。
  そのため、偽の MCP 設定のような「AI 向けのおとり」が出てきた

## 文書

- [facts/overview.md](facts/overview.md): 事実: 定義（NIST・MITRE Engage）・おとりの種類・長所と限界
- [facts/tools.md](facts/tools.md): 事実: OSS（OpenCanary・T-Pot・Canarytokens・Beelzebub・Galah）と商用製品
- [design/adoption-and-lab.md](design/adoption-and-lab.md): 考察: 入れる順番・運用・注意すること・自分のラボで試す手順
- [references.md](references.md): 参考文献

関連:

- [多層防御](../defense-in-depth/README.md)（デセプションは「見つける層」に入る）
- [AI の時代に注目されるセキュリティ対策](../ai-era-security/README.md)（AI エージェント向けのおとりも含む）
- [構成まで含めたセキュリティ検査](../security-scanning/README.md)
