# Figma を制限する仕組み

> - **結論**: MCP は、つないだ人の権限で動く。
>   範囲は、アカウント・席・ファイルの権限で区切る。
> - **読むとき**: Figma のファイルや Make を AI に触らせる前に、止められるものを調べるとき。
> - **判断ガイド**: [セキュリティ対策](../../../guides/security.md)

> **事実**。
> Figma の公式のヘルプ・開発者向けの文書・規約・更新情報で確かめた。
> 実際の組織やファイルでは試していない。
> 調べた日: 2026-12-24

「サンドボックス」と呼べるものは、Figma では 2 つだけ。
**Figma の agent と Make が動く箱**と、**プラグインが動く箱**で、どちらもファイルの権限は区切らない。

## まとめ

- **MCP サーバー**: つないだ人が開けるファイルは、AI も開ける。
  ファイルやチームを選んで許可する設定は、公式の文書に見当たらない
- **席**: Dev の席なら、キャンバスに書けるのは自分の下書きだけ。
  ほかのファイルは読むだけになる
- **ファイルの権限**: フォルダーから受け継いだ権限は、ファイルの側で弱められない
- **ブランチ**: 元のファイルを見るだけの人は、統合できない。
  使えるのは Organization 以上など
- **REST API**: 個人のトークンはファイルを選べない。
  プランのトークンは選べるが、書き込みはほとんどできない
- **agent と Make の箱**: 既定で、どの Web サイトも読める。
  書き込みの宛先は絞られている
- **IP の許可の一覧は、API のトークンと MCP に効かない**

## 1. MCP サーバー

| 観点 | リモート | デスクトップ |
|---|---|---|
| 動く場所 | Figma のサーバー | PC のデスクトップアプリ |
| キャンバスへの書き込み | できる | できない |
| 要る席 | 制限なし（回数は席による） | Dev か Full |
| つなぎ方 | Figma にログインして許可 | `127.0.0.1:3845` |

- 使えるのは、カタログに載ったクライアントだけ。
  Claude Code・Copilot CLI・Cursor などが載っている
- 使えるファイルは、**すでに自分が開けるファイルだけ**。
  反対に、開けるファイルを減らす設定は見当たらない
- サーバーが公開している OAuth の設定では、スコープは `mcp:connect` の 1 つだけ。
  **読むだけの許可を選ぶ形にはなっていない**
- デスクトップ版も、Code Connect の対応づけは書き込める

### 書き込みのツール

| ツール | できること |
|---|---|
| `use_figma` | 中身の作成・編集・**削除** |
| `create_new_file` | 下書きに新しいファイルを作る |
| `create_branch` | ブランチを作る |
| `save_file_version` | 名前付きの版を残す |
| `set_comment_resolved_state` | コメントを解決済みにする |
| `send_code_to_figma` | コードを Make か code layer に入れる |

- ほかにも、画像や図の生成・HTML の取り込み・Code Connect の対応づけ・generative plugins とシェーダーの作成・Weave の実行など、書き込むツールがある。
  公式の一覧では、書き込むツールは 20 ある
- 公式の一覧に無い、Figma の中のスキルを作る・直すツールも、つないだサーバーには出ている（2026-12-24 時点）
- `use_figma` は、Plugin API のコードをファイルの中で動かす
- 書き込みは Professional 以上（Education を含む）で、ファイルの編集の権限が要る
- 下書きの外のファイルに書くには、Full の席が要る。
  **Dev の席は、下書きには書け、ほかは読むだけ**
- Code Connect の対応づけとコメントは別。
  Dev の席でも、下書きの外に書けることがある
- 公式は、本番のファイルを変える前に、複製か下書きで試し、控えを残すよう勧めている
- 統合・ライブラリの公開・ファイルの削除・共有の設定を変えるツールは、一覧に無い。
  `use_figma` の中のコードでもできないかは**未確認**

出典: [Get started with the Figma MCP server](https://help.figma.com/hc/en-us/articles/32132100833559-Get-started-with-the-Figma-MCP-server)・[FAQ](https://help.figma.com/hc/en-us/articles/39252411778583-Figma-MCP-server-FAQs)・[Tools and prompts](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/)・[Write to canvas](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/)・[デスクトップ版](https://developers.figma.com/docs/figma-mcp-server/local-server-installation/)・[MCP サーバーの OAuth の設定](https://mcp.figma.com/.well-known/oauth-protected-resource)

## 2. 組織でつなぐアプリを絞る

Organization と Enterprise の管理者は、MCP クライアントを含むアプリを承認制にできる。
既定は「すべて許可」。

- 承認するのは、**アプリと、そのアプリが求めるスコープの組**。
  組織の全体に効く
- 承認済みのアプリが権限を増やすと、もう一度承認が要る。
  公式の例は、読むだけのアプリに、ファイルへの書き込みが足されたとき
- MCP のスコープは 1 つなので、承認で「読むだけ」に絞れるかは**未確認**
- 承認制にすると、すでにつながっている未承認のアプリも、組織のファイルに届かなくなる
- 承認を取り消しても、人が渡したトークンは消えない。
  **組織の外のファイルには、そのまま使える**
- ワークスペースやチームごとに承認を分ける設定は、このページに書かれていない
- ログインを組織でまとめる仕組み（Okta など）もある。
  つなぎ方をそろえるもので、触れるファイルは変わらない

出典: [Manage OAuth apps and MCP clients](https://help.figma.com/hc/en-us/articles/44716871463319-Manage-OAuth-apps-and-MCP-clients-for-your-organization)・[Enterprise-managed authorization](https://help.figma.com/hc/en-us/articles/41992841175959-Set-up-enterprise-managed-authorization-for-Figma-MCP)

## 3. ファイルとチームの権限

- 編集には、**編集の権限**と、その製品を使える**席**の両方が要る
- 権限は、チーム → フォルダー → ファイルの順に受け継ぐ。
  下で強めることはできるが、**弱めることはできない**
- 「組織の誰でも編集できる」という設定は、招待とは別に効く。
  招待していないアカウントでも、メンバーなら届く
- フォルダーごとに受け継ぎを切れるのは、Organization 以上。
  Professional の入れ子のフォルダーは、いつも受け継ぐ
- Starter では、プランの全員がいつも編集できる

### メンバーとゲスト

| できること | メンバー | ゲスト |
|---|---|---|
| 招待されたファイルを開く | ○ | ○ |
| 組織のチームを見て回る | ○ | × |
| 組織に公開したファイルを開く | ○ | × |
| 組織全体のライブラリを使う | ○ | 元のファイルに招待されたとき |
| 組織のプラグイン・スキルを使う | ○ | × |

- ゲストは、組織のドメインと違うメールアドレスの人。
  Organization 以上などで使える
- ゲストにも、Full の席を付けられる
- リンクを知っていれば開けるファイルは、ゲストも開ける
- Professional では、フォルダーかファイルだけに招いた人が「制限付きのメンバー」になる

### アカウントの決まり

- 規約では、アカウントは渡された本人だけのもので、ログインの情報を共有できない
- 契約者は、利用者のすべての操作に責任を持つと書かれている。
  AI エージェントの操作をどう扱うかは、規約にも AI の規約にも書かれていない
- 人にひも付かない AI 専用のアカウントを作ってよいかは**未確認**。
  サービスアカウントの案内は見つからなかった

出典: [File and folder permissions](https://help.figma.com/hc/en-us/articles/35361119554711-File-and-folder-permissions)・[Team permissions](https://help.figma.com/hc/en-us/articles/360039970673-Team-permissions)・[Members, guests, and limited access](https://help.figma.com/hc/en-us/articles/4420557314967-Members-guests-and-limited-access)・[利用規約](https://www.figma.com/legal/tos/)

## 4. ブランチと版の履歴

GitHub のブランチに近いが、守りの強さは違う。

- 使えるのは Organization・Enterprise・Government と、Education（K-12）
- ブランチだけに編集の権限を渡せる。
  その人は、元のファイルを**見る**こともできる
- 元のファイルを見るだけの人は統合できず、編集できる人に頼む
- 元のファイルを編集できる人は、**レビューなしで統合できる**。
  レビューを必須にする設定は見当たらない
- 統合は全部か無しかで、変更を選べない
- ライブラリの公開は、元のファイルからだけできる
- 統合は、前の版に戻して取り消せる

### 元に戻す

- 版は 30 分ごとに自動で残る。
  下書きと Starter で見られるのは 30 日まで
- 編集の権限があれば、前の版に戻せる。
  戻す前の状態も残る
- 消したコメントは戻らない
- ファイルの削除はゴミ箱に入り、そこから戻せる。
  ゴミ箱から完全に消すこともできる

出典: [Guide to branching](https://help.figma.com/hc/en-us/articles/360063144053-Guide-to-branching)・[Share a branch](https://help.figma.com/hc/en-us/articles/5665697002263-Share-a-branch)・[Merge branch](https://help.figma.com/hc/en-us/articles/5691189138839-Merge-branch-into-main-file)・[Version history](https://help.figma.com/hc/en-us/articles/360038006754-View-a-file-s-version-history)・[Delete and restore files](https://help.figma.com/hc/en-us/articles/360047512294-Delete-and-restore-files)

## 5. REST API のトークン

| 観点 | 個人のトークン | プランのトークン |
|---|---|---|
| ひも付く先 | 作った人 | 組織 |
| スコープ | 選べる | 選べる |
| 触れるファイル | **選べない** | 一覧で絞れる |
| 期限 | 最長 90 日 | 最長 1 年 |
| 使えるプラン | 全部 | Organization 以上 |

- スコープは操作の種類を絞るもので、ファイルは絞らない
- プランのトークンは、ファイル・フォルダー・チーム・ワークスペースの単位で絞れる。
  作るのは管理者
- プランのトークンでは、変数とコメントへの書き込みができない
- REST API に、キャンバスのレイヤーを書き換える口は見当たらない。
  書けるのは、コメント・変数（Enterprise）・dev resources・webhook など
- 2026-10-22 に、チームとフォルダーの作成・ファイルの複製・メンバーの招待が加わった。
  Enterprise の非公開の OAuth アプリだけが使える
- `files:read` は広すぎるとして非推奨。
  `file_content:read` などの細かいスコープを使う

出典: [Scopes](https://developers.figma.com/docs/rest-api/scopes/)・[Plan access tokens](https://developers.figma.com/docs/rest-api/plan-access-tokens/)・[Manage personal access tokens](https://help.figma.com/hc/en-us/articles/8085703771159-Manage-personal-access-tokens)・[REST API の更新履歴](https://developers.figma.com/docs/rest-api/changelog/)

## 6. Figma の agent と Make の箱

Figma の agent・Make のコーディングの agent・Make のプレビューを作る処理は、Figma のサーバーのコンテナで動く。

| 設定 | 読めるサイト | 書けるサイト |
|---|---|---|
| Read and web search が入（既定） | すべて | 必須のサービスと、足したサイト |
| 切 | 必須のサービスと、足したサイト | 同じ |

- 変えられるのは、Organization と Enterprise の管理者だけ
- 必須のサービスには、Figma のほか、npm などの開発の道具が入る。
  これは外せない
- サイトはドメインの名前で足す。
  ワイルドカード・パス・IP アドレスは使えない

箱が守るのは通信で、**ファイルの編集は別**。
Full の席で編集できるファイルなら、agent に編集を頼める。
見るだけの人は、相談はできるが編集はできない（自分の下書きは別）。

### 外のツールとの接続

- 外の MCP サーバーへつなぐコネクタは、通信の設定とは別に管理する
- 認証済みのコネクタと、自作のコネクタを、それぞれ組織の全体で止められる。
  ワークスペースごとには分けられない
- Figma が確かめたコネクタの**書き込みのツールは、既定で切れている**。
  ツールごとに、毎回聞く・いつも動かす・動かさない、を選べる
- 公式も、外から読む内容のプロンプトインジェクションに注意するよう書いている

### Make の公開とデータ

- 公開は、既定で Web の誰にでも向けられる。
  管理者は、組織の中だけに絞れる
- Supabase へのつなぎ込みは、管理者が止められる。
  **すでにつないだファイルは、つながったまま**
- GitHub とつなぐと、ブランチの push と PR の作成ができる

### AI の機能を止める

- Enterprise は、組織とワークスペースの単位で AI の機能を切れる
- Starter・Professional・Organization では、一度入れると切れない
- 切ったワークスペースの外では、下書きを含めて使える

出典:

- [Manage internet access](https://help.figma.com/hc/en-us/articles/39717296726679-Manage-internet-access-for-the-Figma-agent-and-Figma-Make)
- [Manage MCP connectors](https://help.figma.com/hc/en-us/articles/36343926263703-Manage-MCP-connectors-for-the-Figma-agent-and-Figma-Make)
- [Verified connectors](https://help.figma.com/hc/en-us/articles/35440096186007-Use-verified-partner-MCP-connectors-with-the-Figma-agent-and-Figma-Make)
- [agent in design files](https://help.figma.com/hc/en-us/articles/37998629035799-Work-with-the-Figma-agent-in-design-files)
- [Web publishing](https://help.figma.com/hc/en-us/articles/31242876956183-Manage-web-publishing-for-an-organization)
- [Supabase](https://help.figma.com/hc/en-us/articles/34162517434007-Manage-Supabase-for-an-organization)
- [AI settings](https://help.figma.com/hc/en-us/articles/17725942479127-Manage-AI-settings-and-content-training-for-your-team-or-organization)

## 7. プラグインの箱

| 部分 | 触れるもの | 触れないもの |
|---|---|---|
| メインの処理 | ファイルの中身 | ブラウザーの API |
| 画面（iframe） | ブラウザーの API | ファイルの中身 |

- 2 つはメッセージでやりとりする。
  だから、**箱は、ファイルの中身を外へ送ることを止めない**
- `manifest.json` の `networkAccess` に宛先を書くと、ほかへの通信を Figma が止める。
  `["none"]` で、すべて止まる
- 止まるのは、プラグインが直接つなぐ宛先だけ。
  iframe で開いたサイトが読むものには効かない
- 開発用の `manifest.json` の `build` には、読み込みの前に動かす**シェルのコマンド**を書ける（実験的な機能）
- generative plugins（agent に作らせるプラグイン）は、外の API を呼べない

### 管理者の設定

- Organization 以上などでは、プラグインを承認制にできる。
  既定は、誰でも使える
- 組織の中だけに公開したプラグインには、承認がかからない
- 承認済みのプラグインが更新されても、もう一度の承認は要らない。
  通信先が変わったときは、管理者にメールが届く
- generative plugins は、組織の全体で切れる

出典: [How plugins run](https://developers.figma.com/docs/plugins/how-plugins-run/)・[Plugin manifest](https://developers.figma.com/docs/plugins/manifest/)・[Manage plugins and widgets](https://help.figma.com/hc/en-us/articles/4404228724759-Manage-plugins-and-widgets-in-an-organization)・[プラグインの種類](https://help.figma.com/hc/en-us/articles/41407987481879-About-building-plugins-in-Figma)・[generative plugins の管理](https://help.figma.com/hc/en-us/articles/43029320389655-Manage-access-to-generative-plugins-and-shaders)

## 8. 組織の境目と記録

| 仕組み | 止めるもの・残すもの | 使えるプラン |
|---|---|---|
| 公開リンクの禁止 | 組織の外への共有 | Organization 以上など |
| 外部の内容の制限 | 組織の外での作成・編集 | Enterprise と Governance+ |
| IP の許可の一覧 | 社外からの利用 | Enterprise と Governance+ |
| Activity logs | 共有・権限・ファイルの操作 | Organization 以上など |
| Developer logs | REST API と MCP の呼び出し | Enterprise と Governance+ |

- **IP の許可の一覧は、API のトークンと MCP には効かない**。
  ゲストと組織の管理者も対象外
- 外部の内容の制限を入れると、組織の外のファイルは見るだけになる。
  MCP からの書き込みも止まるかは**未確認**
- Activity logs の出来事の一覧に、レイヤーの編集を 1 つずつ残す項目は見当たらない。
  OAuth のトークンの発行と取り消しは、API の記録に残る
- Developer logs で見られるのは、直近の 30 日。
  呼び出した人・トークン・対象のファイル・IP アドレスが分かる
- Governance+ は、Enterprise と Government に足す有料の追加機能

出典: [IP allowlist](https://help.figma.com/hc/en-us/articles/45182117742487-Set-up-an-IP-allowlist)・[Restrict external content](https://help.figma.com/hc/en-us/articles/12080587805719-Restrict-access-to-content-from-outside-your-organization)・[Public link sharing](https://help.figma.com/hc/en-us/articles/5726756336791-Manage-public-link-sharing-and-open-sessions)・[Activity logs](https://help.figma.com/hc/en-us/articles/360040449533-View-and-export-activity-logs)・[Developer logs](https://developers.figma.com/docs/rest-api/developer-logs/)・[Governance+](https://help.figma.com/hc/en-us/articles/31825370509591-Governance-for-Figma)
