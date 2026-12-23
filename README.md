# inventory

個人開発用のモノレポリポジトリです。  
アプリ開発、技術検証、資格学習、記事執筆、技術メモなどを一元管理します。

ドキュメント（技術メモ・記事・検証の記録）は、[ドキュメントサイト](https://p-ota-q.github.io/inventory/docs/) で検索しながら読めます。  
どの文書を読めばよいか迷ったら、[判断ガイド](guides/README.md) から探してください。

## ディレクトリ構成

```
inventory/
├── guides/        # 判断ガイド（文書全体の入口）
├── apps/          # 公開用アプリ（就活・ポートフォリオ等）
├── lab/           # 技術検証・実験
│   ├── typescript/
│   │   └── docs/    # 関連ドキュメント
│   ├── python/
│   └── go/
├── learning/      # 資格・言語学習
│   ├── azure/
│   └── english/
├── articles/      # ブログ・記事原稿
├── notes/         # 技術調査メモ
├── site/          # GitHub Pages のホーム・共通ナビ・配信設定
│   └── docs/        # ドキュメントサイト（Markdown から自動で作る）
└── scripts/       # 自動化スクリプト
    └── windows/   # Windows の運用（Remote Control の常駐など）
```

| ディレクトリ | 用途 |
|-------------|------|
| `guides/` | 状況から案と文書を選ぶための判断ガイド（[guides/README.md](guides/README.md)） |
| `apps/` | 公開レベルの完成度を持つアプリ（就活用アプリやポートフォリオなど） |
| `lab/` | TypeScript・Python・Goなどの技術検証・実験コード |
| `learning/` | Azure資格（AZ-104, AZ-204等）や英語学習用のコード・メモ |
| `articles/` | ZennやQiitaなどの技術記事の原稿 |
| `notes/` | 特定のアプリに依存しない汎用的な技術調査メモ |
| `site/` | GitHub Pages で公開するページの設定と、ホーム・共通ナビ・ドキュメントサイト（[site/README.md](site/README.md)） |
| `scripts/` | リポジトリや開発環境の運用のための自動化スクリプト |

## Claude Code のプラグインとスキル

このリポジトリは Claude Code のプラグインの置き場所（marketplace）を兼ねている（`.claude-plugin/marketplace.json`）。
Claude Code のセッションで次を打つと入る。

```text
/plugin marketplace add p-ota-q/inventory
/plugin install flow-proto@ota-inventory
```

| プラグイン | できること |
|-------------|------|
| `flow-proto` | 画面の流れの文字から、1 ファイルで動くワイヤーのプロトタイプを作る（[lab/typescript/flow-proto](lab/typescript/flow-proto/README.md)） |

GitHub に SSH の鍵を置いていない PC では、Claude Code を起動する前に環境変数 `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1` を設定する。

このリポジトリを開いたときだけ使うスキルは `.claude/skills/` にある。

- `autonomous-work`: 持ち主が見ていない間に、issue を使って作業を進める決まり（計画・進み具合のコメント・PR・マージしてよい範囲・公開してよいかの点検）

## セットアップ

### GitHub Copilot（モノレポ対応）

サブディレクトリを単独で開いた場合でも、リポジトリルートのカスタマイズファイル（`AGENTS.md` 等）を検出させるには、以下の VS Code 設定を有効にしてください。

```jsonc
// settings.json
{
  "chat.useCustomizationsInParentRepositories": true
}
```

### コミットテンプレート

リポジトリには [Conventional Commits](https://www.conventionalcommits.org/) 形式のコミットテンプレート（`.gitmessage`）が含まれています。  
クローン後に以下を実行してテンプレートを有効化してください。

```sh
git config --local commit.template .gitmessage
```
