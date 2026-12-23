# 事実: Figma と Confluence から読む手段

> - **結論**: Figma と Confluence は公式の MCP で読め、CI では REST API やサービスアカウントを使う。
> - **読むとき**: エージェントから Figma や Confluence を読む手段と、回数の上限を確かめるとき。
> - **判断ガイド**: [デザインと上流工程](../../../guides/design.md)

> **事実のまとめ**。
> 機能ごとのまとめを作るエージェントが、デザイン・仕様・設計を読むときに使える公式の手段を並べる。
> [シナリオの材料](../../testing/facts/scenario-sources.md)と[横断検索と AI](../../cross-tool-knowledge/facts/search-and-ai.md)に書いたことは繰り返さず、確かめ直した点と足りなかった点だけを書く。
> 調べた日: 2026-12-17（Figma の MCP と Atlassian のツールは 2026-12-23 に照らし直した）

## まとめ

- **Figma MCP の読むツール**: 骨組み（`get_metadata`）・設計とコード（`get_design_context`）・画像・変数。
  ほかに FigJam（`get_figjam`）・コメント（`get_comments`、リモートだけ）
- **プロトタイプの遷移**: 公式ページのツールの一覧には無い。
  2026-12-17 のリモートのサーバーには `get_interaction_context` があり、Figma の公式リポジトリのスキルもこれで読むよう書いている
- **Figma Specs**: `figma-spec` スキルと `use_figma` で読み書きする。
  オープンβ
- **回数の上限**: Full の席は 1 日 5,000〜10,000 回、Dev の席は 1 日 200〜600 回、View・Collab の席と Starter は月 20 回。
  Full の席は、2026-12-03 に書いた「1 日 200 回」より増えている（既存の文書も、この調べで直した）
- **REST API**: 版の一覧と `version` を付けた取得、webhook（名前付きの版・Dev Mode の状態など）、ノードの注釈と Ready for dev の状態。
  CI 向けには plan access token（Organization 以上）がある
- **Confluence**: Atlassian Rovo MCP Server の v2。
  ページを読む・CQL で探す・版の一覧と差分のツールがある。
  認証は OAuth 2.1 のほか、API トークンとサービスアカウントがあり、CI から使える
- **Confluence の REST API v2**: ページの取得で本文の形式・過去の版・ラベルを選べる。
  CQL でラベル・祖先のページ・最終更新日で絞れる

関連:

- [Figma の AI の機能](../../figma/facts/ai-tools.md)
- [Figma のプロトタイプ](../../figma/facts/prototyping.md)
- [Claude Code の部品](claude-code-parts.md)

---

## 1. Figma MCP サーバー

### 読むツール

| ツール | 返すもの | 対象 |
|---|---|---|
| `get_metadata` | 骨組みの XML | Design |
| `get_design_context` | 設計情報と参考コード | Design・Make |
| `get_screenshot` | 画像 | Design・FigJam・Slides |
| `get_variable_defs` | 変数とスタイル | Design |
| `get_figjam` | 図の XML とノードの画像 | FigJam |
| `get_comments` | コメントと返信 | 全種類（リモート） |
| `get_code_connect_map` | Code Connect の対応 | Design |
| `search_design_system` | ライブラリを探す | Design（リモート） |
| `get_motion_context` | キーフレームの動き | Design |

- `get_metadata` の XML には、ノードの ID・種類・名前・位置・大きさが入る
- `get_design_context` の参考コードは、既定で React と Tailwind
- `get_comments` は、コメントへのリンク・リアクション・添付画像の URL・解決済みかを返す
- `get_figjam` が付箋・コネクタ・セクションを読めると明記した箇所は無い。
  Figma のブログは「`get_figjam` でボードから全部を取る」と書いている
- 出典: [Tools and prompts](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts)、[FigJam is now your coding agent's whiteboard too](https://www.figma.com/blog/figjam-your-coding-agents-whiteboard/)（2026-04-28）

### プロトタイプの遷移

- 2026-12-03 の調べでは「MCP で遷移が取れるか確かでない」とした。
  [シナリオの作り方](../../testing/design/scenario-workflow.md)は、この調べに合わせて直した
- 2026-12-23 の時点でも、公式ページ（Tools and prompts）の一覧に遷移を読むツールは無い
- 同じ日に、Figma のリモートのサーバーが返すツールの一覧（Claude の Figma のコネクタで見たもの）に `get_interaction_context` があった
- その説明: ノードのプロトタイプのインタラクションのデータを取る。
  `overview` は Markdown の短い要約、`detail` は全部の項目を JSON で返す。
  どちらもノードの下を全部たどる
- 引数: `fileKey`・`nodeId`・`mode`・`limit`（既定 100、最大 1,000）
- Figma の公式リポジトリの `figma-add-prototyping` スキルは「読むだけなら `get_interaction_context`。
  広い範囲は `overview`、決まった範囲は `detail`」と書いている
- 書き換えは `use_figma` の中の Interactivity API（`getInteractionsAsync` など）で行う。
  その実行環境では Reactions API を使えない、とスキルに書かれている
- 出典: [figma-add-prototyping の SKILL.md](https://github.com/figma/mcp-server-guide/blob/main/skills/figma-add-prototyping/SKILL.md)

### そのほかのツール

- 2026-12-17 のサーバーには `create_session` もある。
  作業の最初に 1 回呼び、返る ID をほかのツールに渡すよう説明されている。
  公式ページには載っていない
- 書くツール（`use_figma`・`generate_figma_design`・`create_new_file` など）も同じサーバーにある。
  多くはリモートだけ

### Figma Specs

- キャンバスやボードの横に置く、共同編集の文書。
  単独のファイルにも、Design・FigJam のファイルへの埋め込みにもできる
- 中身は GitHub 形式の Markdown で、`SPEC_BLOCK` のノードの下にある
- エージェントは `figma-spec` スキルを読み、`use_figma` で読む・作る・直す
- 読むには仕様へのアクセス、直すには編集の権限とリモートのサーバーが要る
- 状態はオープンβ。
  Starter を含む全部のプランで使える
- 出典: [Guide to Specs in Figma](https://help.figma.com/hc/en-us/articles/44049066011671-Guide-to-Specs-in-Figma)、[figma-spec の SKILL.md](https://github.com/figma/mcp-server-guide/blob/main/skills/figma-spec/SKILL.md)

### 回数の上限

| 席 | Professional | Organization | Enterprise |
|---|---|---|---|
| Full | 1 日 5,000 | 1 日 7,500 | 1 日 10,000 |
| Dev | 1 日 200 | 1 日 200 | 1 日 600 |
| View・Collab | 月 20 | 月 20 | 月 20 |

- Starter は月 20 回。
  Education は Professional と、Government は Enterprise と同じ
- 数えるのは Figma のデータを読むツール。
  数えない例: `add_code_connect_map`・`create_new_file`・`generate_figma_design`・`whoami`
- 上の数字は、ヘルプセンターの FAQ で確かめた。
  1 分あたりの上限は、FAQ には書かれていない
- 開発者向けの Rate limits & access も、2026-12-23 には同じ数字になっていた（2026-12-16 には古い表が残っていた）
- GitHub の README は「Dev・Full の席は 1 分あたりの上限が REST API の Tier 1 と同じ」「Starter と View・Collab は月 6 回まで」と書いている。
  公式ページ（月 20 回）と食い違う
- 出典: [Rate limits & access](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/)、[Figma MCP server FAQs](https://help.figma.com/hc/en-us/articles/39252411778583-Figma-MCP-server-FAQs)、[mcp-server-guide の README](https://github.com/figma/mcp-server-guide)

### Claude Code への追加と認証

- **勧められている形**: プラグインで入れる（MCP の設定と Figma のスキルが入る）。
  `claude plugin install figma@claude-plugins-official`
- **手で足す形**: `claude mcp add --transport http figma https://mcp.figma.com/mcp`。
  スキルは入らない
- 認証は `/mcp` から、ブラウザで Figma にサインインして「Allow access」
- デスクトップのサーバーは `http://127.0.0.1:3845/mcp`。
  デスクトップアプリと、Dev か Full の席が要る
- MCP サーバーは独自の OAuth を使い、REST API のスコープの設定は要らない
- CI のように人がいない所から MCP を使う手順は、読んだ範囲には無かった
- 出典: [Claude and Figma: Set up the MCP server](https://help.figma.com/hc/en-us/articles/39888612464151-Claude-and-Figma-Set-up-the-MCP-server)、[Scopes](https://developers.figma.com/docs/rest-api/scopes/)

---

## 2. Figma REST API

### 版

- `GET /v1/files/:key/versions` で版の一覧を取る。
  版ごとに ID・作った日時・ラベル・説明・作った人が入る
- `GET /v1/files/:key`・`/nodes`・`GET /v1/images/:key` に `version`（版の ID）を付けると、その版を取れる
- 出典: [Version history endpoints](https://developers.figma.com/docs/rest-api/version-history-endpoints/)、[File endpoints](https://developers.figma.com/docs/rest-api/file-endpoints/)

### ノードに入る状態と注釈

- **Ready for dev**: FRAME と SECTION の `devStatus`。
  種類は `READY_FOR_DEV` と `COMPLETED`、任意で説明が付く
- **注釈**: FRAME などの `annotations`。
  ラベルと、固定したプロパティ（幅・塗り・文字の大きさなど）の一覧
- **遷移**: `interactions`・`transitionNodeID`・`flowStartingPoints`（[シナリオの材料](../../testing/facts/scenario-sources.md#rest-apiプロトタイプの情報)）
- 出典: [File node types](https://developers.figma.com/docs/rest-api/file-node-types/)、[File property types](https://developers.figma.com/docs/rest-api/file-property-types/)

### 画像

- `GET /v1/images/:key` で、ノードを画像に書き出す。
  形式は jpg・png・svg・pdf、倍率は 0.01〜4
- 画像の URL は 30 日で切れる
- 出典: [File endpoints](https://developers.figma.com/docs/rest-api/file-endpoints/)

### webhook

| イベント | 送られるとき |
|---|---|
| `FILE_VERSION_UPDATE` | 名前付きの版を作ったとき |
| `DEV_MODE_STATUS_UPDATE` | Dev Mode の状態が変わったとき |
| `FILE_UPDATE` | 編集が止まって 30 分以内 |
| `FILE_COMMENT` | コメントが付いたとき |
| `LIBRARY_PUBLISH` | ライブラリを公開したとき |
| `FILE_DELETE` | ファイルを消したとき |

- `DEV_MODE_STATUS_UPDATE` には、ノードの ID・状態（`NONE`・`READY_FOR_DEV`・`COMPLETED`）・変更の説明が入る
- 付ける単位はチーム・プロジェクト・ファイル。
  作る・変えるのは API だけで、画面は無い
- 失敗したら 5 分後・30 分後・3 時間後に送り直す
- 出典: [Webhooks](https://developers.figma.com/docs/rest-api/webhooks/)、[Webhooks events](https://developers.figma.com/docs/rest-api/webhooks-events/)

### 認証と上限

- **personal access token**: 作った人として動く。
  個人のスクリプト向け
- **plan access token**: Organization と Enterprise だけ。
  人に結び付かず、CI/CD に向くと書かれている。
  期限は最長 1 年
- **OAuth アプリ**: 利用者の代わりに動くアプリ向け
- スコープは `file_content:read`・`file_versions:read`・`file_comments:read`・`webhooks:write` など。
  スコープは、組織やファイルの持ち主が与えた権限を超えない
- 上限は、席の種類・エンドポイントの Tier・プランで決まる。
  View・Collab の席は、ファイルを読む Tier 1 が月単位の少ない回数に絞られる
- 出典: [Authentication](https://developers.figma.com/docs/rest-api/authentication/)、[Scopes](https://developers.figma.com/docs/rest-api/scopes/)、[Rate limits](https://developers.figma.com/docs/rest-api/rate-limits/)

---

## 3. Rovo MCP Server（Confluence）

### Confluence のツール

| ツール | 内容 |
|---|---|
| `getConfluenceContent` | ページなどを読む |
| `searchConfluence` | CQL で探す |
| `createConfluenceContent` | ページなどを作る |
| `updateConfluenceContent` | ページなどを直す |
| `listConfluenceContentVersions` | 版の履歴 |
| `diffConfluenceContentVersions` | 版どうしの差分 |
| `getConfluenceContentLabels` | ラベル |
| `listConfluenceComments` | コメント |
| `watchConfluenceContent` | 更新を購読する |

- 上の 4 つは Primary で、エージェントから直接見える。
  ほかは `discover` で探し、`executeRead`・`executeWrite`・`executeDestructive` で動かす。
  3 つの違いは、エージェントの側で求める確認の強さ
- スコープは読む・書く・探すで分かれる（`read:confluence:agent-interface` など）
- 一覧のツールは v2 だけで使える。
  v1 を使っているものも、2027-03-01 から v2 のツールに切り替わる
- 日本語のページには `searchConfluenceUsingCql` という名前が残っている。
  名前はページと時期で違うので、`/mcp` で見える名前を使う
- 出典: [Supported tools](https://support.atlassian.com/atlassian-ai-gateway/docs/supported-tools/)、[Get started](https://support.atlassian.com/atlassian-ai-gateway/docs/get-started-with-the-atlassian-remote-mcp-server/)

### Claude Code への追加

- `claude mcp add --transport http atlassian https://mcp.atlassian.com/v2/mcp` のあと、`/mcp` で認証する
- 出典: [Get started](https://support.atlassian.com/atlassian-ai-gateway/docs/get-started-with-the-atlassian-remote-mcp-server/)

### 認証

- **OAuth 2.1**: 主な方法。
  人がブラウザで同意する
- **API トークン**: 管理者が有効にしたときだけ。
  個人の API トークン（Basic）と、サービスアカウントの API キー（Bearer）
- **client credentials**: サービスアカウント向けで、勧められている。
  トークンを `https://auth.atlassian.com/oauth/token` から取る。
  作るのは組織の管理者で、スコープは後から変えられない
- API トークンとサービスアカウントは「人がいない所（CI/CD・定期のジョブ）」向けと書かれている
- 出典: [Authentication and authorization](https://support.atlassian.com/atlassian-ai-gateway/docs/authentication-and-authorization/)、[Authenticate with a service account](https://support.atlassian.com/atlassian-ai-gateway/docs/authenticate-with-a-service-account/)

### 管理者の設定と費用

- 管理者は、アプリごとに読む・書く・探すを、許可・禁止・一部だけ許可にできる。
  変更はすぐ効く
- IP の許可リスト・認証の方法・リダイレクト先の許可リストで止められる
- Confluence のページの中身を取るような、1 つの製品の文脈の取得は Rovo クレジットを使わない。
  複数の製品をまたぐ呼び出しは、多くが 1 回 1〜10 クレジット
- 1 分あたりの呼び出しの上限は、読んだページには無かった
- 出典: [Configure Atlassian MCP server permissions](https://support.atlassian.com/security-and-access-policies/docs/configure-atlassian-mcp-server-permissions/)、[Rovo usage limits](https://support.atlassian.com/rovo/docs/rovo-usage-limits/)

---

## 4. Confluence の REST API と CQL

### ページの取得（v2）

`GET https://{your-domain}/wiki/api/v2/pages/{id}` の主な引数:

| 引数 | 内容 |
|---|---|
| `body-format` | 本文の形式 |
| `version` | 過去の版の番号 |
| `include-labels` | ラベルも返す |
| `include-version` | 今の版（既定で返す） |
| `include-versions` | 版の一覧も返す |

- `body-format` は `storage`・`atlas_doc_format`・`view`・`export_view` など
- 版には、番号・作った日時・メッセージ・小さな変更か、が入る
- ラベルの付いたページは `GET /labels/{id}/pages` で取る
- 出典: [Confluence REST API v2: Page](https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/)、[OpenAPI の定義](https://dac-static.atlassian.com/cloud/confluence/openapi-v2.v3.json)

### CQL

```text
label = "f-03" and type = page
ancestor = 100200
parent = 100200
lastmodified >= now("-1d")
space = DEV order by created desc
```

- `ancestor` は子と子孫の全部、`parent` はすぐ下の子だけ
- 否定の式は、最初の節に置けない。
  ラベルでは並べ替えられない
- 出典: [Advanced searching using CQL](https://developer.atlassian.com/cloud/confluence/advanced-searching-using-cql/)、[Search](https://developer.atlassian.com/cloud/confluence/rest/v1/api-group-search/)

### 更新を知る

- MCP の `watchConfluenceContent`・`watchConfluenceLabel` は、利用者としての購読で、webhook ではない
- Confluence の webhook の公式ページは、今回は見つけられなかった
