# 多層防御

> - **結論**: 多層防御は「何枚重ねるか」の原則で、数より層どうしの独立性が大事。
> - **読むとき**: 多層防御とゼロトラストの違いを、短くつかみたいとき。
> - **判断ガイド**: [セキュリティ対策](../../guides/security.md)

守りを 1 つに頼らず何層も重ね、どれか 1 つが破られても次の層で止める考え方（defense in depth）の調べもの。
事実（`facts/`）と考察（`design/`）を分けている。

## まとめ

- **多層防御**: 人・技術・運用の対策を重ね、1 枚が破られても次で止める（NIST の定義）
- **層の例**: 物理・ID・境界・ネットワーク・端末とサーバー・アプリ・データ、それに監視と対応、人と運用
- **ゼロトラストとの関係**: 仲間だが別物。
  多層防御は「何枚重ねるか」の原則、ゼロトラストは「場所で信用せず、毎回確かめる」設計の考え方
- **境界型も多層防御の一種**: 層が境目に集まり、内側を信用していた。
  ゼロトラストは層を 1 つ 1 つのアクセスの近くへ寄せた、と捉えるとつながる（考察）
- **数より独立性**: 同じ種類・同じ鍵・同じ管理者の層は、まとめて破られる
- **見つける層も数える**: デセプションやログの監視は、破られた後に効く層

## 文書

- [facts/definition-and-layers.md](facts/definition-and-layers.md): 事実: 定義（NIST・OWASP）・由来（DoD）・層の分け方（Microsoft・CISA）・多様性（SC-29）・スイスチーズモデル
- [facts/zero-trust.md](facts/zero-trust.md): 事実: ゼロトラストの定義と原則（NIST SP 800-207・NSA・CISA の成熟度モデル）と境界型の扱い
- [design/applying.md](design/applying.md): 考察: ゼロトラストとの関係・よくある誤解・SPA と Azure での層の並べ方・新しい対策の位置・見直しの手順
- [references.md](references.md): 参考文献

関連:

- [SPA のトークンの置き場所](../web-security/spa-token-storage.md)（IP 制限に XSS 対策を重ねる）
- [サイバーデセプション](../cyber-deception/README.md)（見つける層）
- [AI の時代に注目されるセキュリティ対策](../ai-era-security/README.md)
- [クラウド開発のアンチパターン](../cloud-antipatterns/facts/security-iam.md)（平らなネットワーク・外周だけの守りなど、クラウドで層を欠く形）
- [ゼロトラストとシフトレフト](../../learning/azure/zt-shiftleft-lecture/README.md)（勉強会の座学資料）
