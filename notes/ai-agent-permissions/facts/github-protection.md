# GitHub で本番を守る仕組み

> - **結論**: ruleset と environment はサーバー側で効くので、AI の手元の設定に関係なく守れる。
>   ただし、バイパスと契約の条件に穴がある。
> - **読むとき**: ruleset・必須の検査・environment で、何が止まり、何が止まらないかを確かめるとき。
> - **判断ガイド**: [セキュリティ対策](../../../guides/security.md)

> **事実**。
> GitHub の公式ドキュメントで確かめた。
> 調べた日: 2026-12-23

設定の例は、[GitHub と CI/CD で本番を守る](../design/github-guardrails.md) にある。

## まとめ

- **ruleset は、いちばん厳しい規則が効く**: 複数を重ねられ、優先の順はない
- **PR を出した本人は、自分の PR を承認できない**: AI と人のアカウントを分ける理由になる
- **必須の検査は「飛ばした」でも通る**: 条件で飛ばしたジョブは、成功と数えられる
- **push できる人は、リポジトリの secret を読める**: 本番の鍵は environment に置く
- **environment の守りは、管理者なら既定で飛ばせる**: 禁じる設定がある

## 1. ruleset の規則

| 規則 | 止めるもの |
|---|---|
| Require a pull request before merging | 既定のブランチへの直接の push |
| Require status checks to pass | 検査が通っていないマージ |
| Block force pushes | 履歴の書き換え（既定で有効） |
| Restrict deletions | ブランチやタグの削除（既定で有効） |
| Restrict creations・updates | 許した人以外の作成と更新 |
| Require deployments to succeed | 検証の環境に出す前のマージ |
| Restrict file paths（push ruleset） | 決めたファイルを含む push |

- バイパスの一覧に入れた人・チーム・アプリは、規則を飛ばせる。
  「PR のときだけ」に限ることもできる
- ruleset は JSON で書き出しと読み込みができ、読み取りの権限がある人は有効な規則を見られる
- 規則が効いた記録は、Rule Insights で見られる

出典: [ruleset の規則](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)・[ruleset とは](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)・[ruleset の作成](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository)・[ruleset の管理](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/managing-rulesets-for-a-repository)

## 2. 必須のレビュー

| 設定 | 効き方 |
|---|---|
| 承認の数 | 書き込み権限のある人の承認を数える |
| 新しい push で承認を取り消す | 差分が変わると、承認し直す |
| 最後に push した人以外の承認 | 承認のあとの差し替えを防ぐ |
| コードオーナーの承認 | 決めたファイルは、決めた人が見る |
| 会話の解決 | 指摘を残したままマージできない |

- 決めた人の承認にするには、`CODEOWNERS` が要る。
  承認の数だけでは、書き込める人なら誰でもよい
- `CODEOWNERS` は、PR の**マージ先のブランチ**のものが使われる。
  PR の中で書き換えても、その PR には効かない
- コードオーナーが複数いるときは、誰か 1 人の承認で足りる
- 人にひも付かない Copilot の PR には、既定で承認が 1 つ多く要る（プレビュー）。
  承認の数が 0 のときは効かない
- Copilot に issue を割り当てた人は、その PR を承認できない

出典: [コードオーナー](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners)・[必須のレビューの承認](https://docs.github.com/en/pull-requests/how-tos/review-pull-requests/approving-a-pull-request-with-required-reviews)

## 3. 必須の検査

- `success` のほかに、`skipped` と `neutral` も通ったと数える
- `if` の条件で飛ばしたジョブは、成功になる。
  前のジョブの失敗で飛ばされたジョブも、マージを止めないことがある
- workflow の全体がパスの条件で動かないと、検査は待ちのままになり、マージできない
- 書き込み権限があれば、検査の結果（status）を外から書き込める。
  規則で、結果を出すアプリを指定できる
- `pull_request` の workflow は、**PR をマージした形**のファイルで動く。
  PR の中で workflow を変えると、検査の中身も変わる

出典: [必須の検査の困りごと](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks)・[pull_request_target の安全な使い方](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target)

## 4. Actions の権限と秘密

- リポジトリに書き込める人は、設定した secret をすべて読めるものとして扱うよう書かれている
- `GITHUB_TOKEN` は、必要な権限だけにするよう勧めている。
  PR の作成と承認を許すかは、別の設定になっている
- `GITHUB_TOKEN` での push は、新しい workflow を動かさない。
  PR を作ったときは、人の承認を待つ形で動く
- `pull_request_target` は、秘密を持ったまま動く。
  PR のコードを取り出して実行すると、乗っ取られる
- Action は、コミットの SHA で固定するか、依存のロックファイルを使う。
  SHA の固定は、設定で必須にできる
- self-hosted の runner は、毎回きれいな環境になる保証がない

出典: [安全な使い方](https://docs.github.com/en/actions/reference/security/secure-use)・[GITHUB_TOKEN](https://docs.github.com/en/actions/concepts/security/github_token)・[Actions の設定](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository)

### トークンの権限でできること

| fine-grained の権限（書き込み） | できること |
|---|---|
| Contents | push・PR のマージ |
| Pull requests | PR の作成・レビューの投稿 |
| Workflows | workflow のファイルの変更 |
| Actions | workflow の手動の起動 |
| Commit statuses | 検査の結果の書き込み |
| Administration | ruleset と environment の変更 |

出典: [fine-grained のトークンの権限](https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens)

## 5. environment

| 設定 | 効き方 |
|---|---|
| Required reviewers | 最大 6 つの人かチーム。1 人の承認で進む |
| 自己レビューの禁止 | 始めた人は承認できない |
| ブランチとタグの限定 | 決めた場所からだけ反映できる |
| 管理者のバイパスの禁止 | 既定では、管理者が飛ばせる |
| environment の secret | 承認のあとで、そのジョブだけが読める |

OIDC の `sub` は、environment を使うジョブだと `repo:<組織>/<リポジトリ>:environment:<名前>` になる。
クラウド側でこの形だけを信じると、ほかのジョブは本番の権限を取れない。

2026-07-15 より後に作ったか、名前を変えたか、移したリポジトリでは、`sub` に組織とリポジトリの ID も入る。
古い例をそのまま写すと合わない。

出典: [Deployments and environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)・[OIDC](https://docs.github.com/en/actions/reference/security/oidc)・[Azure の OIDC](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-azure)

## 6. 契約で変わるところ

| 機能 | 公開 | 非公開 |
|---|---|---|
| ブランチとタグの ruleset | Free から | Pro・Team・Enterprise |
| push ruleset | 対象外 | Team から |
| environment の承認者 | Free から | Enterprise |
| environment のブランチの限定 | Free から | Pro・Team・Enterprise |

非公開のリポジトリで承認者を使えないときは、[リリースのタグで代える形](../design/github-guardrails.md#6-承認者の設定が使えないとき) がある。
