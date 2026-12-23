# ツール同士をつなぐ（リンク・同期・議事録・個人の入口）

> - **結論**: Jira キーを書くだけで多くのツールはつながるが、両方向の同期には別の製品が要る。
> - **読むとき**: Jira・GitLab・Figma・Confluence のつなぎ方を調べるとき。
> - **判断ガイド**: [情報の整理と共有](../../../guides/knowledge.md)

> **事実のまとめ**。
> 公式ドキュメント・製品の説明を出典つきで並べる。
> 筆者の推測・考察は入れない（考察は [design/](../design/) に分ける）。
> 調べた日: 2026-12-08（2026-12-23 に公式の情報で見直した）

## まとめ

- **Jira × GitLab は「Jira キーを書くだけ」でつながる**: ブランチ名・コミット・MR に Jira キーを書くと、Jira の開発パネルに出る。
  パイプラインのビルドとデプロイの情報も Jira に送られる。
  Smart Commits でコミットから課題を動かせる
- **Figma for Jira で、デザインと課題が両方向につながる**: Jira に紐づけた Figma ファイルは Dev Mode の「Dev resources」に出る。
  Dev Mode の「開発準備完了」の状態は Jira にも反映される。
  FigJam・Figma の Jira ウィジェットで課題を直せるが、正の情報は Jira に残る
- **リンクと同期は別物**: 標準の GitHub for Jira はリンクを作るだけで、同期はしない。
  両方向の同期には Unito・Exalate などを使う
- **議事録から Jira へは一部だけ自動**: Confluence の AI で、議事録のアクションアイテムを Jira の作業項目に変えられる。
  Loom の会議の録画から、Jira の更新を AI が提案する機能も出た
- **決定はリポジトリに残す方法がある**: ADR（Architecture Decision Record）をリポジトリに置き、PR でレビューする
- **個人でもできる入口がある**: ブラウザのサイト検索（`%s`）や Raycast の拡張

関連: [横断検索と AI](search-and-ai.md)、[開発者ポータルとデータ分析](portals-and-analytics.md)

---

## 1. Jira × GitLab（開発パネル）

### Jira キーをどこに書くと何が出るか

| 書く場所 | Jira の開発パネルに出るもの |
|---|---|
| ブランチ名 | ブランチ・デプロイへのリンク |
| コミットメッセージ | コミット・デプロイへのリンク |
| MR のタイトル・説明 | MR・ブランチ・パイプライン・デプロイへのリンク、レビュアーと承認の状態 |

この表は GitLab for Jira Cloud アプリの場合。
Jira DVCS コネクタは、ビルドとデプロイを送らない。

- つなぎ方: Jira Cloud は GitLab が作った「GitLab for Jira Cloud」アプリ、Jira Data Center・Server は Atlassian の Jira DVCS コネクタ
- パイプライン: GitLab でパイプラインが動くと、ブランチ名とコミットメッセージから Jira キーを探し、見つかればビルドとデプロイの情報を Jira に送る
- 出典: [Jira development panel（GitLab）](https://docs.gitlab.com/integration/jira/development_panel)、[Integrate GitLab with Jira（Atlassian）](https://support.atlassian.com/jira-cloud-administration/docs/integrate-gitlab-with-jira/)

### Smart Commits

- 書き方: `<ISSUE_KEY> <無視されるテキスト> #<コマンド> <引数>`。
  1 つのコミットで複数のコマンドを使える
- 例: `KEY-123 #close Closing issue`。
  コメントの追加、作業時間の記録、ワークフローの任意の状態への移動ができる
- 条件: GitLab と Jira のメールアドレスかユーザー名が同じこと。
  コミットメッセージは 1 行で書く
- 古い版の GitLab を使っているなら、その版のドキュメントで確かめる
- 出典: [Jira development panel（GitLab）](https://docs.gitlab.com/integration/jira/development_panel)

---

## 2. Figma × Jira

- **Dev resources**: Figma for Jira で Jira の課題に紐づけた Figma ファイルは、Dev Mode の「Dev resources」に出る。
  Figma 側から紐づけても、Jira のリンクが Dev resources に自動で入る
- **Jira プラグイン**: デザイナーが Figma を離れずに、デザインを Jira の課題に紐づけられる。
  Design Mode と Dev Mode の両方で使える
- **状態の同期**: 「Ready for dev」は Figma の Dev Mode の状態を写す。
  ファイル単位の webhook で、状態が変わったときやファイルが更新されたときに Jira が更新される
- **Jira ウィジェット**: Figma・FigJam の中で、担当者・優先度・状態・課題の種類を変えられる。
  正の情報は Jira に残る
- **状態の同期の設定**: ファイルを紐づけると webhook が自動で登録される。
  Figma のチームの URL の登録や、管理者の設定は要らない（2026-12-18 更新のヘルプ）
- **入れるのに必要な権限**: Jira のサイト管理者と、Figma のチーム管理者（2026-12-23 に確認）。
  アプリを入れなくても、課題の「Add design」に Figma の URL を貼る方法は使える

- 報告されている問題: プラグインで紐づけると URL の `mode=dev` が消え、デザインモードで開いてしまうという報告がある（直ったかは確かめていない）
- 出典: [Figma for Jira（Atlassian Marketplace）](https://marketplace.atlassian.com/apps/1217865/figma-for-jira)、[Figma ヘルプ](https://help.figma.com/hc/en-us/articles/360039827834-Jira-and-Figma)、[Atlassian コミュニティの解説](https://community.atlassian.com/forums/discussion/2595042/keep-design-and-dev-in-sync-with-figma-for-jira)、
  [Integrate Figma with Jira（Atlassian）](https://support.atlassian.com/jira-cloud-administration/docs/integrate-figma-with-jira)、[`mode=dev` が消える報告（Figma フォーラム）](https://forum.figma.com/suggest-a-feature-11/jira-x-figma-plugin-should-preserve-dev-mode-url-parameter-22396)

---

## 3. 両方向の同期

- **Unito**
  - 対象: Jira ⇄ GitHub、Jira ⇄ GitLab
  - 内容: 項目ごとに片方向か両方向かを選べる（状態、コメントなど）。
    条件で同期する課題を絞れる。
    SOC 2 の認証を持つ（掲載ページの記載）
  - 出典: [GitLab との同期](https://marketplace.atlassian.com/apps/1218054/sync-jira-with-gitlab)、[GitHub との同期](https://marketplace.atlassian.com/apps/1218053/sync-jira-with-github)
- **Exalate**
  - 対象: Jira ⇄ GitHub ほか
  - 内容: 方向（push・pull・両方向）と項目（状態・ラベル・マイルストーン・コメント・担当者・カスタム項目）を決める。
    設定は Groovy のスクリプト。
    両側にそれぞれ入れてライセンスが要る
  - 出典: [Exalate（Atlassian Marketplace）](https://marketplace.atlassian.com/apps/1221082/exalate-connector-for-jira-github-integration)

- 標準の GitHub for Jira アプリはリンクを作るが、作業項目は同期しない。
  そのため、本当の両方向の同期には他社のツールが使われる（[Atlassian コミュニティの解説](https://community.atlassian.com/forums/App-Central-articles/How-To-Set-up-a-Two-Way-Jira-GitHub-Integration/ba-p/2692144)）
- Exalate の公式の対応一覧に、GitLab は載っていない（2026-12-23 に確認。[Exalate connectors](https://docs.exalate.com/docs/exalate-supported-integrations)）
- 汎用の自動化（Zapier）にも、Jira の課題に Figma の Dev resources を足すテンプレートがある（[Zapier](https://zapier.com/apps/figma/integrations/jira-software-cloud/255669972/add-figma-dev-resources-for-new-jira-issues)）

---

## 4. 議事録・意思決定

### 議事録から Jira へ（Atlassian）

- **Confluence の AI で、議事録の担当者つきのアクションアイテムを Jira の作業項目に変える**: 使える
- **Loom の AI 議事録（担当者つきのアクションアイテム・決定・フォローアップを拾い、Confluence に保存）**: 使える。
  Loom の Business+ AI か Enterprise と、Confluence の契約が必要
- **Loom の会議の録画から、AI が Jira の作業項目の更新を提案する**: 使える。
  担当者・優先度・状態の変更やコメントを提案し、人が受け入れるか捨てるかを選ぶ。
  Jira Cloud の Standard 以上と、Loom AI が要る（[ヘルプ](https://support.atlassian.com/loom/docs/get-ai-suggested-work-item-updates-from-loom-meetings-in-jira/)）
- **Rovo のエージェントが議事録を読んで、関係する Confluence のページ・Jira の課題を自動で更新する**: 「将来」と書かれている
- **Loom でバグを録画すると、AI が再現手順つきの報告を作り、Jira に送れる**: 使える

- 出典: [Loom AI-powered meeting notes](https://www.atlassian.com/blog/ai-at-work/loom-ai-powered-meeting-notes)、[Turn meetings and bugs into action](https://www.atlassian.com/blog/loom/turn-meetings-and-bugs-into-action)、[Use Loom with Jira and Confluence](https://support.atlassian.com/loom/docs/use-loom-with-jira-and-confluence/)、[機能の要望 LOOM-251](https://jira.atlassian.com/browse/LOOM-251)

### ADR

Architecture Decision Record

- Michael Nygard が 2011 年に示した、設計の決定を 1 件ずつ記録する形
- 決定を、対象のコードのリポジトリに置く（`doc/adr` がよく使われる）。
  コードと同じく PR でレビューできる
- ADR を置いたら、コードレビューで参照できる（AWS のガイダンス）
- テンプレート: MADR（Markdown の ADR）、Nygard の形、Y-Statement
- 解説の中には、ADR は記録するだけで決定を守らせはしない、コーディングエージェントは決定を無視して最短の修正をすることがある、という意見もある（ベンダーの解説で、意見寄り）
- 出典: [Architecture Decision Record（Martin Fowler）](https://www.martinfowler.com/bliki/ArchitectureDecisionRecord.html)、[MADR](https://github.com/adr/madr)、[AWS Prescriptive Guidance](https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/resources.html)、[Red Hat の解説](https://www.redhat.com/architect/architecture-decision-records)、[Qodo の用語解説](https://www.qodo.ai/glossary/what-is-an-architecture-decision-record/)

---

## 5. 個人でできる入口

### ブラウザのサイト検索

- Chrome のアドレスバーを右クリック →「検索エンジンを管理」で、名前・キーワード・`%s` を入れた URL を登録する
- 例: URL を `https://（Jira の URL）/browse/%s`、キーワードを `i` にすると、`i` → Tab → `DEMO-1` で課題を直接開ける
- 1 つの登録で 1 つの Jira の URL を扱う。
  複数あるなら別のキーワードにする
- 出典: [Search Jira from your Browser（Atlassian コミュニティ）](https://community.atlassian.com/forums/Jira-articles/Search-Jira-from-your-Browser/ba-p/1608833)

### Raycast の拡張

- **Jira（Raycast）**: 課題・スプリントの操作、課題の検索
- **Jira Search**: 課題・プロジェクト・ボード・フィルターの検索
- **Atlassian Data Center**: 自社でホストする Confluence（ページ・スペース・ユーザー）と Jira（課題・ボード・通知）。
  CQL・JQL に対応
- **GitHub**: リポジトリの検索、PR の作成・マージ、issue・Actions の管理、通知
- **Figma**: チームをまたいでファイル・プロジェクトを検索、お気に入り、最近のファイル
- **Owledge**: Notion・Figma・GitHub・Miro・Jira などを 1 つの検索で

- 出典: [Raycast の拡張（GitHub）](https://github.com/raycast/extensions)、[Atlassian Data Center 拡張](https://raycast.com/tofrankie/atlassian-data-center)、[Raycast でConfluence・Jira を検索（DEV Community）](https://dev.to/frankie/search-confluence-or-jira-with-raycast-3eep)
- Raycast の Windows での動作は確かめていない

---

## 確認できなかったこと

- Figma for Jira の `mode=dev` の問題が直ったか
- Rovo のエージェントが議事録から自動で更新する機能の提供時期
