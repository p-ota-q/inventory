# ゼロトラストと多層防御

> - **結論**: ゼロトラストはネットワークの場所で信用を決めない考え方で、多くの組織は境界型と混ぜて長く運用する。
> - **読むとき**: ゼロトラストの原則を、NIST・NSA・CISA の資料で確かめるとき。
> - **判断ガイド**: [セキュリティ対策](../../../guides/security.md)

> **事実のまとめ**。
> ゼロトラストの定義と原則を NIST・NSA・CISA の資料から並べ、多層防御とどこが重なるかを見る。
> 調べた日: 2026-12-14

## まとめ

- ゼロトラストは、**ネットワークの場所で信用を決めない**考え方（NIST SP 800-207、2020-08）
- NSA は原則を 3 つに絞っている: 「決して信用せず必ず確かめる」「侵入されている前提」「はっきり確かめる」
- NSA は、昔の境界型の守りを「**ばらばらの技術を何層も重ねたもの**」と呼び、足りなかったとしている
- CISA の成熟度モデル 2.0（2023-04）は、ID・端末・ネットワーク・アプリ・データの 5 つの柱で進み具合を測る
- NIST は、ほとんどの組織が**境界型とゼロトラストを混ぜた形**で長く運用すると書いている
- 読んだ一次資料の本文には、多層防御という言葉は出てこない。
  両者の関係の整理は [考察](../design/applying.md) に書いた

---

## 1. NIST SP 800-207

NIST SP 800-207「Zero Trust Architecture」（2020-08）が、よく引かれる定義の元。

- **ゼロトラスト（ZT）**: リクエストごとに、最小の権限でアクセスを決めるときの不確かさを減らすための考え方の集まり
- **ゼロトラストアーキテクチャ（ZTA）**: ゼロトラストの考え方を使った、組織のセキュリティの計画

### 7 つの原則

1. データとサービスは、すべて守る対象（リソース）として扱う
2. ネットワークの場所に関係なく、すべての通信を守る
3. アクセスはセッションごとに、最小の権限で与える
4. アクセスは、観測した属性にもとづく動的なポリシーで決める
5. 組織は、自分の資産の健全さと安全の状態を監視する
6. 認証と認可は動的に行い、厳しく強制する
7. 資産とネットワークの状態をできるだけ集め、守りの改善に使う

### 境界型について

- 「組織の境界がはっきりしなくなった」「境界の守りだけでは足りないと分かった」と書いている
- 社内のネットワーク全体を「暗黙に信用する範囲」にしない
- 一方で、境界のファイアウォールは、インターネットからの攻撃を止める入口として今も役に立つと認めている
- ほとんどの組織は、**ゼロトラストと境界型を混ぜた形**で、期限なく運用することになる
- 移行は、インフラを丸ごと置き換えるのではなく「旅」であり、少しずつ進めるものとしている

出典: [NIST SP 800-207](https://nvlpubs.nist.gov/nistpubs/specialpublications/NIST.SP.800-207.pdf)

---

## 2. NSA の手引き

NSA の「Embracing a Zero Trust Security Model」（2021-02）は、原則を 3 つにまとめている。

- **Never trust, always verify**: 利用者・端末・アプリ・データの流れを、すべて信用しないものとして扱う
- **Assume breach**: 攻撃者がすでに中にいる前提で、資源を運用し守る
- **Verify explicitly**: すべての資源へのアクセスを、複数の属性を使って一貫したやり方で確かめる

この手引きは、従来の守りを次のように評している。

> Traditional perimeter-based network defenses with multiple layers of disjointed security technologies

「ばらばらのセキュリティ技術を何層も重ねた、従来の境界型の守り」は、今の脅威に応えられなかった、という評価。
層を重ねること自体ではなく、**層どうしがつながっていないこと**と**境界に頼ること**を問題にしている。

出典: [NSA: Embracing a Zero Trust Security Model](https://media.defense.gov/2021/Feb/25/2002588479/-1/-1/0/CSI_EMBRACING_ZT_SECURITY_MODEL_UOO115131-21.PDF)

### 実装の手引き（2026 年）

NSA は 2026 年に、進め方を段階ごとに書いた「Zero Trust Implementation Guidelines（ZIG）」を出している。
2026-12-23 に、検索結果の抜粋で確かめた。

- 2026-01-14: 入門（Primer）と、現状を調べる段階（Discovery Phase）
- 2026-01-30: Phase One と Phase Two。
  国防総省（Department of War）の目標の水準に届くための活動を並べる
- 2026-05-28: 4 つをまとめたページを公開

原則は、上の 3 つと同じ。

出典: [NSA: 最初の手引きの発表](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4378980/nsa-releases-first-in-series-of-zero-trust-implementation-guidelines/)・[NSA: まとめのページの発表](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4496862/nsa-launches-zero-trust-implementation-guidelines-resource-webpage/)

---

## 3. CISA の成熟度モデル

CISA の Zero Trust Maturity Model 2.0（2023-04）は、進み具合を測る枠組み。
2026-06 の CISA の手引きも 2.0 を引いていて、次の版は見つからなかった（2026-12-23 に確認）。

| 区分 | 中身 |
|---|---|
| 5 つの柱 | ID・端末・ネットワーク・アプリとワークロード・データ |
| 横断の 3 能力 | 可視化と分析・自動化・ガバナンス |
| 4 つの段階 | 従来・初期・発展・最適 |

柱の並びは、多層防御の層の並び（[Microsoft の 7 層](definition-and-layers.md) など）とよく似ている。
違いは、柱ごとに「どこまで自動で、細かく、毎回確かめているか」で段階を付ける点。

出典: [CISA: Zero Trust Maturity Model](https://cisa.gov/zero-trust-maturity-model)・[Microsoft Learn: CISA ZTMM の概要](https://learn.microsoft.com/en-us/security/zero-trust/cisa-zero-trust-maturity-model-intro)
