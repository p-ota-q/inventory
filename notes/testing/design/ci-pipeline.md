# AI エージェント時代の CI とテスト環境の設計

> - **結論**: PR はコンテナで速く回し、main のあとに実環境に近いステージングで確かめる二段構えにする。
> - **読むとき**: CI の段階・時間・テスト環境・費用を決めるとき。
> - **判断ガイド**: [テスト](../../../guides/testing.md)

> **考察（推測を含む）**。
> [テスト設計](test-strategy.md)を CI にどう落とすかの案。
> 時間・本数の目安は経験則。
> 書いた日: 2026-12-03（2・3・4・9 節の一部は 2026-12-16 に追記）

## まとめ

- **段階を 6 つに分け、それぞれに時間の予算を持つ**

  | 段階 | いつ | 時間の目安 | 主な中身 |
  |---|---|---|---|
  | 0. エージェントのループ | 作業中（ローカル） | 秒〜分 | 型・リント・関係するテスト・ブラウザでの確認 |
  | 1. PR の速い検査 | PR ごと | 〜10 分 | 静的解析・ユニット・統合・契約・**テストの完全性の検査** |
  | 2. PR の E2E | PR ごと | 〜20 分 | 一時環境に立てて、受け入れ E2E のスモーク・見た目の回帰。証拠を PR に |
  | 3. main 後 | マージ後 | 〜60 分 | ステージング（本物の IdP のテスト用テナント）で受け入れ E2E を全部 |
  | 4. 夜間 | 毎晩 | 制限なし | ミューテーション全体・flaky の検出・全ブラウザ・全端末 |
  | 5. 本番 | 常時 | — | 合成監視 |

- **実環境か、Compose か、エミュレーターかへの答え: 二段構えにする**
  - PR では、コンテナ（Docker Compose・Testcontainers）とエミュレーターで**速く何度でも**回す
  - main 後に、本物の IdP とマネージドサービスを使う**実環境に近いステージング**で確かめる
  - マネージドサービスへの依存が強い構成（AWS のサーバーレスなど）は、PR でも**クラウドの一時環境**を使う（IAM・クォータはローカルで確かめられない）。
    PR ごとの環境を作る力がまだ無いチームは、E2E を main の後だけにして、共有の開発環境で回す（[E2E テストの進め方](e2e-playbook.md)）
- **環境は「何を確かめたいか」で選ぶ**: ロジック → メモリ内、SQL → Testcontainers、画面の流れ → Docker Compose、IAM・マネージドサービスの設定 → クラウドの一時環境、IdP の設定 → ステージング
- **AI の時代に足すもの**
  - **テストの完全性の検査**: テストの削除・スキップ・期待値の変更を検出し、人の承認（ラベル）が無ければ落とす
  - 受け入れテストのディレクトリに **CODEOWNERS**
  - **証拠の自動添付**: トレース・スクリーンショット・録画を PR のコメントに

- **企業で使うとき**: ランナーがステージングに届くか（社内網・VPN）、Docker Desktop のライセンス、プロキシ、成果物の保存期間（既定 90 日）を先に確認する（[チーム・企業の視点](team-and-enterprise-review.md#3-社内のネットワークと制約)）
- **FE と BE のリポジトリが分かれているとき**: PR の E2E は「自分の PR × 相手の main」で、既存の動線だけを確かめる。
  相手がまだ無い新機能は、契約テストとモックで守り、両方が main に入ってから統合環境で E2E を動かす（[分かれたリポジトリの E2E](split-repos-e2e.md)）
- **費用**: 5 人のチームの試算で GitHub Actions は月 $250〜$380 程度、その 7〜8 割が E2E。
  PR の E2E を push ごとではなくレビュー依頼のときに動かすだけで大きく下がる（[試算](cost-and-cognitive-load.md#3-ランナーの費用の試算)）

関連: [テスト設計](test-strategy.md)、[認証のテスト設計](auth-test-design.md)、[コスト・学習・保守・認知負荷](cost-and-cognitive-load.md)、[テスト環境（事実）](../facts/test-environments.md)

---

## 1. パイプラインの全体

```mermaid
flowchart TB
  subgraph L0["0. エージェントのループ（ローカル・秒〜分）"]
    direction LR
    A1["型・リント"] --> A2["関係するテスト"] --> A3["ブラウザで確認"]
  end
  subgraph P1["1. PR の速い検査（〜10 分）"]
    direction LR
    B1["静的解析・ユニット"] ~~~ B2["統合<br/>Testcontainers"] ~~~ B3["契約テスト"] ~~~ B4["テストの<br/>完全性の検査"] ~~~ B5["変更部分の<br/>ミューテーション"]
  end
  subgraph P2["2. PR の E2E（〜20 分）"]
    direction LR
    C1["一時環境を立てる<br/>Compose か PR ごとのスタック"] --> C2["受け入れ E2E のスモーク<br/>見た目の回帰"] --> C3["証拠を PR に添付"]
  end
  subgraph M["3. main 後（〜60 分）"]
    direction LR
    D1["ステージングにデプロイ"] --> D2["受け入れ E2E を全部<br/>本物の IdP"]
  end
  subgraph R["4. 夜間・5. 本番"]
    direction LR
    N["夜間<br/>ミューテーション全体・flaky 検出"] ~~~ S["本番<br/>合成監視"]
  end
  L0 --> P1 --> P2 --> M --> R
```

---

## 2. 段階ごとの中身

### 0. エージェントのループ

- CLAUDE.md にコマンドを書いておく（[エージェントへの指示](agent-instructions.md)）
- 変更したファイルに関係するテストだけを先に流す（`vitest related`・`jest --findRelatedTests`・`pytest` のマーカーなど）
- 画面の変更は、Playwright CLI・MCP で開いて確かめ、スクリーンショットを残す
- 終わる前に、Stop フックで「型・リント・ユニット」を必ず通す

### 1. PR の速い検査（〜10 分）

- **静的解析**: 型・リント・フォーマット・依存の脆弱性
- **ユニット**: 全部。
  並列化
- **統合**: Testcontainers で DB・キャッシュ・キュー。
  エミュレーター（Azurite・Cosmos DB など）
- **契約**: OpenAPI との突き合わせか Pact（選び方は [契約テストの進め方](contract-testing.md)）
- **テストの完全性の検査**: 下の 5 節
- **変更部分のミューテーション**: Stryker の増分モードなど。
  時間がかかるなら閾値を緩め、夜間に全体を回す

### 2. PR の E2E（〜20 分）

- この段階は、FE と BE の変更が 1 つの PR にそろう（同じリポジトリ）ことを前提にしている。
  分かれている場合は [分かれたリポジトリの E2E](split-repos-e2e.md) を参照
- **環境**: コンテナで動くアプリなら Docker Compose を CI で立てる。
  マネージドサービスに依存するなら PR ごとのスタック・プレビュー環境
- **認証**: モックの OIDC か、本物の IdP のテスト用プールにプログラムでログイン（[認証のテスト設計](auth-test-design.md)）。
  トークンをメモリに置く SPA は、各テストで画面からログインする（[トークンをメモリに置く SPA の E2E](memory-token-e2e.md)）
- **中身**: 受け入れ E2E のうち `@smoke` を付けたもの、見た目の回帰
- **証拠**: Playwright のトレース・スクリーンショット・動画を成果物にし、PR にリンクを貼る。
  トレースにはパスワードやトークンが入るので、保存期間と見られる人を絞る（[トレースとレポートから漏れる](auth-test-design.md#6-トレースとレポートから漏れる)）
- リトライは 1〜2 回。
  リトライで通ったものは flaky として記録する

### 3. main 後（〜60 分）

- ステージングにデプロイし、本物の IdP（テスト用テナント・テスト用ユーザープール）で受け入れ E2E を全部流す
- UI のログインは setup プロジェクトで 1 回だけ。
  役割ごとに状態を保存する（`storageState` が効く構成のとき。トークンをメモリに置くなら各テストでログインする）
- 失敗したら、次のデプロイ（本番）を止める

### 4. 夜間

- ミューテーションテストの全体
- E2E を `--repeat-each` で繰り返して flaky を探す
- すべてのブラウザ・端末（Android は API レベルを複数）
- 依存の更新（Dependabot など）をまとめて検証

### 5. 本番

- 受け入れ E2E のうち、データを壊さないもの（閲覧・検索・ログイン）を合成監視に流用する
- 監視用のアカウントは権限を最小にする

---

## 3. 環境の選び方

```mermaid
flowchart TD
  Q1{"確かめたいのは？"} -->|"ロジック・分岐"| E1["メモリ内<br/>（モック・フェイク）"]
  Q1 -->|"SQL・トランザクション<br/>キュー・キャッシュ"| E2["Testcontainers"]
  Q1 -->|"画面の流れ<br/>サービス間"| Q2{"アプリはコンテナで<br/>動かせる？"}
  Q2 -->|"はい"| E3["Docker Compose<br/>（CI でも同じ定義）"]
  Q2 -->|"いいえ<br/>（マネージドに依存）"| E4["PR ごとのクラウド環境"]
  Q1 -->|"IAM・クォータ<br/>マネージドの設定"| E4
  Q1 -->|"IdP の設定<br/>他システムとの結合"| E5["共有ステージング"]
  Q1 -->|"本番だけの設定"| E6["本番の合成監視"]
```

### 4 つの環境の比べ方

Docker Compose・Testcontainers・エミュレーター・クラウドを比べる。

- **単位**
  - Docker Compose: 環境全体
  - Testcontainers: テストごと・テストクラスごと
  - エミュレーター: サービスごと
  - PR ごとのクラウド環境: 環境全体
- **向くテスト**
  - Docker Compose: E2E・手動での確認
  - Testcontainers: 統合テスト
  - エミュレーター: 統合テスト
  - PR ごとのクラウド環境: E2E・統合
- **ローカルと CI の一致**
  - Docker Compose: 高い（同じ定義）
  - Testcontainers: 高い
  - エミュレーター: 高い
  - PR ごとのクラウド環境: ローカルでは無理
- **本物らしさ**
  - Docker Compose: 中〜高
  - Testcontainers: 中〜高
  - エミュレーター: 中（差がある）
  - PR ごとのクラウド環境: 高
- **速さ**
  - Docker Compose: 起動に数十秒
  - Testcontainers: テストごとに起動（使い回しも可）
  - エミュレーター: 速い
  - PR ごとのクラウド環境: 作成に数分
- **費用**
  - Docker Compose: CI の時間だけ
  - Testcontainers: CI の時間だけ
  - エミュレーター: CI の時間だけ
  - PR ごとのクラウド環境: クラウドの課金
- **弱いところ**
  - Docker Compose: 起動順・待ち合わせ
  - Testcontainers: Docker が要る
  - エミュレーター: 本物との差（IAM・クォータなど）
  - PR ごとのクラウド環境: 遅い・後片付けが要る

### 構成ごとのおすすめ

- **コンテナのアプリ ＋ RDB**
  - PR: Testcontainers（統合）＋ Compose（E2E）
  - main 後: ステージング
- **AWS のサーバーレス（Lambda・API Gateway・DynamoDB・Cognito）**
  - PR: ロジックはユニット、統合と E2E は **PR ごとのスタック**（CDK・SAM）。
    呼び出しと分岐の速い確認には、公式の [AWS Emulator](../facts/aws-signup-e2e-services.md#6-aws-emulator) も使える
  - main 後: ステージング
- **Azure（App Service・Functions・Cosmos DB）**
  - PR: エミュレーター（Cosmos DB vNext・Azurite・Service Bus）＋ Compose か Aspire
  - main 後: デプロイスロットかステージング
- **静的ホスティングの SPA ＋ API**
  - PR: API は Testcontainers、SPA は Compose で API と一緒に。
    またはプレビュー環境
  - main 後: ステージング
- **Android アプリ**
  - PR: JVM のテスト（ユニット・Robolectric）を PR で全部。
    インストルメンテーションは Gradle Managed Devices でスモークだけ
  - main 後: 夜間に複数の API レベル

- LocalStack は 2026-03 からトークンが必要になったので、無料で使い続ける前提にはしない。
  AWS の公式もクラウド上のテストを中心に勧めている
- エミュレーターで通ったものは、main 後のステージングで必ず本物でも確かめる

---

## 4. テストデータ

- **各テストで作る**: テストの最初に API で必要なデータを作る。
  画面で作らない（遅い）
- **名前に実行 ID**: `e2e-${runId}-${workerIndex}` のように、並列実行や共有環境でぶつからないようにする
- **後片付け**: テストの最後か、夜間のジョブで消す
- **シードは最小**: マスターデータなど、変えないものだけ
- **アカウント**: 使い捨てにし、テストごとか、ワーカーごと・役割ごとに作る（[認証のテスト設計](auth-test-design.md#4-テスト用のアカウント)）
- **E2E ではトランザクションで戻せない**: 持ち主（ユーザー・テナント）で区切り、テストの前と夜に消す（[E2E の状態づくりと後片付け](test-state-and-cleanup.md#6-db-の片付け)）

---

## 5. テストの完全性の検査（AI の時代に足すもの）

### 何を検出するか

- **テストの削除**: テストファイルの削除、`test(` の数の減少
- **スキップ・限定**: `.skip`・`.only`・`test.fixme`・`@Disabled`・`pytest.mark.skip` の追加
- **受け入れテストの変更**: `tests/acceptance/` や `e2e/` の差分
- **期待値の変更**: `expect(...)` の行の変更・削除
- **基準画像の更新**: `*-snapshots/` の差分
- **待ち・リトライの水増し**: タイムアウトの延長、`retries` の増加、`waitForTimeout`

### 動き

- 検出したら、PR に「テストが変わりました」とコメントし、**人が `test-change-approved` のラベルを付けるまで失敗**にする
- 承認を重くしたくないなら、**失敗にせず PR へのコメント（警告）だけ**にして、普段のレビューでテストの差分に目を通す運用でもよい。
  どちらにしても、エージェントに PR を承認させない
- CODEOWNERS で、受け入れテストのディレクトリは人のレビューを必須にする

```text
# .github/CODEOWNERS
/tests/acceptance/ @your-name
/e2e/              @your-name
/specs/            @your-name
```

### スクリプトの例

```bash
#!/usr/bin/env bash
# scripts/check-test-integrity.sh — PR の差分からテストの変化を見つける
set -euo pipefail
BASE="origin/${GITHUB_BASE_REF:-main}"
CHANGED=$(git diff --name-status "$BASE"...HEAD)
DIFF=$(git diff -U0 "$BASE"...HEAD -- '*.spec.*' '*.test.*' 'tests/**' 'e2e/**')

problems=()
echo "$CHANGED" | grep -E '^D\s+.*\.(spec|test)\.' && problems+=("テストファイルが削除された")
echo "$DIFF" | grep -E '^\+.*\.(skip|only|fixme)\(' && problems+=("skip / only / fixme が追加された")
echo "$DIFF" | grep -E '^-.*expect\(' && problems+=("expect の行が削除・変更された")
echo "$CHANGED" | grep -E '^[MD]\s+(tests/acceptance|e2e|specs)/' && problems+=("受け入れテスト・シナリオが変更された")
echo "$CHANGED" | grep -E -- '-snapshots/' && problems+=("基準画像が更新された")

if [ ${#problems[@]} -gt 0 ]; then
  printf '::warning::%s\n' "${problems[@]}"
  exit 1
fi
```

```yaml
# .github/workflows/test-integrity.yml（抜粋）
on: pull_request
jobs:
  integrity:
    if: ${{ !contains(github.event.pull_request.labels.*.name, 'test-change-approved') }}
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - run: bash scripts/check-test-integrity.sh
```

- ラベルが付いたら再実行されるように、`types: [opened, synchronize, labeled, unlabeled]` を付ける
- 機械の検出は荒い。
  見逃しと誤検出は、レビュー（[AI が書いたテストのレビュー](reviewing-ai-tests.md)）で補う

---

## 6. flaky の扱い

- **リトライ**: CI では 1〜2 回まで。
  リトライで通ったものは flaky として集計する
- **隔離**: 3 回 flaky になったら `@quarantine` を付けて必須のチェックから外し、Issue を立てる。
  期限（例: 2 週間）を過ぎたら直すか消す
- **予算**: flaky の率が 1% を超えたら、新しい E2E を足すのを止めて直す
- **AI に直させる**: 失敗のトレースを渡して、原因（待ち・データの衝突・順序依存）を調べさせる。
  healer がテストを `skip` にしたら人が確認する

---

## 7. GitHub Actions の例（Web）

```yaml
name: ci
on: [pull_request]
jobs:
  fast:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm run lint && npm run typecheck
      - run: npm test -- --coverage           # ユニット
      - run: npm run test:integration         # Testcontainers を使う

  e2e-smoke:
    needs: fast
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci && npx playwright install --with-deps chromium
      - run: docker compose -f compose.e2e.yml up -d --wait   # アプリ・DB・モックの IdP
      - run: npx playwright test --grep @smoke
        env:
          BASE_URL: http://localhost:8080
      - uses: actions/upload-artifact@v4
        if: ${{ !cancelled() }}
        with: { name: playwright-report, path: playwright-report/ }
```

- `docker compose up --wait` は、ヘルスチェックが通るまで待つ
- 本物のクラウドを使うジョブは、`permissions: id-token: write` と OIDC で入る（長期の鍵を置かない）
- PR のジョブと main 後のジョブで、渡す資格情報を分ける（[ランナーを分ける](auth-test-design.md#7-ランナーを分ける)）

## 8. GitHub Actions の例（Android）

```yaml
  android:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with: { distribution: temurin, java-version: 17 }
      - run: ./gradlew testDebugUnitTest            # ユニット・Robolectric
      - name: KVM を有効にする
        run: |
          echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm4all.rules
          sudo udevadm control --reload-rules && sudo udevadm trigger --name-match=kvm
      - run: ./gradlew pixel6api34DebugAndroidTest   # Gradle Managed Devices（スモーク）
```

- Gradle Managed Devices の端末名（例の `pixel6api34`）は `build.gradle.kts` で宣言したもの
- 時間がかかるなら、インストルメンテーションは夜間だけにし、PR は JVM のテストに絞る

---

## 9. 費用と時間を抑える

料金の事実は [テストのコストと人の側面](../facts/costs-and-human-factors.md)、試算は [コスト・学習・保守・認知負荷](cost-and-cognitive-load.md#3-ランナーの費用の試算)。

- **E2E はレビュー依頼のときに**: `pull_request` の `ready_for_review`・ラベル・`workflow_dispatch` で起動し、push ごとには動かさない。
  試算では PR の E2E の費用が 3 分の 1 になる
- **変更したパスだけ**: `on.pull_request.paths` で、画面・API に関係する変更のときだけ E2E を動かす
- **OS を選ぶ**: macOS は Linux の約 10 倍、Windows は約 1.7 倍。
  ブラウザの E2E は Linux で十分なことが多い
- **変更に関係するものだけ**: モノレポなら Nx・Turborepo の affected、テストランナーの related
- **シャーディング**: Playwright の `--shard`、CI のマトリクス（GitLab は `parallel` と `CI_NODE_INDEX`。[例](memory-token-e2e.md#スモーク夜シャード)）
- **キャッシュ**: 依存・ビルド・ブラウザ・AVD のスナップショット
- **段階の分離**: 重いもの（全ブラウザ・ミューテーション全体）は夜間へ
- **一時環境の後片付け**: PR を閉じたらスタックを消すジョブ。
  消し忘れを夜間に検出（[持ち主のいないリソース](../../cloud-antipatterns/facts/cost.md#cost-5-持ち主のいないリソースを残す)）
