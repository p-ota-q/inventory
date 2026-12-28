# AI レビューで自動マージする手段

> - **結論**: PR-Agent を GitHub Actions で動かし、Gemini API でレビューする。
>   Google AI Pro に付く月 $10 分の API クレジットを使える。
> - **読むとき**: PR を別の AI にレビューさせ、問題がなければ人を待たずにマージしたいとき。
> - **判断ガイド**: [AI ツール](../../guides/ai.md)

個人のリポジトリで、PR を作った AI とは別の AI がレビューし、その結果を合図に自動でマージする手段を比べた。

- 確かめた日: 2026-12-28（出典のリンクは、断りがなければこの日に公式のページを読んだもの）
- 前提: 個人アカウントの GitHub Free、公開リポジトリが中心、PR は Claude Code が作る
- 「追加の月額」は、Google AI Pro と Claude Pro を契約している場合の、上乗せの額
- 金額は税抜きの米ドル

## まとめ

- **第 1 案**: PR-Agent ＋ Gemini API の有料キー。
  Google AI Pro の月 $10 分のクレジットを当てる。
  非公開リポジトリでも使え、PC は要らない
- **第 2 案**: 同じ仕組みで、キーだけを Gemini API の無料枠にする。
  公開リポジトリ専用で、PR が多いときの逃げ道になる
- **Pro の「エージェントの枠」は CI に向かない**: `agy` のログインは、GitHub の実行環境に持ち込む公式の手順がない。
  使えるのは枠ではなく、別に付く API クレジットのほう
- **PR-Agent の承認は、既定のままでは厳しすぎる**: 直近の PR に当てると、条件を通るのは 3 割ほど。
  行数の上限を上げると、inventory で 6 割、toggle-academy で 9 割弱になる
- **CodeRabbit は量が合わない**: スター 10 未満は手動起動になることがあり、1 時間 1〜10 件の上限もある
- **#137 と #226 は作り直さなくてよい**: 判定の仕組みは残し、レビュー役の名前と設定だけ差し替える
- **通しでは動かしていない**: 確かめたのは資料とコード、直近の PR での条件の判定まで。
  レビューの質と実際の料金は、導入のときに見る

## PR の数の見積もり

GitHub の API で、2026-12-28 に数えた（Dependabot の PR は除く）。

| 項目 | inventory | toggle-academy |
|---|---|---|
| 12 月に作られた PR | 99 | 165 |
| 数えた期間 | 28 日 | 6 日（12-23 に開始） |
| 1 日の最多 | 29 | 62 |
| PR あたりの push（平均） | 1.8 | 2.3 |
| 差分のトークン（平均の概算） | 約 14,000 | 約 10,000 |

ここから、2 つの場合を置く。

- **12 月の実績**: 月 約 300 PR。
  push のたびにレビューすると 約 600 回
- **今の勢いが続く**: toggle-academy が 1 日 27 件のまま進むと、月 約 930 PR。
  push のたびなら 約 2,100 回

toggle-academy は始まって 6 日なので、多いほうの数字はぶれが大きい。
非公開リポジトリの PR は数えていない。

### 1 回のレビューの重さ

1 回を、入力 25,000・出力 4,000 トークン（考える分を含む）と置いた。

- 差分の平均に、指示・PR の説明・前後のコードを足した仮定。
  実測ではない
- 差分のトークンは、英数字 4 字で 1、日本語 1 字で 0.9 として概算した。
  60,000 を超える差分は 60,000 で切った
- 導入したら、最初の 20 件ほどの実際の使用量で計算し直す

### モデルごとの月額

列の数字は、月のレビューの回数。

| モデル | 1 回 | 300 回 | 600 回 | 2,100 回 |
|---|---|---|---|---|
| Gemini Hydrogen | $0.068 | $20 | $41 | $142 |
| Gemini Hydrogen（Flex） | $0.034 | $10 | $20 | $71 |
| Gemini 3.5 Flash-Lite | $0.018 | $5 | $11 | $37 |
| Gemini 3.5 Flash-Lite（Flex） | $0.009 | $3 | $5 | $18 |
| GPT-6 Luna | $0.005 | $1 | $3 | $9 |
| Claude Haiku 5.5 | $0.005 | $1 | $3 | $9 |
| Claude Sonnet 5.6 | $0.090 | $27 | $54 | $189 |

- Flex は、1〜15 分ほど待つ代わりに半額になる枠。
  混んでいると 503 で失敗するので、やり直しが要る
- 月 $10 のクレジットで回せるのは、Hydrogen の Flex で約 300 回、3.5 Flash-Lite の Flex で約 1,100 回
- 930 回（多い場合に、1 PR で 1 回だけレビュー）なら、Hydrogen の Flex で $31、3.5 Flash-Lite の Flex で $8
- Gemini 4 の世代は、2027-01-12 からキャッシュの書き込みが入力の 1.25 倍になる。
  上の表には入れていない

単価の出典:
[Gemini API](https://ai.google.dev/gemini-api/docs/pricing)・[Flex](https://ai.google.dev/gemini-api/docs/flex-inference)・[OpenAI API](https://developers.openai.com/api/docs/pricing)・[Claude API](https://platform.claude.com/docs/en/about-claude/pricing)

## 手段の早見表

「合図」は、承認か CI の合否を自動マージの条件にできるか。
「実績時」は月 300 PR・600 回のとき。

| 手段 | 追加の月額（実績時） | 非公開 | 合図 | PC なし |
|---|---|---|---|---|
| PR-Agent ＋ Gemini 有料キー | $0〜31 | ○ | ○ 承認 | ○ |
| PR-Agent ＋ Gemini 無料枠 | $0 | × | ○ 承認 | ○ |
| run-gemini-cli | API の料金 | ○ | △ 自作 | ○ |
| Antigravity CLI を PC で | $0 | ○ | △ 自作 | × |
| Antigravity のクラウド定期実行 | $0 | ○ | △ 未確認 | ○ |
| Claude Code の GitHub Action | $0 | ○ | △ 自作 | ○ |
| Claude Code のクラウド予約タスク | $0 | ○ | △ 自作 | ○ |
| Codex（ChatGPT Plus） | $20 | ○ | △ 自作 | ○ |
| codex-action（API キー） | 約 $3 | ○ | △ 自作 | ○ |
| CodeRabbit（公開は無料） | $0 | × | ○ 承認 | ○ |
| CodeRabbit Essentials | 約 $600 | ○ | ○ 承認 | ○ |
| GitHub Copilot Pro | 約 $145 | ○ | ○ 承認 | ○ |

- 「非公開 ×」は、使えないか、使うべきでないもの
- Gemini 有料キーの幅は、3.5 Flash-Lite の Flex（$5）から Hydrogen の標準（$41）までから、クレジット $10 を引いたもの
- codex-action は GPT-6 Luna の API の料金。
  上位のモデルなら Sonnet と同じくらいになる
- CodeRabbit Essentials は 1 回 $1（25 ファイルまで）、Copilot は軽い Lite で 1 回 約 $0.25 として計算した

Claude を使う 2 つは、PR を作った AI と同じ会社のモデルになる。
「別の AI」という条件には弱い。

## Gemini を使う手段

### Google AI Pro で使える枠

Pro には、性質の違う枠が 3 つある。

| 枠 | 使える場所 | CI から |
|---|---|---|
| Antigravity の枠 | 公式アプリ・CLI・クラウド | × |
| AI Studio の 1 日の枠 | AI Studio の画面 | × |
| API クレジット 月 $10 | 有料の API キー | ○ |

API クレジットの決まりは、次のとおり（[Google AI plans](https://ai.google.dev/gemini-api/docs/google-ai-plans)）。

- AI Studio の「Claim monthly credits」から受け取る。
  受け取った分は 12 か月使える
- 有料キーなら、外のアプリからの Gemini API の呼び出しにも使える
- 新しい前払いの請求先を作ると、最初に $5 ほどの入金が要る。
  入金の残高が $0 になると、クレジットも止まる
- 対象は、契約した本人の個人アカウントだけ。
  家族の共有と AI Plus は対象外
- 月ごとの上限額をプロジェクトに付けられる。
  反映に 10 分ほど遅れ、その間は超えることがある（[Billing](https://ai.google.dev/gemini-api/docs/billing)）

### PR-Agent と Gemini 有料キー

[PR-Agent](https://github.com/The-PR-Agent/pr-agent) は、MIT ライセンスのレビューの道具。
Qodo が作り、今はコミュニティが保守している。
GitHub Actions で動き、Gemini を含む多くのモデルを選べる。

- **費用**: 道具は無料。
  Gemini API の料金だけで、クレジットの範囲なら追加は $0
- **合図**: `enable_auto_approval` を有効にすると、**レビューしたコミットそのもの**を承認する（既定では無効）
- **承認の条件**: 厳しい。
  くわしくは[次の節](#pr-agent-が承認する条件)
- **非公開**: 使える。
  有料キーで送った内容は、製品の改善に使われない（[料金の表](https://ai.google.dev/gemini-api/docs/pricing)）
- **規約**: API キーは外部のアプリから使うためのもので、CI での利用に問題は見当たらない
- **手間**: 中。
  キーをシークレットに入れ、ワークフローを 1 本足す

配布されている 0.51.0（2026-11-30）のコードにも、承認の機能と `gemini-4-hydrogen` の定義があることを確かめた。

### PR-Agent が承認する条件

AI が「懸念なし」と言うだけでは承認しない。
次の機械の条件も、全部そろう必要がある（[review の文書](https://github.com/The-PR-Agent/pr-agent/blob/main/docs/docs/commands/review.md)）。

- レビューの時点で、ほかの CI が全部合格している
- 変更が 100 行以内（設定で変えられる）
- ワークフロー・`package.json` などの注意するファイルを変えていない
- 危ない形の変更（認証や鍵の語・関数の削除など）と、ファイルの削除がない
- 画像や lock など、レビューの対象外のファイルを含まない
- 取り込み先のブランチで、同じファイルが先に変わっていない

0.51.0 の判定のコードに、両リポジトリの直近 80 件ずつを当てた結果。
AI の判定と、CI・取り込み先の条件は含まない。

| 条件 | inventory | toggle-academy |
|---|---|---|
| 既定のまま（100 行まで） | 27 件（34%） | 22 件（28%） |
| 行数の条件を外す | 49 件（61%） | 69 件（86%） |

- 行数の上限は上げる。
  1,000 行までで、inventory の 74%・toggle-academy の 94% が入る
- inventory で外れた理由の多くは、`.github/` や `package.json` の変更。
  #137 でも `.github/` を変える PR は手でマージする決まりなので、多くは重なる
- 残りは承認が付かずに待つ。
  数が多くて困るなら、下の自作に替える

### 自作のスクリプトにする場合

判定の条件を自分で決めたいときの、次の手。

- 差分を Gemini API に 1 回送り、結果を JSON で受けて、承認か「直しを求める」レビューを付ける
- `auto-merge.ts` と同じ TypeScript で書ける。
  道具を何も渡さないので、差分に混ざった指示でコマンドが動くこともない
- 差分の分割・再試行・コメントの重複を防ぐ処理は、自分で保守することになる

### Gemini API の無料枠

キーを、請求先を付けないプロジェクトのものに替えるだけで、同じ仕組みが動く。

- **モデル**: Gemini Hydrogen・Helium・3.8 Flash・3.5 Flash-Lite などは、無料枠の料金が「Free of charge」
- **上限**: 主なモデルの 1 日の回数は、公式の文書に載っていない。
  [AI Studio の画面](https://aistudio.google.com/rate-limit)で自分のプロジェクトの値を見る（未確認）
- **1 日 250 回という数字**: [Gemini CLI の文書](https://github.com/google-gemini/gemini-cli/blob/main/docs/resources/quota-and-pricing.md)に、無料キー・Flash だけの上限として残っている。
  今のモデルに当てはまるかは確かめられなかった
- **データ**: 送った内容は製品の改善に使われ、人が読むことがある。
  規約は、機密や個人の情報を送らないよう求めている（[規約](https://ai.google.dev/gemini-api/terms)）

そのため、非公開リポジトリでは使わない。
1 日の最多は 62 PR・約 140 回だったので、250 回の上限なら収まる計算になる。

### run-gemini-cli

Google の公式の [GitHub Action](https://github.com/google-github-actions/run-gemini-cli) で、PR レビューの見本もある。

- API キー・Vertex AI・Gemini Code Assist（企業向け）で動く。
  Google AI Pro のログインは使えない
- 中で動く Gemini CLI は、企業向けの位置づけに変わった。
  README に「Gemini 4 以降に最適化していない」とある（[Gemini CLI](https://github.com/google-gemini/gemini-cli)）
- 見本はコメントを付けるもので、承認か合否にする部分は自分で足す

新しく始めるなら選ばない。

### Antigravity CLI を PC で動かす

`agy -p` で、画面なしの実行ができる。
Pro の枠を使うので、追加の料金はない。

- **規約**: 改造していない `agy` を画面なしで動かすことは、明記して認められている。
  OAuth のトークンを公式の実行環境の外で使うことと、枠の共有は禁止（[規約](https://antigravity.google/terms)・[FAQ](https://antigravity.google/docs/faq/)）
- **CI には向かない**: 画面なしの実行は、先に済ませたログインを使う。
  ログインが無い環境ではエラーで終わる（[Headless mode](https://antigravity.google/docs/cli/headless/)）
- **公式が CI に勧める形**: API キーで動かす。
  この場合は Pro の枠ではなく、API の料金になる（[認証](https://antigravity.google/docs/install)）
- **PC が止まると、レビューも止まる**
- **上限**: 5 時間ごとと週ごと。
  具体的な回数は公開されていない（[プラン](https://antigravity.google/docs/plans)）

PC をセルフホストのランナーにする形は避ける。
GitHub は、公開リポジトリではほぼ使うべきでないとしている（[安全な使い方](https://docs.github.com/en/actions/reference/security/secure-use)）。
動かすなら、PC から定期的に PR を見に行くスクリプトにする。

### Antigravity のクラウド定期実行

Remote Agents の Automations は、PC が止まっていても、クラウドで予定どおりに動く。
Google AI Pro から使える（[Remote Agents](https://antigravity.google/docs/remote-agents/)）。

- 起動は時刻だけ。
  PR をきっかけに動かす方法は、文書に見当たらない
- GitHub には、自分のアカウントの OAuth でつなぐ。
  PR の作者も自分なら、[自分の PR は承認できない](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/approving-a-pull-request-with-required-reviews)
- 残る合図はコメントやラベルだが、PR を作る AI も同じアカウントで書ける。
  別の AI の判定だという証拠にならない

枠を活かせる点では最も惜しい。
PR をきっかけに動き、専用の bot の名前で書けるようになったら、見直す価値がある。

### 終わった手段

- **Gemini Code Assist の個人向け GitHub レビュー**: 2026-07-17 に終了（[案内](https://developers.google.com/gemini-code-assist/docs/deprecations/consumer-code-review)）
- **Jules**: 2026-12-31 に終了し、Antigravity へ移る（[移行の案内](https://antigravity.google/docs/migration/jules/)）
- **GitHub Models**: 2026-07-30 に終了（[GitHub Docs](https://docs.github.com/en/github-models)）

## Gemini 以外の手段

### Claude Code の GitHub Action

**Claude Pro の枠で動く**。
API キーは必須ではない。

- `claude setup-token` で 1 年有効なトークンを作り、`CLAUDE_CODE_OAUTH_TOKEN` としてシークレットに入れる。
  Pro も対象と明記されている（[GitHub Actions](https://code.claude.com/docs/en/github-actions)）
- 使った分は、手元で使う Claude Code と同じ枠から減る。
  月 600 回のレビューは、ふだんの作業を圧迫しうる
- 規約は、個人のプランの上限を「ふつうの個人の利用」の想定としている（[Legal and compliance](https://code.claude.com/docs/en/legal-and-compliance)）
- 複数のリポジトリで分け合うシークレットには、API キーが勧められている
- 合否にするには、結果を JSON で受けて判定する部分を自分で足す

### Claude Code のクラウド予約タスク

以前の名前は Routines。
PR が開かれたことをきっかけに、クラウドで動く（[文書](https://code.claude.com/docs/en/routines)）。

- Pro から使え、枠は手元の利用と共通。
  研究プレビューの段階
- GitHub の操作は自分のアカウントの名前になるので、自分の PR は承認できない

自動レビューの Code Review は Team と Enterprise 向けで、個人のプランでは使えない（[Code Review](https://code.claude.com/docs/en/code-review)）。

### OpenAI Codex

- **GitHub の自動レビュー**: ChatGPT Plus（月 $20）から。
  Free と Go の機能には載っていない（[料金](https://learn.chatgpt.com/docs/pricing)）
- 重大な指摘（P0・P1）だけを、通常のレビューとして書く。
  承認するという記述は見当たらない（[GitHub レビュー](https://learn.chatgpt.com/docs/third-party/github)）
- **codex-action**: API キーで動く公式の Action。
  合否にする部分は自分で足す（[codex-action](https://github.com/openai/codex-action)）
- ChatGPT のログインを CI に持ち込む手順もあるが、**公開リポジトリでは使わない**よう書かれている（[CI の認証](https://learn.chatgpt.com/docs/auth/ci-cd-auth)）

PR-Agent のモデルを GPT-6 Luna にする手もある。
月 600 回で約 $3 と安く、Gemini のクレジットが使えなくなったときの控えになる。

### CodeRabbit

- **公開リポジトリは無料**: 以前の Team プランの機能が使える。
  自動の承認も Team に含まれる（[プラン](https://docs.coderabbit.ai/management/plans)・[自動の承認](https://docs.coderabbit.ai/pr-reviews/automatic-approvals)）
- **スター 10 未満**: 手動の起動が要ることがある。
  両リポジトリは 1 と 0 なので当てはまる
- **上限**: 1 人・1 リポジトリごとに、1 時間 1〜10 件。
  件数はスターの数で変わり、push のたびのレビューも数える
- **非公開**: 無料プランは PR の要約だけ。
  レビューは 1 回 $1 から

toggle-academy では、1 時間に 10 件の PR が作られたことがある。
手動の起動も要るなら、「止めない」という形にならない。

### GitHub Copilot

- 有料プランだけで使える。
  Pro は月 $10 で、AI クレジットは追加分を含めて 1,500（$15 分）（[プラン](https://docs.github.com/en/copilot/get-started/plans)）
- 1 回の目安は、Lite が $0.25、Balanced が $1.50（[コードレビュー](https://docs.github.com/en/copilot/concepts/agents/code-review)）
- $15 分は、Lite で約 60 回。
  月 600 回なら、超えた分が約 $135 になる
- 設定すれば承認もできる。
  読んだページに、プレビューという断りは見当たらなかった

### そのほかのサービス

公式サイトを直接は開けず、**検索結果の抜粋だけ**で確かめたもの。
使う前に、料金のページを見直す。

| サービス | 無料の範囲 | 見送る理由 |
|---|---|---|
| [cubic](https://docs.cubic.dev/account/subscription) | 公開は無料（公正利用の範囲） | 自動の承認が無料に無いという情報 |
| [Sourcery](https://www.sourcery.ai/pricing) | 公開は無料（行数の上限） | 自動の承認は Team から |
| [Greptile](https://www.greptile.com/) | 審査を通った OSS | 有料は 1 回 $1 ほど |
| [Qodo](https://docs.qodo.ai/open-source-program) | スター 200 以上の公開 | 条件に届かない |
| [Bugbot](https://cursor.com/bugbot) | なし | 1 回 $1〜1.5 |

cubic は、公開リポジトリだけなら試す価値がある。
手元の PC でローカルのモデルを動かす形は、PC が止まると動かず、レビューの質も落ちると見て外した（推測）。

## おすすめ

### 第 1 案: Gemini の有料キー

PR-Agent のモデルを `gemini/gemini-4-hydrogen` にし、Google AI Pro の API クレジットを当てる。

- 作った AI（Claude）と別の会社のモデルになる
- レビューしたコミットへの承認が残り、今の自動マージの判定とそのまま合う
- PC が要らず、公開と非公開の両方で同じ形にできる
- inventory だけなら、月 約 180 回・Flex で約 $6。
  クレジットに収まる見込み
- 上限額を $10 に設定すれば、超えるのは反映の遅れの分だけで済む
- Flex が使えなければ、標準の 3.5 Flash-Lite にする。
  月 180 回で約 $3

### 第 2 案: Gemini の無料枠

PR の多い toggle-academy は、最初から無料枠のキーにする。

- 追加は $0 で、量が増えても料金は増えない
- 中身は公開されているので、学習に使われても失うものが少ない
- 1 日の上限に当たった PR は承認されずに残る。
  翌日にレビューをやり直すか、有料キーの 3.5 Flash-Lite に切り替える

無料枠のために、プロジェクトをいくつも作って上限を避けることはしない。

### 選ばなかった理由

- **Claude Pro の枠**: 追加 $0 で最も早く入るが、作った AI と同じ会社のモデルになる
- **PC で `agy`**: Pro の枠を最も活かせるが、PC が止まると止まる
- **Codex と Copilot**: 今の量では、月 $20 と約 $145 が上乗せになる

## 設定の形

PR-Agent のワークフローの骨組み。
**まだ動かしていない**ので、名前と値は導入のときに確かめる。

```yaml
name: ai-review
on:
  pull_request:
    types: [opened, reopened, ready_for_review, synchronize]
permissions: {}
concurrency:
  group: ai-review-${{ github.event.pull_request.number }}
  cancel-in-progress: true
jobs:
  review:
    # fork からの PR と下書きは見ない
    if: >-
      github.event.pull_request.head.repo.full_name == github.repository
      && !github.event.pull_request.draft
    runs-on: ubuntu-latest
    timeout-minutes: 60
    permissions:
      contents: read
      checks: read
      statuses: read
      issues: write
      pull-requests: write # コメントと承認
    steps:
      - name: ほかの CI が終わるまで待つ
        env:
          GH_TOKEN: ${{ github.token }}
          SHA: ${{ github.event.pull_request.head.sha }}
        run: |
          sleep 30 # ほかのワークフローが始まるのを待つ
          for _ in $(seq 60); do
            left=$(gh api --paginate \
              "repos/$GITHUB_REPOSITORY/commits/$SHA/check-runs" --jq \
              '.check_runs[] | select(.status != "completed" and .name != "review") | .id')
            [ -z "$left" ] && exit 0
            sleep 20
          done
          exit 1
      - uses: the-pr-agent/pr-agent@<コミットの SHA> # v0.51.0
        env:
          GITHUB_TOKEN: ${{ github.token }}
          GOOGLE_AI_STUDIO__GEMINI_API_KEY: ${{ secrets.GEMINI_API_KEY }}
          CONFIG__MODEL: gemini/gemini-4-hydrogen
          CONFIG__FALLBACK_MODELS: '["gemini/gemini-3.5-flash-lite"]'
          CONFIG__ENABLE_AUTO_APPROVAL: 'true'
          CONFIG__AI_TIMEOUT: '900'
          LITELLM__EXTRA_BODY: '{"service_tier": "flex"}'
          PR_REVIEWER__MAX_CHANGED_LINES: '1000'
          PR_REVIEWER__REQUIRE_RISK_ASSESSMENT: 'true'
          PR_REVIEWER__REQUIRE_MERGE_RECOMMENDATION: 'true'
          PR_REVIEWER__EXTRA_INSTRUCTIONS: 日本語で書く。好みの違いは指摘しない
          GITHUB_ACTION_CONFIG__AUTO_REVIEW: 'true'
          GITHUB_ACTION_CONFIG__AUTO_DESCRIBE: 'false'
          GITHUB_ACTION_CONFIG__AUTO_IMPROVE: 'false'
          GITHUB_ACTION_CONFIG__HANDLE_PUSH_TRIGGER: 'true'
          GITHUB_ACTION_CONFIG__PUSH_COMMANDS: '["/review"]'
```

リポジトリの設定も 1 つ要る。
Settings の Actions にある「Allow GitHub Actions to create and approve pull requests」を有効にする（[GitHub Docs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository)）。
個人のリポジトリでは、既定で無効になっている。

### 骨組みの補足

- 環境変数の名前は、0.51.0 で読み込まれることを手元で確かめた。
  API は呼んでいない
- 最初のステップで、ほかの CI の終わりを待つ。
  待たないと「CI がまだ」と判定され、承認が付かない
- 新しい push が来ると、待っている古いレビューは止まる。
  続けて push したときの料金も減る
- Flex は待つことがあるので、AI の待ち時間を 15 分に延ばした

### 守りの注意

- **PR の文章に指示を混ぜる攻撃**: レビュー役は PR の中身を読むので、「承認せよ」と書かれると引きずられうる。
  AI の承認だけに頼らず、CI の合格と守るファイルの一覧を必ず残す
- **承認する名前は `github-actions[bot]`**: 同じリポジトリのほかのワークフローも、権限があれば同じ名前で承認できる。
  `.github/` を変える PR を自動でマージしない決まりが、ここを守る
- **キーの範囲**: fork からの PR では動かさない。
  レビュー用のプロジェクトとキーは、ほかの用途と分ける
- **リポジトリの設定ファイル**: `.pr_agent.toml` は既定のブランチから読まれ、承認の有効化や行数の上限は書けない。
  それでも、マージされれば次の PR から効くので、守るファイルの一覧に足す

## 今の PR の差し替え方

対象は [inventory の #137](https://github.com/p-ota-q/inventory/pull/137) と [toggle-academy の #226](https://github.com/p-ota-q/toggle-academy/pull/226)。
どちらも CodeRabbit の承認を条件にしている（2026-12-28 の時点で、マージ前）。
この文書では変更していない。

### そのまま残すもの

- `auto-merge.yml` と `auto-merge.ts` の判定。
  名前が合う相手の、**今のコミットへの承認**を見る作りなので、レビュー役を選ばない
- `public-check` などの必須の CI、`hold` ラベル、守るファイルの一覧

### 変えるもの

1. `auto-merge.yml` の `reviewer` を、`coderabbitai[bot]` から `github-actions[bot]` にする
2. `ai-review.yml` を足し、`required` にもその名前を足す。
   レビューが失敗した PR や、まだ動いている PR をマージしないため
3. `.coderabbit.yaml` を消す。
   公開してはいけない情報を重く見る指示は、PR-Agent の追加の指示へ移す
4. `protectedPaths` の `.coderabbit.yaml` を `.pr_agent.toml` に替える
5. 文書の CodeRabbit の説明と `@coderabbitai review` の案内を、`/review` に直す。
   #137 は自律作業のスキル、#226 は `docs/review.md` など
6. 判定のテストに、レビュー役の名前の変更を反映する

### 気をつけること

- 承認の条件に外れた PR と「要確認」の PR は、承認が付かずに待つ。
  割合は[上の表](#pr-agent-が承認する条件)のとおり。
  作ったセッションが指摘を直して push するか、理由を書いて手でマージする
- `CodeRabbit` のアプリを入れていれば外す。
  残すと、直しを求めるレビューがマージを止める

### 非公開リポジトリに広げるとき

- GitHub Free では、非公開リポジトリで ruleset と GitHub 標準の自動マージが使えない（[ruleset](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)・[自動マージ](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/automatically-merging-a-pull-request)）。
  自作の `auto-merge.ts` は API で直接マージするので、影響を受けない
- 非公開では Actions が有料の対象になる。
  Free に含まれるのは月 $12 分で、Linux の 1 分 $0.006 なら 2,000 分（[Actions の課金](https://docs.github.com/en/billing/concepts/product-billing/github-actions)・[単価](https://docs.github.com/en/billing/reference/actions-runner-pricing)）
- **15 分ごとの実行のままだと、枠を超える**。
  1 回が 1 分に切り上がり、月 約 2,900 分になる
- 非公開では 1 時間ごとに減らすか、レビューの終わりをきっかけに動かす

## 導入の順番

1. AI Studio で API クレジットを受け取り、レビュー専用のプロジェクトとキーを作る。
   月の上限額を $10 にする
2. 無料枠のキーの 1 日の上限を、AI Studio の画面で確かめる
3. 承認を無効にしたまま、`ai-review` だけを inventory に入れる。
   20 件ほどで、指摘の質・使ったトークン・Flex が通るかを見る
4. わざとバグを入れた PR で、承認されないことを確かめる
5. 承認を有効にし、`auto-merge` を試しの実行（`dry_run`）で動かす
6. 問題がなければ自動マージを有効にし、toggle-academy へ広げる

## 確かめられなかったこと

- Gemini API の無料枠の、Hydrogen などの 1 日の上限（AI Studio の画面でしか見られない）
- PR-Agent から Gemini の Flex を本当に使えるか。
  設定が使っているライブラリに渡る所までは確かめた
- AI の判定まで含めて、何割の PR に承認が付くか
- 1 回のレビューの実際のトークンの量と、日本語の PR での指摘の質
- Antigravity の Pro の枠で、1 日に何回レビューできるか
- 自分のアカウントの `agy` のトークンを GitHub Actions に置いてよいか。
  公式の手順が無く、規約の「公式の実行環境の外で使わない」との関係もはっきりしない
- cubic・Sourcery・Greptile・Qodo・Bugbot の、公式の料金ページの今の内容
- CodeRabbit が、スター 1 と 0 のリポジトリに実際に許す件数

## 関連

- [AI コーディングツール比較](ai-coding-tools-comparison.md)
- [Google Gemini モデル比較](models-google-gemini.md)
- [GitHub と CI/CD で本番を守る](../ai-agent-permissions/design/github-guardrails.md)
