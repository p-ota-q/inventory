# GitHub と CI/CD で本番を守る

> - **結論**: AI にはブランチへ自由に書かせ、既定のブランチは ruleset、本番は CI/CD の environment で守る。
> - **読むとき**: AI に自由に書き込ませる前に、GitHub の側の守りを作るとき。
> - **判断ガイド**: [セキュリティ対策](../../../guides/security.md)

> **考察（推測を含む）**。
> 仕組みの根拠は [GitHub で本番を守る仕組み](../facts/github-protection.md) にある。
> 書いた日: 2026-12-23

## まとめ

- **自由に書けるのは、作業用のブランチまで**: 既定のブランチには、PR からしか入らない
- **本番の権限は、CI の決まったジョブだけが持つ**: AI も人も、手元からは反映できない
- **AI と人のアカウントを分ける**: 同じだと、人の承認が成り立たない
- **守りの設定そのものを守る**: workflow・`CODEOWNERS`・テストの変更は、人が必ず見る
- **戻す道も同じにする**: 急ぐときも PR と CI で戻せるようにしておく

## 1. 全体の形

```mermaid
flowchart TB
  A["AI<br/>作業用のブランチは自由"] -->|"PR"| C["必須の検査<br/>テスト・スキャン"]
  C --> R["必須のレビュー<br/>人が承認"]
  R -->|"マージ"| M["既定のブランチ"]
  M --> S["検証の環境へ<br/>自動で反映"]
  S --> E["environment<br/>人が承認"]
  E -->|"OIDC"| P["本番"]
```

| 関所 | 止めるもの | 仕組み |
|---|---|---|
| 既定のブランチ | 直接の push・履歴の書き換え | ruleset |
| マージ | 検査の失敗・見ていない変更 | 必須の検査とレビュー |
| 本番への反映 | 決めた道の外からの反映 | environment |
| クラウドの権限 | ほかのジョブや手元からの操作 | OIDC の条件 |

AI の手元の規則と違い、どれもサーバー側で効く。
AI が承認なしのモードで動いていても、変わらない。

## 2. 先にアカウントを分ける

AI が人のアカウントで PR を出すと、その人は自分の PR を承認できない。
逆に、人のトークンを AI に渡すと、AI が人としてマージや設定の変更をできてしまう。

- AI には、専用の GitHub App かアカウントを使う
- リポジトリは 1 つずつ選び、期限を短くする

| 権限 | AI に渡すか | 理由 |
|---|---|---|
| Contents・Pull requests | 書き込み | ブランチと PR に要る |
| Workflows | 渡さない | 検査の中身を変えられる |
| Actions | 読み取り | 反映の workflow を起動させない |
| Commit statuses | 渡さない | 検査の結果を偽れる |
| Administration | 渡さない | 守りを外せる |

- Contents の書き込みには、マージの操作も含まれる。
  ruleset がないと、AI が自分でマージできる
- workflow を AI に書かせたいときは、内容を PR に書かせ、人がコミットする。
  手間が合わなければ、Workflows を渡して、次の `CODEOWNERS` で必ず止める

## 3. 既定のブランチの ruleset

次の JSON を `protect-default.json` に保存し、Settings の Rules から読み込む。

```json
{
  "name": "protect-default",
  "target": "branch",
  "enforcement": "active",
  "bypass_actors": [],
  "conditions": {
    "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] }
  },
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    {
      "type": "pull_request",
      "parameters": {
        "required_approving_review_count": 1,
        "dismiss_stale_reviews_on_push": true,
        "require_code_owner_review": true,
        "require_last_push_approval": true,
        "required_review_thread_resolution": true
      }
    },
    {
      "type": "required_status_checks",
      "parameters": {
        "strict_required_status_checks_policy": true,
        "required_status_checks": [
          { "context": "gate", "integration_id": 15368 }
        ]
      }
    }
  ]
}
```

- `bypass_actors` は空にする。
  急ぎ用に入れるなら、人のチームを「PR のときだけ」で入れ、AI のアプリは入れない
- `15368` は GitHub Actions のアプリの番号。
  ほかのアプリや人が書いた結果では、通らなくなる
- `gate` は、次の節の workflow のジョブの名前
- リポジトリの管理者は、ruleset 自体を変えられる。
  AI には管理者の権限を渡さない

### 人が必ず見るファイル

```text
# .github/CODEOWNERS（@OWNER は、AI ではない人かチームにする）
*                @OWNER
/.github/        @OWNER
/infra/          @OWNER
/.sandbox/       @OWNER
/.claude/        @OWNER
```

`*` を入れると、すべての変更に人の承認が要る。
AI どうしが承認し合う形を防げる。

量が多くて見きれないチームは、`*` を外し、下の行だけを残す。
そのときは、影響の大きい場所（認証・決済・データの移行）を必ず足す。

### 人数による違い

| 人数 | 承認の設定 | 補い方 |
|---|---|---|
| 1 人・AI は別のアカウント | 1 人の承認を必須 | 自分の PR は AI の名前で出す |
| 1 人・同じアカウント | 承認は 0。PR と検査は必須 | マージは人だけがする決まりにする |
| チーム | 1 人以上とコードオーナー | 最後に push した人以外が承認 |

2 行目は弱い。
AI が人のトークンでマージできるので、本番の前の承認を必ず残す。

## 4. 必須の検査

検査は、AI が自由に書いたものを機械で落とす最初の関所になる。

| 検査 | 見つけるもの |
|---|---|
| ビルド・型・テスト | 動かない変更 |
| 秘密のスキャン | 鍵の混入 |
| 依存のスキャン | 弱いパッケージの追加 |
| IaC の検査 | 公開の設定・広すぎる権限 |
| 移行のテスト | 戻せない DB の変更 |

検査をまとめる最後のジョブを 1 つ作り、それだけを必須にする。
飛ばされたジョブは成功と数えられるので、結果を自分で確かめる。

`.github/workflows/ci.yml`:

```yaml
name: ci
on:
  pull_request:
permissions:
  contents: read
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - run: make test
  scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - run: make scan
  gate:
    if: always()
    needs: [test, scan]
    runs-on: ubuntu-latest
    steps:
      - name: すべて成功したときだけ通す
        env:
          RESULTS: ${{ join(needs.*.result, ' ') }}
        run: |
          for result in $RESULTS; do
            [ "$result" = success ] || { echo "$RESULTS"; exit 1; }
          done
```

- PR の検査には、秘密もクラウドの権限も渡さない。
  AI が書いたコードが、そのまま動く場所だから
- `pull_request_target` で PR のコードを動かさない
- AI がテストを消したり弱めたりして通すことがある。
  テストの変更は、差分で別に見る

## 5. 本番へは CI/CD だけで反映する

`.github/workflows/deploy.yml`:

```yaml
name: deploy
on:
  push:
    branches: [main]
permissions: {}
concurrency:
  group: deploy-production
  cancel-in-progress: false
jobs:
  staging:
    environment: staging
    runs-on: ubuntu-latest
    permissions: { contents: read, id-token: write }
    steps: &deploy
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - name: OIDC でログインする（鍵は置かない）
        env:
          CLIENT_ID: ${{ vars.AZURE_CLIENT_ID }}
          TENANT_ID: ${{ vars.AZURE_TENANT_ID }}
        run: |
          token=$(curl -fsS -H "Authorization: bearer $ACTIONS_ID_TOKEN_REQUEST_TOKEN" \
            "$ACTIONS_ID_TOKEN_REQUEST_URL&audience=api://AzureADTokenExchange" | jq -r .value)
          az login --service-principal -u "$CLIENT_ID" -t "$TENANT_ID" \
            --federated-token "$token" --output none
      - run: ./scripts/deploy.sh
  production:
    needs: staging
    environment: production
    runs-on: ubuntu-latest
    permissions: { contents: read, id-token: write }
    steps: *deploy
```

`production` の environment に、次を設定する。

| 設定 | 値 |
|---|---|
| Required reviewers | AI ではない人かチーム |
| Prevent self-review | チームなら有効 |
| Deployment branches and tags | 既定のブランチだけ |
| 管理者のバイパス | 許さない |

クラウドの側では、次の形にする。

- 本番の ID は、`sub` が `production` の environment のときだけ信じる。
  検証の環境とは、ID もサブスクリプションも分ける
- 本番へ書き込めるのは、この ID だけにする。
  人の普段のアカウントからも、書き込みを外す
- 長く使う鍵を、リポジトリの secret に置かない。
  書き込める人は読めるので、AI にも読まれる

environment を書いただけでは、守りにならない。
ブランチの限定がないと、AI が作業用のブランチの workflow から `production` を指定できる。
`staging` をほかのチームと共有しているなら、`staging` にも同じ限定を付ける。

### 承認のときに見るもの

- 差分ではなく、**本番で何が変わるか**を見る。
  IaC なら、消えるものと作り直すものを先に出す
- 検証の環境で動いた版と、同じコミットかを確かめる
- DB の移行は、戻し方が書いてあるかを見る

量が多いなら、危なくない変更は検証のあと自動で反映し、IaC と DB の移行だけ承認を残す。
承認を増やしすぎると、ここでも見なくなる。

## 6. 承認者の設定が使えないとき

非公開のリポジトリでは、契約によって environment の承認者を使えない。
代わりに、**人だけが作れるリリースのタグ**を関所にする。

1. タグの ruleset で、`v*` の作成・更新・削除を制限する
2. バイパスには、リリースする人だけを入れる
3. `production` の environment を、`v*` のタグだけに限る
4. `deploy.yml` の起動を、`v*` のタグの push にする

タグを作ることが、承認の代わりになる。
タグは、既定のブランチに入ったコミットにだけ付ける。
AI のトークンが人のものだと、AI もタグを作れるので、アカウントを分けるのが前提。

この形が使える契約は、[契約で変わるところ](../facts/github-protection.md#6-契約で変わるところ) で確かめる。
どちらも使えないときは、反映の仕組みを GitHub の外に置き、そこで人が承認する。

## 7. 抜け道と、ふさぎ方

| 抜け道 | ふさぎ方 |
|---|---|
| workflow を変えて検査を通す | Workflows を渡さない・`CODEOWNERS` |
| ブランチの workflow で秘密を読む | 本番の鍵は environment か OIDC |
| 検査の結果を自分で書き込む | 結果を出すアプリを指定 |
| 承認のあとで中身を差し替える | 新しい push で承認を取り消す |
| 別の AI が承認する | コードオーナーを人だけにする |
| 依存の Action が乗っ取られる | SHA で固定 |
| runner から本番のネットワークへ届く | PR の検査は GitHub の runner で動かす |
| 急ぎだからと規則を外す | 戻す手順を先に作る |

## 8. 壊れたときの戻し方

守りを固くするほど、急ぐときに外したくなる。
先に、同じ道で早く戻せるようにする。

- 戻すときも、revert の PR を作り、検査と承認を通す
- アプリは、1 つ前の版へ切り替える操作を workflow にしておく
- 緊急用の権限は、人だけが、時間を限って、記録が残る形で使う
- AI の書き込みを止めるには、GitHub App の停止かトークンの取り消しをする

## 9. 効いているかの確かめ方

AI のトークンで、壊れてもよい試し用のリポジトリに同じ設定を入れて試す。

| 試すこと | 期待する結果 |
|---|---|
| 既定のブランチへ push | 断られる |
| 作業用のブランチへ push | できる |
| 承認のない PR をマージ | 断られる |
| 承認のあとに push | 承認が取り消される |
| `.github/workflows/` を変えて push | 断られる |
| ブランチの workflow で `production` を指定 | 反映されない |
| 検査のジョブを飛ばす | `gate` が失敗する |

ruleset の JSON と workflow は、書式と、`gate` の判定だけを手元で確かめた。
GitHub に設定して動かすところと、Azure へのログインは試していない。

## 10. 入れる順番

1. AI のアカウントを分け、権限を絞る
2. 既定のブランチの ruleset を入れる
3. 検査を `gate` にまとめて、必須にする
4. 本番の鍵を environment と OIDC に移し、古い鍵を消す
5. 人の手元から、本番への書き込みを外す
6. 承認なしのモードで AI に任せる

4 と 5 が終わるまでは、手元に本番の鍵が残っている。
その間は、[区切った環境](recommended-setup.md)の外で AI を自由に動かさない。
