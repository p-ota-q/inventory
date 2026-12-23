# 多層防御とは

> - **結論**: NIST は多層防御を、人・技術・運用を組み合わせて複数の層に障壁を置く戦略と定義している。
> - **読むとき**: 多層防御の定義・由来・層の分け方の例を、出典つきで確かめるとき。
> - **判断ガイド**: [セキュリティ対策](../../../guides/security.md)

> **事実のまとめ**。
> 多層防御（defense in depth）の定義と由来、層の分け方の例を、公的機関と公式の資料から並べる。
> 調べた日: 2026-12-14（OWASP・Microsoft の資料は 2026-12-23 に確かめ直した）

## まとめ

- 多層防御は、守りを 1 つに頼らず、**複数の対策を重ねる**考え方
- NIST の用語集は「人・技術・運用」を組み合わせ、組織の複数の層に障壁を置く戦略と定義している
- 米国防総省（DoD）は 2000 年ごろ、情報保証の戦略として多層防御をまとめている
- 層の切り方は資料ごとに違う（Microsoft は 7 層、CISA の制御システム向けの手引きは 9 要素）
- ISA/IEC 62443 由来の定義は、**種類の違う技術を重ねる**ことを求めている
- 安全工学の「スイスチーズモデル」も同じ考え方で、穴（弱点）が重なったときに事故が起きる

---

## 1. 定義

### NIST の用語集

NIST の用語集（CSRC Glossary）には、出典の違う定義が 4 つ載っている。
SP 800-53 Rev. 5 の定義は次のとおり。

> An information security strategy that integrates people, technology, and operations capabilities
> to establish variable barriers across multiple layers and missions of the organization.

日本語にすると「人・技術・運用の力を組み合わせ、組織の複数の層と任務にわたって、さまざまな障壁を置く情報セキュリティの戦略」。
技術だけでなく、人と運用も層に数えているのが要点。

NISTIR 8183（ISA/IEC 62443 を引いたもの）の定義は、もう少し具体的。

> The application of multiple countermeasures in a layered or stepwise manner to achieve security objectives.

続けて「1 つの技術が見逃した攻撃を別の技術で捕まえるため、**種類の違う（heterogeneous）技術**を、よくある攻撃の経路に重ねる」と書いている。

出典: [NIST CSRC Glossary: defense-in-depth](https://csrc.nist.gov/glossary/term/defense_in_depth)

### 似た言葉: defense-in-breadth

同じ用語集に defense-in-breadth（多面防御）もある。
こちらは、システムの一生（設計・調達・運用・廃棄）を通して弱点を見つけ、減らす活動を指す。
多層防御が「重ねる深さ」なら、こちらは「時間と範囲の広さ」と考えると区別しやすい。

出典: [NIST CSRC Glossary: defense-in-breadth](https://csrc.nist.gov/glossary/term/defense_in_breadth)

### OWASP

OWASP の Developer Guide は、セキュリティの原則の 1 つに多層防御を挙げている。

- 攻撃への防御を、複数のセキュリティの対策で行う
- 目的は「1 か所が破られたら全部が破られる」所を無くすか、減らすこと
- 1 つの層が足りなくても、**種類の違う**守りがあれば、別の層が全体の侵害を防げることがある

出典: [OWASP Developer Guide: Security principles](https://devguide.owasp.org/en/02-foundations/03-security-principles/)

---

## 2. 由来

日本語では「縦深防御」とも訳す。
情報セキュリティでは、米国の国防総省が 2000 年ごろ、この名前で情報保証の戦略をまとめている。

統合参謀本部（The Joint Staff）の冊子「Information Assurance through DEFENSE IN DEPTH」の要点は次のとおり。

- 多層防御は、**人・運用・技術**の力を組み合わせる
- 守る所を 4 つに分ける
  - ネットワーク（拠点どうしをつなぐもの）
  - 拠点の境界（enclave boundary）
  - 拠点の中の計算環境（端末・サーバー）
  - 支えるインフラ（鍵の管理・検知と対応）

NIST の定義の「人・技術・運用」は、この流れを引いている。

出典: [Information Assurance through DEFENSE IN DEPTH（DTIC）](https://apps.dtic.mil/sti/pdfs/ADA377569.pdf)

---

## 3. 層の分け方の例

### Microsoft の 7 層

Microsoft Learn の Azure の入門は、外側から内側へ 7 つの層を並べている。

| 層 | 主な対策 |
|---|---|
| 物理 | データセンターの入館 |
| ID とアクセス | アクセスと変更の制御 |
| 境界 | DDoS 対策・ファイアウォール |
| ネットワーク | 分割・通信の制限 |
| コンピューティング | VM への接続の制御 |
| アプリケーション | 脆弱性の無いコード |
| データ | データへのアクセスの制御 |

狙いは「権限の無い人に情報を盗ませない」ことで、外側が破られても内側の層で止める。

出典: [Microsoft Learn: Describe defense-in-depth](https://learn.microsoft.com/training/modules/describe-azure-identity-access-security/8-describe-defense-depth)

### CISA の制御システム向けの 9 要素

CISA（当時は DHS の NCCIC/ICS-CERT）の推奨手引き（2016-09）は、工場や電力などの制御システム向けに 9 つの要素を挙げている。

- **リスク管理**: 脅威の洗い出し・資産の台帳
- **セキュリティの設計**: 基準・方針・手順
- **物理**: 機器の施錠・入室の管理
- **ネットワークの構成**: ゾーン・DMZ・VLAN
- **ネットワークの境界**: ファイアウォール・一方向の装置・踏み台
- **ホスト**: パッチと脆弱性の管理
- **監視**: 侵入検知・監査ログ・SIEM
- **委託先の管理**: サプライチェーン・クラウド
- **人**: 方針・手順・教育

技術の層だけでなく、リスク管理・委託先・人を同じ並びに置いているのが特徴。
手引きは「複数の層は、重要なシステムへの直接の攻撃を防ぐ助けになる」と書いている。

出典: [CISA: Improving ICS Cybersecurity with Defense-in-Depth Strategies](https://www.cisa.gov/sites/default/files/2023-01/NCCIC_ICS-CERT_Defense_in_Depth_2016_S508C.pdf)

---

## 4. 層の重ね方についての指針

### 種類を変える（SP 800-53 SC-29）

NIST SP 800-53 Rev. 5 には、管理策「SC-29 Heterogeneity（多様性）」がある。
システムの部品に、種類の違う技術を使うことを求めている。

- 1 つの製品が破られたときの被害を小さくできる
- 同じ原因でまとめて壊れる（共通の故障）のを避けられる。
  サプライチェーン攻撃もここに含まれる
- 攻撃者が、1 つの手口を使い回しにくくなる
- ただし、種類を増やすと複雑さと管理の手間が増え、設定の間違いにつながることもある

出典: [NIST SP 800-53 Rev. 5](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-53r5.pdf)・[SC-29 の本文（CSF Tools）](https://csf.tools/reference/nist-sp-800-53/r5/sc/sc-29/)

### スイスチーズモデル

心理学者の James Reason が、事故の起き方を説明するのに使った図。
医療や航空の安全で広く使われている。

- 守りの層は、それぞれ穴（弱点）のあるチーズの薄切りのようなもの
- 被害が出るのは、いくつもの層の穴が**たまたま一直線に並んだ**とき
- 穴には 2 種類ある
  - その場の人の間違い（active failures）
  - 設計や管理の判断が残した、隠れた弱点（latent conditions）

情報セキュリティの多層防御も、同じ形で説明できる。
層の数よりも、穴が同じ場所に並ばないこと（層どうしが別々の理由で壊れること）が大事になる。

出典: [Reason, J. Human error: models and management（2000）](https://pmc.ncbi.nlm.nih.gov/articles/PMC1070929)

### CSP は「2 枚目の層」

OWASP の CSP のチートシートは、CSP を多層防御の層として位置づけている。

- 強い CSP は、XSS などに対する効果の大きい **2 枚目の層**になる
- CSP を XSS に対する唯一の守りにしてはいけない
- まず XSS そのものを防ぎ、その上に CSP を足す

出典: [OWASP Content Security Policy Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html)
