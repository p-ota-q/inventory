# AIコーディングツール比較

> - **結論**: IDE を変えないなら Copilot、AI 特化のエディタなら Grok Build、ターミナル中心なら Claude Code。
> - **読むとき**: AI コーディングツールを、機能・対応環境・料金で選ぶとき（2026-12-11 の時点）。
> - **判断ガイド**: [AI ツール](../../guides/ai.md)

> 最終更新: 2026年12月11日（2026年4月14日の版を、公式ドキュメントで確かめ直した）  
> 公式ドキュメントをもとに調査。
> 料金・機能は変更される可能性があります。

## 4 月の版から変わったこと

- **GitHub Copilot**: 2026-06-01 から、プレミアムリクエストではなく AI Credits で課金する。
  上位の Max プランが加わった
- **Cursor**: 2026-08-14 に SpaceX が買収し、2026-11-30 に「Grok Build」へ名前が変わった
- **Claude Code**: 個人向けの上位プランが Max（$100）と Ultra（$200）になった
- **Antigravity**: Google の製品で、公式サイトは antigravity.google だった（4 月の版の URL は誤り）

## ツール一覧

| ツール | 開発元 | 形態 |
|--------|--------|------|
| GitHub Copilot | GitHub (Microsoft) | IDE拡張 + クラウドエージェント + CLI |
| Grok Build（旧 Cursor） | SpaceX（旧 Anysphere） | デスクトップアプリ（VS Code fork）+ ターミナル |
| Claude Code | Anthropic | CLI + IDE拡張 + デスクトップアプリ + Web |
| Google Antigravity | Google | アプリ + CLI + IDE拡張 + SDK |

公式サイト:
[GitHub Copilot](https://github.com/features/copilot) ／ [Grok Build](https://grok.com/news/cursor-is-now-grok-build) ／ [Claude Code](https://code.claude.com/) ／ [Google Antigravity](https://antigravity.google/)

---

## 1. GitHub Copilot

**公式ドキュメント**: [GitHub Copilot のドキュメント](https://docs.github.com/copilot)

### 概要
GitHub/Microsoft が提供するAIコーディングアシスタント。
VS Code、Visual Studio、JetBrains、Xcode、Neovim、Eclipse など幅広いIDEに対応。
GitHub上でのコードレビューやIssueのトリアージまで統合されている。

### 主な機能
- **インライン補完**: コード入力中のリアルタイム補完（コンテキスト対応）
- **エージェントモード**: チャットで指示し、ファイル編集・コマンド実行を自律的に実行
- **クラウドエージェント**: GitHub Issue を割り当てると、バックグラウンドでPRを自動作成
- **コードレビュー**: PR上でのAIレビュー
- **Copilot CLI**: ターミナル上での自然言語コマンド
- **カスタマイズ**: `AGENTS.md`、`.instructions.md`、カスタムエージェント、MCP対応
- **マルチモデル**: Anthropic、Google、OpenAI、xAI などのモデルから選択可能
- **他社のエージェント**: Claude Code と Codex に作業を任せられる（プランの表では Pro+ と Max）

### 対応プラットフォーム
VS Code, Visual Studio, JetBrains IDEs, Xcode, Neovim, Eclipse, Raycast, SQL Server Management Studio, Zed

### 料金プラン（個人向け）

| プラン | 月額 | 毎月の AI Credits |
|--------|------|------------------|
| Free | $0 | 少量（補完は月 2,000 回） |
| Pro | $10 | $15 分、補完は無制限 |
| Pro+ | $39 | $70 分、補完は無制限 |
| Max | $100 | $200 分、補完は無制限 |

1 AI Credit は $0.01 で、使ったトークンの量とモデルの単価で減る。
Pro から上はクラウドエージェントとコードレビューを使える。
詳しくは [GitHub Copilot 対応 AI モデル一覧](models-overview.md) と [GitHub Copilot の料金プラン](https://github.com/features/copilot/plans)。

---

## 2. Grok Build（旧 Cursor）

**公式の案内**: [Cursor is now Grok Build](https://grok.com/news/cursor-is-now-grok-build)

### 概要
Anysphere 社が開発した AI 特化型コードエディタ Cursor が、名前を変えたもの。
SpaceX が 2026-08-14 に Anysphere の買収を終え、2026-11-30 に Grok Build のデスクトップアプリになった。
公式の案内では、IDE・エージェントのセッション・他社のモデルの使い方は変わらない。

- 元からある Grok Build のターミナル版（TUI）は、Cursor のエージェントと他社のモデルを取り込んだ
- Slack・GitHub・Linear・Jira で呼ぶ名前は、2026-12-07 から `@Cursor` ではなく `@Build`
- cursor.com の料金とドキュメントのページは、grok.com 側へ転送される

### 主な機能

Cursor のときから続くもの（名前が変わる前の公式サイトの説明から）。

- **Tab補完**: 独自に特化したモデルにより、次のアクションを高速・高精度で予測
- **エージェントモード**: タスクを指示すると、コードベースを理解した上でファイル編集を自律実行
- **クラウドエージェント**: 専用コンピューターで機能構築・テスト・デモをエンドツーエンドで実行
- **コードベースインデックス**: プロジェクト全体をセマンティックに理解
- **Bugbot**: PR上でのAIコードレビュー
- **マルチモデル**: OpenAI、Anthropic、Google、SpaceXAI、独自モデルから選択
- **MCP対応**: スキル、フック、MCPサーバー連携

### 料金プラン（個人向け）

新しく契約する人は、Grok の各サービスをまとめた「The X Subscription」に入る。
[grok.com の料金](https://grok.com/pricing)（2026-12-11 に確認）から。

| プラン | 月額 | Grok Build で使える量 |
|--------|------|--------------------|
| Free | $0 | 少量のエージェント |
| Plus | $8 | 共通の使用量の枠 |
| Premium | $30 | Plus の 4 倍 |
| Super | $100 | Plus の 15 倍 |
| Ultra | $200 | Plus の 50 倍 |

- Premium から上で、クラウドエージェント・自動化・AI のコードレビューを使える
- Grok Build で他社のモデルを使った分は、別に請求される

Cursor のときのプラン（Hobby 無料・Pro $20・Pro+ $60・Ultra $200）は、契約中の人はそのまま続けられる。
出典は [以前の Cursor のプラン](https://docs.grok.com/build/agents-window/account/pricing/legacy-cursor-plans)（2026-12-09 更新）。

---

## 3. Claude Code

**公式ドキュメント**: [Claude Code のドキュメント](https://code.claude.com/docs/en/overview)

### 概要
Anthropic社が開発したエージェント型コーディングツール。
ターミナルCLIが中心で、VS Code・JetBrains・デスクトップアプリ・Webブラウザからも利用可能。
コードベース全体を読み取り、ファイル編集やコマンド実行を自律的に行う。

### 主な機能
- **エージェント型開発**: コードベースを理解した上で、機能構築・バグ修正・リファクタリングを自律実行
- **コードオンボーディング**: 数秒でコードベース全体をマッピング・説明
- **Issue → PR**: GitHub/GitLabのIssueを読み取り、コードを書き、テスト実行、PR提出まで自動化
- **マルチファイル編集**: 依存関係を理解した上での複数ファイル同時編集
- **CLAUDE.md**: プロジェクト固有の指示を永続化
- **MCP対応**: 外部ツール・API連携
- **カスタムエージェント**: Agent SDKで独自ワークフローを構築可能
- **マルチプラットフォーム**: ターミナル、VS Code、JetBrains、デスクトップ、Web、Slack
- **スケジュールタスク**: 定期実行タスクの設定

### 対応プラットフォーム
ターミナルCLI（Windows/macOS/Linux）、VS Code、JetBrains、デスクトップアプリ、Web、iOS、Slack、Chrome

### 料金プラン（個人向け）

[Claude の料金](https://claude.com/pricing)（2026-12-11 に確認）から。

| プラン | 月額 | 主な内容 |
|--------|------|----------|
| Free | $0 | Claude Code は使えない |
| Pro | $20（年払い $17） | Opus・Sonnet・Haiku |
| Max | $100 | Pro の 5 倍の使用量 |
| Ultra | $200 | 週の使用量が Pro の 10 倍 |

- Pro では、Fable は追加の使用量のクレジットで使う
- Max と Ultra では、週の上限の半分まで Fable を使える
- 4 月の版の「Max 20x」は、今は Ultra という名前で載っている

---

## 4. Google Antigravity

**公式サイト**: [Google Antigravity](https://antigravity.google/)

> 4 月の版では、別の URL を公式サイトとして載せていて開けなかった。
> 正しくは Google の製品で、公式サイトは上のリンク。

### 概要
Google のエージェント型の開発ツール。
アプリ（macOS・Windows・Linux）・CLI・IDE 拡張・IDE・Python の SDK から使える。

### 料金プラン

[Antigravity の料金](https://antigravity.google/pricing)（2026-12-11 に確認）から。

| プラン | 月額 | 使える主なモデル |
|--------|------|-----------------|
| Individuals | $0 | Gemini 4 Hydrogen |
| Google AI Pro | 記載なし | Gemini 4 Neon・Carbon、Claude |
| Google AI Ultra | 記載なし | Pro と同じ＋他社のモデル |
| Business | 1 席 $30〜 | Gemini 4 Argon なども |

- 使える量は、無料は週ごと、Pro・Ultra は 5 時間ごとに戻る
- Pro・Ultra で使える Claude は、Sonnet 5.5 と Opus 5.5（どちらも thinking）
- Business は Google Cloud の契約で、席なしの従量課金もある

---

## 比較表

| 項目 | GitHub Copilot | Grok Build | Claude Code |
|------|---------------|--------|-------------|
| **形態** | IDE拡張 | スタンドアロンIDE | CLI + IDE拡張 |
| **ベースエディタ** | VS Code等に統合 | VS Code fork | 独自CLI / VS Code拡張 |
| **インライン補完** | ✅ | ✅（独自Tabモデル） | ❌ |
| **エージェントモード** | ✅ | ✅ | ✅（デフォルト動作） |
| **クラウドエージェント** | ✅ | ✅ | ✅（Web/デスクトップ） |
| **コードレビュー** | ✅ | ✅（Bugbot） | ✅（GitHub Actions連携） |
| **CLI** | ✅ | ✅ | ✅（メイン機能） |
| **マルチモデル** | ✅ | ✅ | ❌（Claudeのみ） |
| **MCP対応** | ✅ | ✅ | ✅ |
| **カスタム指示** | AGENTS.md / .instructions.md | .cursor/rules | CLAUDE.md |
| **無料プラン** | あり（少量） | あり（少量） | なし |
| **有料最安** | $10/月 | $8/月 | $20/月 |
| **開発元** | GitHub (Microsoft) | SpaceX | Anthropic |

Grok Build の「カスタム指示」は、Cursor のときの書き方。
名前が変わったあとも同じかは、まだ確かめていない。

## 選び方の目安

- **既存のIDE環境を変えたくない** → GitHub Copilot（幅広いIDE対応）
- **AI特化のエディタ体験が欲しい** → Grok Build（旧 Cursor、Tab補完が強力）
- **ターミナル中心のワークフロー / 大規模リファクタリング** → Claude Code（CLIベース）
- **コストを抑えたい** → GitHub Copilot Free or Pro（$0〜$10/月）
- **複数AIモデルを使い分けたい** → GitHub Copilot、Grok Build、Google Antigravity
