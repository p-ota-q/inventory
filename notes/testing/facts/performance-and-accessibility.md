# 性能とアクセシビリティのテスト

> - **結論**: 自動の検査で見つかるアクセシビリティの問題は、ベンダーの調査で件数の約 57%。
> - **読むとき**: k6・Lighthouse CI・axe と、Core Web Vitals や WCAG の基準を確かめるとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

> **事実のまとめ**。
> 非機能のうち、自動で確かめやすく、CI に入れやすい「性能（負荷と画面の速さ）」と「アクセシビリティ」の基準と道具を並べる。
> 使い方の考察は [design/nonfunctional-tests.md](../design/nonfunctional-tests.md) に分ける。
> 調べた日: 2026-12-11

## まとめ

- **負荷**: k6 は 2025-05 に 1.0 になった。
  合否は**しきい値**（例: エラー率 1% 未満、95 パーセンタイルが 200 ms 未満）で決まり、外れると終了コードが 0 以外になるので CI で落とせる。
  `check` だけでは落ちない
- **Azure Load Testing** は JMeter と Locust のスクリプトを動かせる。
  失敗の条件を決めて CI から呼べ、Application Insights などのサーバー側の指標と並べて見られる
- **画面の速さ**: Core Web Vitals は LCP・INP・CLS の 3 つ。
  INP は 2024-03 に FID と入れ替わった。
  「良い」の基準は、ページの表示の 75% で LCP 2.5 秒以下・INP 200 ms 以下・CLS 0.1 以下
- **Lighthouse CI** は既定で 1 つの URL を 3 回測って中央値を使い、`assert` で `error` にした項目が外れると CI を落とせる
- **アクセシビリティの基準**: WCAG 2.2（2023-10）で 9 つの達成基準が増え、4.1.1 構文解析が消えた。
  2025-10 に ISO/IEC 40500:2025 になった
- **自動の検査で見つかる量**: Deque の調査（2021）では、問題の**件数**の平均 57%。
  ベンダーの調査で、残りは人が見る必要がある
- **Playwright**: `@axe-core/playwright` で axe の検査を、`toMatchAriaSnapshot` でアクセシビリティツリーの形を確かめられる

関連: [チーム開発・企業での開発の視点（非機能のテスト）](../design/team-and-enterprise-review.md#6-非機能のテスト)、[アクセシビリティの規制](team-and-enterprise.md#5-アクセシビリティ)

---

## 1. 負荷・性能のテスト

### テストの種類（一般的な分け方）

| 種類 | 何を見るか |
|---|---|
| スモーク | 少ない負荷でスクリプトとシステムが動くか |
| 平常の負荷（ロード） | ふだんの量で応答時間とエラー率が目標に入るか |
| ストレス | 平常より多い量で、どこまで耐え、どう壊れるか |
| スパイク | 急に増えたときに耐えるか・戻るか |
| 耐久（ソーク） | 長時間の運転でメモリの漏れや劣化がないか |

- この表は一般的な分け方で、名前は道具や人によって少し違う

### k6

- 2025-05-07 に 1.0 がリリースされた（Grafana）。
  2026-12-23 の時点の最新は v2.4.0（[k6 のリリース](https://github.com/grafana/k6/releases)）
- **しきい値（thresholds）**が合否を決める。
  すべて通れば終了コード 0、1 つでも外れれば 0 以外
- **チェック（checks）**は確認を記録するだけで、終了コードに影響しない。
  チェックで落としたいなら、`checks` の指標にしきい値を付ける（例: `checks: ['rate>0.9']`）
- `abortOnFail: true` で、しきい値を超えた時点で止められる（`delayAbortEval` で最初の数秒を待つ）

```js
import http from 'k6/http';
import { check } from 'k6';

export const options = {
  vus: 10,
  duration: '1m',
  thresholds: {
    http_req_failed: ['rate<0.01'],   // エラー率 1% 未満
    http_req_duration: ['p(95)<200'], // 95% が 200 ms 未満
    checks: ['rate>0.99'],
  },
};

export default function () {
  const res = http.get('https://staging.example.com/api/health');
  check(res, { 'status is 200': (r) => r.status === 200 });
}
```

出典: [k6: Thresholds](https://grafana.com/docs/k6/latest/using-k6/thresholds/)、[Grafana k6 1.0](https://grafana.com/blog/2025/05/07/grafana-k6-1.0-release/)

### Azure Load Testing

- 動かせるのは **Apache JMeter と Locust**（公式は「それ以外の枠組みはまだ対応していない」としている）。
  スクリプトなしで URL を指定する簡単なテストもある
- 失敗の条件（平均応答時間・エラーの数など）を決め、Azure Pipelines・GitHub Actions・Azure CLI から動かせる。
  特定のエラーで自動で止まる（設定を間違えたときの費用の暴走を防ぐ）
- Azure のアプリなら、Application Insights・Container insights のサーバー側の指標を、クライアント側の指標（仮想ユーザー数・応答時間）と同じ画面で見られる
- 出典: [What is Azure Load Testing?](https://learn.microsoft.com/azure/app-testing/load-testing/overview-what-is-azure-load-testing)

---

## 2. 画面の速さ（Web）

### Core Web Vitals

| 指標 | 何を測るか | 良い | 悪い |
|---|---|---|---|
| LCP（Largest Contentful Paint） | 主な内容が表示されるまで | 2.5 秒以下 | 4 秒超 |
| INP（Interaction to Next Paint） | 操作してから画面が反応するまで | 200 ms 以下 | 500 ms 超 |
| CLS（Cumulative Layout Shift） | 表示中のレイアウトのずれ | 0.1 以下 | 0.25 超 |

- ページの表示の **75 パーセンタイル**で判定する
- INP は 2024-03 に FID（First Input Delay）と入れ替わって Core Web Vitals になった
- 出典: [web.dev: Defining the Core Web Vitals thresholds](https://web.dev/articles/defining-core-web-vitals-thresholds)、[web.dev: INP is officially a Core Web Vital](https://web.dev/blog/inp-cwv-launch)

### Lighthouse CI

- `lhci autorun` は、既定で 1 つの URL を **3 回**測り、中央値の結果を使う（`numberOfRuns` で変えられる）
- `assert` で項目ごとに `off`・`warn`・`error` を決め、`error` が外れると 0 以外で終わるので CI を落とせる。
  性能の予算（バジェット）もここで決められる
- Lighthouse の結果は、**そのときの 1 回の測定**（ラボのデータ）。
  利用者の実際の体験（フィールドのデータ）とは別
- 出典: [web.dev: Performance monitoring with Lighthouse CI](https://web.dev/articles/lighthouse-ci)

---

## 3. アクセシビリティ

### WCAG 2.2

- 2023-10-05 に W3C 勧告。
  2025-10-21 に **ISO/IEC 40500:2025** として国際標準になった
- 2.1 から増えた達成基準（9 つ）:

| 達成基準 | レベル |
|---|---|
| 2.4.11 フォーカスが隠されない（最低限） | AA |
| 2.4.12 フォーカスが隠されない（高度） | AAA |
| 2.4.13 フォーカスの見た目 | AAA |
| 2.5.7 ドラッグの動き（ドラッグ以外でも操作できる） | AA |
| 2.5.8 ターゲットの大きさ（最低限） | AA |
| 3.2.6 一貫したヘルプ | A |
| 3.3.7 重複する入力（一度入れたものを再び求めない） | A |
| 3.3.8 認証のアクセシビリティ（最低限）（パズルや記憶だけに頼らない） | AA |
| 3.3.9 認証のアクセシビリティ（高度） | AAA |

- 4.1.1 構文解析（Parsing）は「古くなった」として削除された
- 出典: [W3C: What's New in WCAG 2.2](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/)、[W3C: WCAG 2.2 approved as ISO/IEC international standard](https://www.w3.org/press-releases/2025/wcag22-iso-pas)

### 自動の検査で見つかる量

- Deque の調査（2021-03）: 約 2,000 の監査・1.3 万ページ・約 30 万件の問題で、自動の検査（axe）が見つけたのは、問題の**件数**の平均 **57%**
- 「よく言われる 20〜30%」は、WCAG の達成基準の**数**で数えた場合。
  数え方が違う
- Deque は axe を売っている会社なので、ベンダーの調査。
  よく出る種類の問題が割合を押し上げている可能性がある
- 出典: [Deque: Automated testing study identifies 57 percent of digital accessibility issues](https://www.deque.com/blog/automated-testing-study-identifies-57-percent-of-digital-accessibility-issues)

### Playwright での確かめ方

- `@axe-core/playwright`: ページや一部に axe の検査をかけ、違反の一覧を得る（[team-and-enterprise.md](team-and-enterprise.md#自動の検査) に例）
- `toMatchAriaSnapshot`: ページのアクセシビリティツリー（役割・名前・状態）を YAML で書き、形が合うかを確かめる。
  全部を書かなくてよい（テンプレートは「制約」）。
  `--update-snapshots` で更新できる

```ts
// 見出しと、名前の付いたボタンがあるか（スクリーンリーダーに見える形）を確かめる
await expect(page.getByRole('main')).toMatchAriaSnapshot(`
  - heading "記録を編集" [level=1]
  - button "保存"
`);
```

出典: [Playwright: Aria snapshots](https://playwright.dev/docs/aria-snapshots)
