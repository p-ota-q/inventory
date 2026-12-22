# フロントエンド

> - **結論**: 利用は React が圧倒し、使い続けたい割合はシグナルやコンパイラーの方式が高い。
> - **読むとき**: React・Vue・Svelte・Solid・Angular の状況と、脱仮想 DOM の流れを知りたいとき。
> - **判断ガイド**: [言語とフレームワーク](../../../guides/languages.md)

> **事実のまとめ**。
> React・Vue・Svelte・Solid・Angular の 2026 年の状況と、「脱仮想 DOM」の流れを、公式の発表と調査から並べる。
> 調べた日: 2026-12-19（2026-12-21 に見直した）

## まとめ

- **React が最も使われている**: Stack Overflow で 41.5%、State of JS で 83.6%。
  最新は 19.3（2026-09）で、React 20 は出ていない。
  2026 年 2 月に Linux Foundation の下の React Foundation へ移った
- **React は仮想 DOM のまま**: 2025 年 10 月に React Compiler 1.0 が出て、再描画を減らすメモ化を自動にした
- **Vue は仮想 DOM を「やめられる」ようにする途中**: 3.6 の Vapor Mode は、コンポーネントごとに仮想 DOM を使わない描画を選べる。
  ただし 2026-12-18 の時点で 3.6 は RC（rc.20）で、正式版は 3.5.48
- **仮想 DOM を使わない側**: Svelte（コンパイラー）と Solid（シグナル）。
  Solid は State of JS で満足度 1 位を 5 年続けている。
  Angular も v21 から Zone.js 無し（zoneless）が既定になった
- **シグナルの標準化はまだ先**: TC39 の Signals の提案は Stage 1
- **満足度は新しい方式が高く、利用は React が圧倒**: 使い続けたい人は SvelteKit 64.4%、Svelte 59.4%、Solid 55.5%、React 46.7%、Next.js 39.3%

---

## 1. 仮想 DOM とシグナル

### 仮想 DOM の流れ

状態が変わると、コンポーネントを描き直して新しい木（仮想 DOM）を作り、前の木との差分を本物の DOM に当てる。

```mermaid
flowchart TB
  A["状態が変わる"] --> B["コンポーネントを<br>描き直す"]
  B --> C["新しい仮想 DOM<br>の木を作る"]
  C --> D["前の木と<br>差分を取る"]
  D --> E["差分を本物の<br>DOM に当てる"]
```

React の公式は、状態が変わると、そのコンポーネントと子のすべてを描き直す、と書いている（メモ化しない場合）。
React Compiler は、必要なときだけ描き直すよう、メモ化を自動で入れる。

### シグナル（細かい更新）の流れ

値を読んでいる所だけを覚えておき、値が変わったらその所だけを直接更新する。
コンポーネントの関数は 1 回だけ動く。

```mermaid
flowchart TB
  A["シグナルの値が変わる"] --> B["その値を読んでいる<br>所だけを探す"]
  B --> C["その DOM の所だけを<br>直接更新する"]
```

Solid の公式ドキュメントは、仮想 DOM が無いことを次のように書いている。

> There is no virtual DOM and no component re-render

コンポーネントの関数は 1 回だけ動き、中の式が入力の変化に合わせて動き続ける、と続けている。

### 「脱仮想 DOM」の始まり

- 2018-12-27、Svelte の作者の Rich Harris さんが「Virtual DOM is pure overhead」を書いた
- 主張は、仮想 DOM は多くの場合「十分に速い」が、差分を取る作業は本物の DOM の操作に「追加で」かかる、というもの
- Svelte は、何が変わりうるかをビルドのときに知るコンパイラーだ、と説明している

## 2. フレームワークごとの描き方

| フレームワーク | 描き方 | 2026-12 の版 |
|---|---|---|
| React | 仮想 DOM ＋ Compiler | 19.3 |
| Vue 3.5 | 仮想 DOM | 3.5.48 |
| Vue 3.6 Vapor | 仮想 DOM なし | 3.6.0-rc.20 |
| Svelte | コンパイラー ＋ runes | 5.x・Kit 3 |
| Solid | シグナル・仮想 DOM なし | 2.0.5 |
| Angular | シグナル ＋ zoneless | 22.3.4 |

## 3. 各フレームワークの状況

### React

- **19.3**（2026-09-09）: View Transitions・Fragment Refs・Trusted Types などを足した
- **React Compiler 1.0**（2025-10-07）: ビルドのときにメモ化を自動で入れる道具の初の安定版
- **React Foundation**（2026-02-24）: Meta から Linux Foundation の下の財団に移った
- React 20 の発表は見つからなかった

### Next.js

- **16**（2025-10-21）が今のメジャー版。
  **16.5**（2026-12-02）で Turbopack のビルドが速くなり、Go の Route Handler に実験的に対応した
- 2027 年の初めの Next.js 17 で webpack への対応をやめ、Turbopack だけにする（2026-12-16 の発表）
- Next.js 16 の LTS は 2028 年の終わりまで延びた
- State of JS 2025 では、使う人は増えているが満足度は下がっている。
  満足度は 1 位の Astro と 39 ポイントの差

### Vue と Vapor Mode

| 版 | 日付 | 段階 |
|---|---|---|
| 3.6.0-alpha.1 | 2025-07-12 | アルファ |
| 3.6.0-beta.1 | 2025-12-23 | ベータ |
| 3.6.0-rc.1 | 2026-07-18 | RC |
| 3.6.0-rc.20 | 2026-12-18 | RC |
| 3.5.48 | 2026-12-18 | 正式版（Latest） |

GitHub のリリースのページは日付に年を出さないので、年は順番と報道から補った。

使い方は次のとおり。

- **コンポーネントごと**: `<script setup vapor>` と書くと、そのコンポーネントが Vapor になる
- **アプリ全体**: `createVaporApp(App)` で始めると、仮想 DOM の実行時のコードを読み込まない
- **混ぜる**: `vaporInteropPlugin` を入れると、Vapor と仮想 DOM のコンポーネントを入れ子にできる。
  ただし、領域を分けて使うよう勧めている

使えないものもある（rc.1 の説明）。

- Options API
- `app.config.globalProperties`
- `v-memo`
- Vapor だけのアプリでの Suspense（仮想 DOM の Suspense の中には置ける）

ほかの点は次のとおり。

- **リアクティビティ**: `@vue/reactivity` を alien-signals をもとに作り直し、速さとメモリが大きく良くなったとしている
- **速さ**: 第三者のベンチマーク（js-framework-benchmark）で、Solid や Svelte 5 と同じ水準だったとしている（数字は書いていない）
- **安定度**: RC の説明は、機能はそろったとしつつ、一部での使用か小さな新しいアプリに勧めている
- **公式ブログ**: 2024-09-01 の「Announcing Vue 3.5」のあと、新しい記事が無い

### Svelte

- 2026-10-01 に SvelteKit 3 と `sv` 1.0 が出た
- 2026 年 9 月の時点で Svelte 5.57
- 2026 年 12 月の記事で、カスタムレンダラー・Svelte DevTools・adapter-bun を紹介した
- 2026 年 11 月に 10 周年
- 公式ドキュメントは、宣言的なコンポーネントをコンパイラーで「無駄の無い、最適化された JavaScript」に変える、と説明している

### Solid

- 2026-12-06 に solid-js 2.0.5 が出た。
  ただし GitHub の「Latest」の印は 1.9.21（2026-12-12）に付いている
- 公式ドキュメントは 2.0 向けになっている
- State of JS 2025 では、使う人は 10% ほどだが、満足度は 5 年続けて 1 位
- 作者の Ryan Carniato さんは、シグナルの考え方を広めた人として紹介されている

### Angular

- **v22**（2026-06-03）が今のメジャー版。
  最新は 22.3.4（2026-12-16）
- **zoneless**: v21 から、Zone.js を使わない変更の検知が既定になった
- **v22 で安定**: Signal Forms・非同期のシグナル・Angular Aria
- 次の v23 は 2027 年 6 月ごろの予定

### TC39 の Signals の提案

- JavaScript そのものにシグナルを入れる提案
- 2026-12 の時点で Stage 1（README による）
- 2026 年に段階が進んだという記録は見つからなかった

### Ripple

- React と Svelte の元コアメンバーの Dominic Gannaway さんが作る、新しい TypeScript の UI フレームワーク
- 仮想 DOM もシグナルも使わない、と紹介されている（The New Stack、2025 年 12 月）
- State of JS 2025 の自由記述で 34 件の回答があった

## 4. 2025〜2026 年の流れ

```mermaid
flowchart TB
  A["2018 Svelte が<br>仮想 DOM を批判"] --> B["Solid・Svelte 5 が<br>シグナルで細かく更新"]
  B --> C["2025-10 React Compiler 1.0<br>仮想 DOM のまま自動メモ化"]
  B --> D["Angular v21<br>zoneless が既定"]
  B --> E["2025-07〜 Vue 3.6<br>Vapor Mode（RC）"]
  C --> F["2026 React 19.3・<br>React Foundation"]
  E --> G["2026-12 時点で<br>3.6 正式版はまだ"]
```

## 5. 調査の数字

### Stack Overflow 2026

![Stack Overflow 2026 の Web のフレームワークの利用率と継続意向の散布図](../images/so-2026-frontend.svg)

| フレームワーク | 使う | 使い続けたい |
|---|---|---|
| React | 41.5% | 46.7% |
| Next.js | 20.6% | 39.3% |
| Vue.js | 17.2% | 47.2% |
| Angular | 16.0% | 42.1% |
| Svelte | 7.8% | 59.4% |
| Astro | 6.2% | 58.8% |
| SvelteKit | 5.6% | 64.4% |
| Nuxt | 4.4% | 46.5% |
| SolidJS | 1.5% | 55.5% |

### State of JS 2025

- React が最も使われている（83.6%、InfoQ の記事）
- 回答者は JavaScript を使う人だけなので、Stack Overflow（React 41.5%）とは母集団が違う
- 使う順位は、Alpine.js と HTMX が入れ替わったほかは前年と同じ
- 関心が増えたのは Solid と Preact だけ。
  Qwik は満足度の順位を下げ続けている
- 一人がこれまでに使ったフレームワークは平均 2.6 個。
  「毎月フレームワークを乗り換える」という印象はもう当たらない、と書いている
- 困りごとの上位は、覚えることの多さ（1,066 件）とエコシステムの問題（759 件）。
  React は困りごとの一覧の上位にもいる
- メタフレームワークの困りごとでは、React Server Components が 50 件、ハイドレーションが 38 件

## 確認できなかったこと

- js-framework-benchmark の数字（結果のページが JavaScript で描かれていて読めなかった）
- State of JS 2025 のフレームワークごとの割合（Solid の 10% と React の 83.6% のほかは、グラフの画像だけ）
- Angular の公式ブログ（読めなかった）
- 日本で Vue.js と React のどちらが多いかの数字
- Solid 2.0 を正式版とみなしてよいか（GitHub の表示が分かれている）
- 2026-12-21 の見直しでは、Vue と Solid の GitHub のリリースのページの新しい版を読めず、rc.20・3.5.48・2.0.5 を確かめ直せなかった

出典は [参考文献](../references.md#7-フロントエンド) にまとめた。
考察は [これからの見通し](../design/outlook.md#4-脱仮想-dom-の行方) に書いた。
