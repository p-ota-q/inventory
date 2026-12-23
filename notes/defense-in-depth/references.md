# 参考文献

> - **結論**: 公的・公式・論文・第三者に分けた、多層防御とゼロトラストの出典の一覧。
> - **読むとき**: このフォルダーの文書の根拠をたどるとき。
> - **判断ガイド**: [セキュリティ対策](../../guides/security.md)

このフォルダーの文書で使った資料の一覧。
発行元と資料の種類を付けた。

- 調べた日: 2026-12-14（一部は 2026-12-23 に確かめ直した）
- 調べ方: Web 検索で探し、ページや PDF そのものを開いて確かめた。
  NSA の実装の手引きだけは、検索結果の抜粋で確かめた
- 種類の見方
  - **公的**: 公的機関・非営利の団体の資料
  - **公式**: 製品を出している会社のドキュメント
  - **論文**: 学術誌の記事
  - **第三者**: 公的な資料の本文を載せ直している、別の団体のサイト

---

## 1. 多層防御の定義と層

使ったところ: [facts/definition-and-layers.md](facts/definition-and-layers.md)・[design/applying.md](design/applying.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [用語集: defense-in-depth](https://csrc.nist.gov/glossary/term/defense_in_depth) | NIST | 公的 |
| [用語集: defense-in-breadth](https://csrc.nist.gov/glossary/term/defense_in_breadth) | NIST | 公的 |
| [SP 800-53 Rev. 5](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-53r5.pdf) | NIST | 公的 |
| [SC-29 の本文](https://csf.tools/reference/nist-sp-800-53/r5/sc/sc-29/) | CSF Tools | 第三者 |
| [DEFENSE IN DEPTH の冊子](https://apps.dtic.mil/sti/pdfs/ADA377569.pdf) | 米統合参謀本部 | 公的 |
| [ICS の多層防御の手引き](https://www.cisa.gov/sites/default/files/2023-01/NCCIC_ICS-CERT_Defense_in_Depth_2016_S508C.pdf) | CISA | 公的 |
| [Security principles](https://devguide.owasp.org/en/02-foundations/03-security-principles/) | OWASP | 公的 |
| [CSP Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html) | OWASP | 公的 |
| [Describe defense-in-depth](https://learn.microsoft.com/training/modules/describe-azure-identity-access-security/8-describe-defense-depth) | Microsoft | 公式 |
| [Human error: models and management](https://pmc.ncbi.nlm.nih.gov/articles/PMC1070929) | Reason（2000） | 論文 |

CSF Tools は NIST の管理策を読みやすく載せている第三者のサイトで、本文は SP 800-53 と同じ。

## 2. ゼロトラスト

使ったところ: [facts/zero-trust.md](facts/zero-trust.md)・[design/applying.md](design/applying.md)

| 資料 | 発行元 | 種類 |
|---|---|---|
| [SP 800-207](https://nvlpubs.nist.gov/nistpubs/specialpublications/NIST.SP.800-207.pdf) | NIST | 公的 |
| [Embracing a Zero Trust Security Model](https://media.defense.gov/2021/Feb/25/2002588479/-1/-1/0/CSI_EMBRACING_ZT_SECURITY_MODEL_UOO115131-21.PDF) | NSA | 公的 |
| [ZIG の最初の発表](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4378980/nsa-releases-first-in-series-of-zero-trust-implementation-guidelines/) | NSA | 公的 |
| [ZIG のまとめのページの発表](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4496862/nsa-launches-zero-trust-implementation-guidelines-resource-webpage/) | NSA | 公的 |
| [Zero Trust Maturity Model](https://cisa.gov/zero-trust-maturity-model) | CISA | 公的 |
| [CISA ZTMM の概要](https://learn.microsoft.com/en-us/security/zero-trust/cisa-zero-trust-maturity-model-intro) | Microsoft | 公式 |

CISA の成熟度モデルの PDF は取得できなかったため、柱の名前と公開の時期は Microsoft の解説で確かめた。
