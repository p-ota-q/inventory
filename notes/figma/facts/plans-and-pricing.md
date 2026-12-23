# 事実: プランと料金（個人・チーム・会社）

> - **結論**: 画面をデザインする人は Full の席が要り、Professional の年払いで月 $16。
>   見るだけなら無料（2026-12-11 の時点）。
> - **読むとき**: Figma のプランと席を選ぶときや、無料プランの制限を確かめるとき。
> - **判断ガイド**: [デザインと上流工程](../../../guides/design.md)

> **事実のまとめ**。
> Figma のプラン・席（シート）の種類・料金・無料プランの制限・プランごとの違いを、出典つきで並べる。
> どれを選ぶかの考察はここに書かない。
> 調べた日: 2026-12-11（ヘルプの記事は 2026-12-23 に全文で確かめ直した。料金ページは開けず、金額は 2026-12-11 のまま）。
> 料金は変わるので、契約の前に [料金ページ](https://www.figma.com/pricing/) で確かめる

## まとめ

- **料金は「プラン」×「席の種類」で決まる**。
  プランは Starter（無料）・Professional・Organization・Enterprise の 4 つ。
  ほかに Education（学生・教員は無料）と Government がある
- **席は 4 種類**: Full（全部の製品で作れる）・Dev（Dev Mode 用）・Collab（FigJam・Slides などとコメント）・View（見るだけ、**無料**）。
  2025-03-11 の改定でこの形になった
- **料金（米ドル、1 席・1 か月あたり）**

  | プラン | Full | Dev | Collab | 払い方 |
  |---|---|---|---|---|
  | Starter | 無料 | — | — | — |
  | Professional | $16 | $12 | $3 | 年払い・月払い |
  | Organization | $55 | $25 | $5 | 年払いのみ |
  | Enterprise | $90 | $35 | $5 | 年払いのみ |

- **Professional の月払いは高くなる**: Full の席は年払いで月 $16、月払いで月 $20（Figma の社員のフォーラムの回答。Dev・Collab の月払いの値段は公式で確かめられなかった）
- **円で払える**: 2023 年 4 月から、新しい有料プランは日本円（JPY）で払える。
  **円の金額は公式ページで確かめられなかった**（二次情報では Professional の Full が年払いで月 ¥2,400・月払いで月 ¥3,000）
- **席ごとに AI クレジットが付く**（Full は Professional 3,000・Organization 3,500・Enterprise 4,250／月。ほかの席は 500／月）。
  詳しくは [AI 機能とクレジット](ai-tools.md)
- **Starter の主な制限**: Design・Sites のファイルが合わせて 3 つ、FigJam 3 つ、Slides 3 つ（下書きは無制限）。
  1 ファイル 3 ページまで。
  版の履歴は 30 日。
  チームのライブラリと Dev Mode はない。
  プロトタイプの変数・条件分岐・パスワードも使えない
- **Organization で増えるもの**: 複数のチーム・組織全体のライブラリ・ブランチとマージ・SSO・非公開のプラグイン
- **Enterprise で増えるもの**: ゲストのアクセスの制限・チームごとの作業場所・デザインシステムのテーマと API・SCIM での席の管理

---

## 1. プランの一覧

| プラン | 対象（公式の説明の要約） | チームの数 | 出典 |
|---|---|---|---|
| Starter | 無料で試す。個人・少人数 | 1 チーム・1 フォルダー（プロジェクト） | [Starter plan overview](https://help.figma.com/hc/en-us/articles/13838684089751-Starter-plan-overview) |
| Professional | 1 人か少人数で、1 つのチームの中でファイルとフォルダーを無制限に使う | 1 チーム・フォルダー無制限 | [Professional plan](https://www.figma.com/professional/)、[Professional plan overview](https://help.figma.com/hc/en-us/articles/13839214115607-Professional-plan-permissions) |
| Organization | 組織全体で製品をデザインする会社。チーム無制限と基本的なセキュリティ | チーム無制限 | [Figma Organization](https://www.figma.com/organization/)、[Organization plan overview](https://help.figma.com/hc/en-us/articles/13839486673559-Organization-plan-overview) |
| Enterprise | 大きな組織。管理・セキュリティ・デザインシステムの機能が多い。営業に問い合わせ | チーム無制限 | [Enterprise plan overview](https://help.figma.com/hc/en-us/articles/13840245466391-Enterprise-plan-overview) |
| Education | 学生と教員は無料（後述） | — | [Figma for Education](https://help.figma.com/hc/en-us/articles/360041061214-Figma-for-Education) |
| Government | 政府機関向け | — | [Figma for Government](https://www.figma.com/government/) |

- 日本語の料金ページでは、Organization を「ビジネス」と表示している（二次情報: [Wise のブログ](https://wise.com/jp/blog/figma-pricing) など）

---

## 2. 席（シート）の種類

席は**人ごと**に割り当てる。
1 人が使える製品は席で決まる。

- **Full**
  - 使える製品: すべて: Figma Design・Figma Make・Figma Draw・Figma Motion・Figma Sites・
    Dev Mode・FigJam・Figma Slides・Figma Buzz・Figma Specs
  - 料金: いちばん高い
- **Dev**
  - 使える製品: Dev Mode・FigJam・Slides・Buzz・Specs。
    Design のファイルは見る・コメントする
  - 料金: 中くらい
- **Collab**
  - 使える製品: FigJam・Slides・Buzz・Specs。
    Design のファイルは見る・コメントする。
    Dev Mode は基本的な検査だけ
  - 料金: 安い
- **View**
  - 使える製品: 見るだけ
  - 料金: **無料**（買う必要がない）

- 出典: [Plans & Pricing](https://www.figma.com/pricing/)、[Compare and manage seats in Figma](https://help.figma.com/hc/en-us/articles/360039960434-Compare-and-manage-seats-in-Figma)
- Make・agent は、Full 以外の席でも**下書き（Drafts）の中だけ**で試せる（[AI 機能とクレジット](ai-tools.md)）
- 有料の席の申請は、先に買った空きの席があるときだけ自動で承認し、なければ**管理者が承認する**のが既定（[Guide to billing at Figma](https://help.figma.com/hc/en-us/articles/29717597009431-Guide-to-billing-at-Figma)）。
  承認を待つ間、申請した席の機能を最大 3 日使える（[Updates to our pricing, seats, and billing experience](https://www.figma.com/blog/billing-experience-update-2025/)）
- 年払いの途中で席を足すと、その席は**月払いの値段で別に請求**される（[Manage billing on the Professional plan](https://help.figma.com/hc/en-us/articles/360041061034-Manage-billing-on-the-Professional-plan)）
- 請求は、割り当てていない席も含めた、買った席の数にかかる。
  人を View の席に移しても、買った席の数は減らない。
  年払いの席は、更新の前に管理画面で数を減らす（Figma で直接買った場合は 30 日前から。注文書で契約した場合は 30〜60 日前に担当者に連絡する）（[Compare and manage seats in Figma](https://help.figma.com/hc/en-us/articles/360039960434-Compare-and-manage-seats-in-Figma)）

---

## 3. 料金

### 米ドル（公式の料金ページ）

| プラン | Full | Dev | Collab | View | 払い方 |
|---|---|---|---|---|---|
| Starter | 無料 | — | — | — | — |
| Professional | $16／月 | $12／月 | $3／月 | 無料 | 年払い・月払い |
| Organization | $55／月 | $25／月 | $5／月 | 無料 | 年払い |
| Enterprise | $90／月 | $35／月 | $5／月 | 無料 | 年払い |

- 出典: [Plans & Pricing](https://www.figma.com/pricing/)、[Professional plan](https://www.figma.com/professional/)、[Figma Organization](https://www.figma.com/organization/)
- 料金ページの $16 は、年払いを月あたりに割った値。
  月払いの Full の席は $20。
  Figma の社員の回答: [Why does the Professional plan price change at checkout?](https://forum.figma.com/report-a-problem-6/why-does-the-professional-plan-price-change-at-checkout-57528)、
  [Full Seat Offers at $16 but I am being charged $20](https://forum.figma.com/report-a-problem-6/full-seat-offers-at-16-but-i-am-being-charged-20-57530)。
  購入画面では年払いを「20% お得」と表示する
- 二次情報では、Professional の月払いは Dev $15・Collab $5 とされる（[Figma Pricing in 2026（usecarly）](https://www.usecarly.com/blog/figma-pricing/)）。
  **公式では確かめられなかった**

### 日本円

- 2023 年 4 月から、新しい Professional・Organization・Enterprise は **GBP・CAD・EUR・JPY・USD** で払える。
  Organization・Enterprise は、営業を通じて通貨を変えられる（[Supported billing currencies](https://help.figma.com/hc/en-us/articles/13496718847255-Supported-billing-currencies)）
- 円の金額は、**公式のページでは確かめられなかった**（このセッションから figma.com を直接開けず、検索の抜粋にも出なかった）
  - 二次情報: Professional の Full が年払いで月 ¥2,400・月払いで月 ¥3,000（[Figma の料金とシートの違い（CG メソッド）](https://cg-method.com/figma/figma-pricing-seats/)、[Figma の料金【2026 年 12 月最新】（kasoudesign）](https://kasoudesign.com/knowledge/figma-pricing-personal/)）
  - 2024〜2025 年の記事には古い金額（ビジネス ¥8,300 など）が残っている。
    記事の日付に注意

### 料金の変遷

- **2023-04**
  - 出来事: 新しい有料プランを 5 通貨で払えるようになる
  - 出典: [Supported billing currencies](https://help.figma.com/hc/en-us/articles/13496718847255-Supported-billing-currencies)
- **2025-03-11**
  - 出来事: 席を Full・Dev・Collab・View の 4 種類に再編。
    Full の席を値上げ（各顧客の、この日以降の最初の更新から）。
    有料の席はすべて FigJam と Slides を含む。
    席の追加は管理者の承認が既定に
  - 出典: [Updates to our pricing, seats, and billing experience](https://www.figma.com/blog/billing-experience-update-2025/)
- **2025-03-11**
  - 出来事: Organization の Full が $45 → $55、Enterprise の Full が $75 → $90（二次情報）
  - 出典: [Figma の料金と権限について（GLASS）](https://glass-inc.jp/media/figma-plan/)
- **2026-03**
  - 出来事: AI クレジットの席ごとの上限を適用し始める（[AI 機能とクレジット](ai-tools.md)）
  - 出典: [Updates to AI Credits in Figma](https://www.figma.com/blog/updates-to-ai-credits-in-figma/)

---

## 4. Starter（無料）の制限

- **ファイル**: 1 つのフォルダーの中に、Design と Sites（2027-02-01 に終了）を合わせて 3 つ・FigJam 3 つ・Slides 3 つ。
  Buzz は今のところ無制限
- **下書き**: 無制限（フォルダーに入れていないファイル）
- **ページ**: 1 ファイル 3 ページまで（FigJam は 1 ページという資料もあり、確かめられなかった）
- **版の履歴**: 30 日
- **ないもの**: チームのライブラリ・Dev Mode・変数のモード・プロトタイプの変数と条件分岐・パスワードでの保護
- **AI クレジット**: 月 500（1 日 150 まで）

- 出典: [Starter plan overview](https://help.figma.com/hc/en-us/articles/13838684089751-Starter-plan-overview)、[Pricing FAQs](https://www.figma.com/pricing-faq/)、[figma.createPage（Plugin API）](https://developers.figma.com/docs/plugins/api/properties/figma-createpage/)
- 有料から Starter に下げたとき、ファイルが上限を超えていると編集できなくなる。
  下書きに移せば使える（コミュニティの回答: [Questions About Figma Plan Cancellation and Re-Subscription](https://forum.figma.com/ask-the-community-7/questions-about-figma-plan-cancellation-and-re-subscription-37014)）

---

## 5. プランごとの主な違い

プロトタイプとデザインシステムに関係するものを中心に並べる。
✓ は使える。

Starter と Professional:

| 機能 | Starter | Professional |
|---|---|---|
| ファイル・フォルダー | 制限あり（上記） | 無制限（1 チーム） |
| 版の履歴 | 30 日 | 無制限 |
| ライブラリ（コンポーネント・スタイル・変数） | — | チームの中 |
| 変数のモード（1 コレクションあたり） | — | 10 |
| プロトタイプの変数・式・条件分岐・複数の動作 | — | ✓ |
| プロトタイプのパスワード | — | ✓ |
| Dev Mode | — | ✓ |
| Code Connect | — | ✓（ライブラリ 1・フレームワーク 1） |
| ブランチとマージ | — | — |
| SSO（SAML） | — | — |
| 非公開のプラグイン | — | — |
| ゲスト（会社のドメインでない人） | — | — |
| チームごとの作業場所・デザインシステムのテーマと API・SCIM での席の管理 | — | — |

Organization と Enterprise:

| 機能 | Organization | Enterprise |
|---|---|---|
| ファイル・フォルダー | 無制限（チーム無制限） | 無制限 |
| 版の履歴 | 無制限 | 無制限 |
| ライブラリ（コンポーネント・スタイル・変数） | 組織全体＋利用の分析 | 組織全体＋利用の分析 |
| 変数のモード（1 コレクションあたり） | 20 | 無制限（拡張コレクションあり） |
| プロトタイプの変数・式・条件分岐・複数の動作 | ✓ | ✓ |
| プロトタイプのパスワード | ✓ | ✓ |
| Dev Mode | ✓ | ✓ |
| Code Connect | ✓（複数のフレームワーク） | ✓ |
| ブランチとマージ | ✓ | ✓ |
| SSO（SAML） | ✓ | ✓ |
| 非公開のプラグイン | ✓ | ✓ |
| ゲスト（会社のドメインでない人） | ✓ | ✓（アクセスを制限できる） |
| チームごとの作業場所・デザインシステムのテーマと API・SCIM での席の管理 | — | ✓ |

- 出典: [Compare Figma plans and features](https://help.figma.com/hc/en-us/articles/360040328273-Compare-Figma-plans-and-features)、[Modes for variables](https://help.figma.com/hc/en-us/articles/15343816063383-Modes-for-variables)、
  [Multiple actions and conditionals](https://help.figma.com/hc/en-us/articles/15253220891799-Multiple-actions-and-conditionals)、[Add password protection to files and prototypes](https://help.figma.com/hc/en-us/articles/5726720100247-Add-password-protection-to-files-and-prototypes)、
  [Code Connect](https://help.figma.com/hc/en-us/articles/23920389749655-Code-Connect)、[Members, guests, and limited access](https://help.figma.com/hc/en-us/articles/4420557314967-Members-versus-guests)、[Plans & Pricing](https://www.figma.com/pricing/)
- Organization から Professional に下げると、ブランチとマージ・ライブラリの分析・組織全体のライブラリとフォント・非公開のプラグインが使えなくなる。
  コミュニティ: [Downgrade from Organization to Professional - branches](https://forum.figma.com/ask-the-community-7/downgrade-from-organization-to-professional-branches-38789)
- プロトタイプの機能のプランごとの違いは [プロトタイプの機能](prototyping.md) にもまとめた

---

## 6. Education（学生・教員）

- **料金**: 無料（確認が要る）
- **中身**: 大学・認定されたブートキャンプ・中等教育（高校）の学生と教員は Professional 相当。
  K-12 は学校・教育委員会を通じて Enterprise 相当
- **申し込み**: 学校のメールで `figma.com/education/apply` から。
  SheerID で確認する。
  高校は学校が発行したアドレスが必須
- **期間**: 学生は 1 年、教員は 2 年（ブートキャンプの学生は 6 か月。K-12 は学校の管理者が決める）。
  在籍していれば申し込み直せる
- **AI・Make**: 大学とブートキャンプだけ。
  K-12・高校は使えない
- **13 歳未満**: 学校が Figma の学校向けの規約に署名する必要がある

- 出典: [Figma for Education eligibility, application, and verification](https://help.figma.com/hc/en-us/articles/360041061214-Figma-for-Education)、[Figma for Education](https://www.figma.com/education/)
