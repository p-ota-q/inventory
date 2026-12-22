# CI/CD

> - **結論**: イメージは 1 回だけ作り、同じダイジェストをステージングから本番へ、承認を挟んで進める。
> - **読むとき**: コンテナの Web アプリの CI と、デプロイの順番・鍵の渡し方を決めるとき。
> - **判断ガイド**: [クラウドと設計](../../../../guides/cloud.md)

> **考察（推測を含む）**。
> Taskboard を別のリポジトリにしたときの、CI（確かめる）と CD（出す）の流れ。
> ワークフローは `.github/workflows/` にあるが、inventory の中では動かない。
> 書いた日: 2026-12-19

## まとめ

- CI は PR ごとに 5 つのジョブを流す。
  コードの自動生成の差分・Go・TypeScript・docker compose での E2E・イメージの脆弱性
- E2E は、本物の IdP（Keycloak）・DB・Valkey を含めて全部を立ち上げ、ブラウザーで通しで確かめる
- CD は main に入ったら動く。
  イメージを 1 回だけ作り、同じダイジェストをステージングから本番へ進める
- 本番は GitHub の Environment の承認者で止める
- クラウドの鍵はリポジトリに置かない。
  GitHub の OIDC で、AWS は IAM ロール、Azure は Entra ID のアプリとして入る
- 出す順番は、マイグレーション → API → BFF → SPA。
  DB の変更は「足すだけ」にして、古い版と新しい版が同時に動いても壊れないようにする

## 流れ

```mermaid
flowchart TB
  pr["PR を出す"]
  subgraph ci["CI（ci.yml）"]
    contracts["contracts<br/>生成し直して差分が無いか"]
    backend["backend<br/>gofmt・vet・test・govulncheck"]
    frontend["frontend<br/>lint・typecheck・test・build・audit"]
    e2e["e2e<br/>compose で立ち上げて Playwright"]
    images["images<br/>Dockerfile でイメージを作り Trivy"]
  end
  merge["main にマージ"]
  subgraph cd["CD（deploy-aws.yml）"]
    build["build<br/>イメージを ECR へ・来歴を残す・SPA を作る"]
    staging["staging<br/>マイグレーション → API → BFF → SPA"]
    approve{"承認者が承認"}
    prod["production<br/>同じイメージで同じ手順"]
  end

  pr --> contracts
  pr --> backend
  pr --> frontend
  pr --> images
  backend --> e2e
  frontend --> e2e
  e2e --> merge
  contracts --> merge
  images --> merge
  merge --> build
  build --> staging
  staging --> approve
  approve --> prod
```

## CI のジョブ

| ジョブ | 確かめること |
| --- | --- |
| contracts | OpenAPI と SQL から作ったコードが、コミットされたものと同じか |
| backend | 整形・静的な検査・競合の検出つきのテスト・脆弱性 |
| frontend | Biome・型検査・Vitest・ビルド・本番の依存の脆弱性 |
| e2e | ログインから権限ごとの見え方・CSRF・ログアウトまで |
| images | 本番と同じ Dockerfile で作り、直せる高い脆弱性が無いか |

- E2E は 7 本。
  画面の操作に加えて、閲覧者が直接 API を呼んでも 403 になること、クッキーの属性、
  別のオリジンからのリクエストが止まることを見る
- 失敗したら、Playwright のトレースと compose のログを成果物に残す
- 手元では次で同じことができる

```bash
pnpm install
pnpm lint && pnpm typecheck && pnpm test
(cd backend && gofmt -l . && go vet ./... && go test ./...)
docker compose up --build --wait
pnpm e2e
```

## CD の決めごと

### AWS と Azure

- AWS（`deploy-aws.yml`）は main への push で動き、Azure（`deploy-azure.yml`）は手動で起動する形にした。
  両方が push で動くと、同じコミットが 2 つのクラウドに出てしまうため
- 実際には、使う方だけを残す

### 1 回作って進める

- イメージはコミットの SHA のタグで作り、ダイジェスト（`@sha256:...`）で指定して出す。
  ステージングで確かめたものと、本番に出るものが同じになる
- イメージには SBOM と来歴（provenance）を付け、GitHub の証明（attestation）も残す
- ARM（Graviton）向けは、Go のクロスコンパイルで作る。
  QEMU が要らず速い
- SPA は環境で変わる値を持たない（API は同じオリジンの `/api`）。
  1 回だけ作り、どの環境にも同じファイルを置く

### 出す順番

1. マイグレーション（ECS のタスク ／ Container Apps のジョブ）。
   失敗したらそこで止め、アプリは古いまま
2. API。
   ECS のサーキットブレーカーか、Container Apps の準備の確認で、起動しなければ古い版のまま
3. BFF
4. SPA。
   ハッシュ付きのファイルを先に置き、`index.html` を最後に替える。
   古いファイルは消さない（開いたままの画面が壊れない）

手順の本体はシェルスクリプトにした（[AWS](../../infra/aws/deploy.sh)・[Azure](../../infra/azure/deploy.sh)）。
ワークフローは呼ぶだけなので、ステージングと本番で同じものを使え、手でも流せる。

### 戻し方

| 何が壊れたか | 戻し方 |
| --- | --- |
| API や BFF | 前のコミットのデプロイを流し直す（同じイメージがある） |
| SPA | 前の `index.html` を置き直す（古いファイルは残っている） |
| DB の変更 | 戻さない。「足すだけ」なので古いアプリでも動く |

## 鍵を持たない

### AWS

| ロール | できること |
| --- | --- |
| ビルド用 | ECR への push だけ |
| ステージングのデプロイ用 | そのクラスターの更新・タスクの起動・S3・CloudFront |
| 本番のデプロイ用 | 同じ。信頼の条件を本番の Environment に絞る |

- IAM ロールの信頼の条件に、トークンの `sub`（`repo:<owner>/<repo>:environment:production` など）を書く。
  ほかのリポジトリやブランチからは借りられない
- タスクに渡すロール（`iam:PassRole`）は、Taskboard のタスクのロールだけに絞る

### Azure

- Entra ID にアプリを作り、フェデレーション資格情報の `subject` に、同じく Environment を書く
- 役割（RBAC）は、リソースグループの Container Apps・Container Registry への push・Storage の書き込み・
  Front Door のパージに絞る

## パイプラインそのものを守る

- Actions はタグではなく、コミットの SHA で固定する（タグは付け替えられる）
- `permissions` は最小にし、ジョブごとに要るものだけ足す（`id-token: write` はデプロイだけ）
- `actions/checkout` は `persist-credentials: false`。
  あとのステップに GitHub のトークンを残さない
- 出すものを作るジョブでは、ほかと共有する依存のキャッシュを使わない（キャッシュの汚染を避ける）
- 依存の更新は Dependabot で週 1 回。
  出たばかりの版は 7 日待つ（`cooldown`）。
  pnpm も `minimumReleaseAge` で 3 日待ち、依存の依存を Git や URL から入れない
- ワークフローは actionlint と zizmor、スクリプトは shellcheck で確かめた

## inventory の中での扱い

- GitHub は、リポジトリの直下の `.github/workflows/` しか読まない。
  ここのワークフローは、別のリポジトリに切り出すまで動かない
- inventory の CI（文書の検査・設定の検査）は、このフォルダーも対象にする

## まだ入れていないもの

- PR ごとのプレビューの環境
- カナリアや Blue/Green（今はローリング）
- 本番の DB の写しで、マイグレーションを試すリハーサル
- 負荷のテストと、出したあとの自動の見張り（エラーの率が上がったら戻す）

## 関連

- [AWS に移すなら](aws.md)
- [Azure に移すなら](azure.md)
- [データの設計（マイグレーション）](data.md)
