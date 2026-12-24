# AI エージェントの権限と隔離

> - **結論**: 影響の範囲を区切った環境を用意し、その中では書き込みも動作確認も、承認なしで AI に任せる。
>   本番とほかのチームには、触れる道を渡さない。
> - **読むとき**: AI にコマンドやクラウドの CLI を使わせる前に、触れる範囲を決めるとき。
> - **判断ガイド**: [セキュリティ対策](../../guides/security.md)

GitHub Copilot・Claude Code と、`az` や `git` などの CLI を、AI に安全な範囲で使わせる方法を公式の資料で調べた。
Figma を AI に触らせるときの区切り方も、同じ観点でまとめた。

- 調べた日: 2026-12-23（Figma は 2026-12-24）
- 事実（`facts/`）と考察（`design/`）を分けている
- 版・既定値・プレビューの状態は変わりやすいので、入れる前に公式の情報を見直す

## まとめ

- **操作ごとの承認より、環境の区切り**（考察）: 承認は量が多いと見なくなる。
  壊れてもよい環境を渡し、人は PR と本番の前で見る
- **箱はサブスクリプションやアカウントで分ける**（考察）: 決まりは上の階層に置き、中の ID では外せないようにする
- **本番への道は CI/CD の 1 本にする**（考察）: 既定のブランチは ruleset・必須のレビュー・必須の検査で守る。
  本番の権限は、承認の付いた CI のジョブだけに渡す
- **チームの決まりで段階を選ぶ**（考察）: ローカルだけ → 開発用クラウド → 無人。
  どの段階でも、本番には触れさせない
- **予算の通知だけでは止まらない**（事実）: Azure の予算は知らせるだけで、判定も遅れる
- **コマンドの一覧も、ローカルのサンドボックスも、単独では境界にならない**（事実）: 公式にそう書かれている
- **読み取り専用の ID とフックは、選択肢の 1 つ**（考察）: 区切れない環境を調べるときや、制限を強めるときに足す

## 読む順番

1. 決める: [おすすめの構成と設定例](design/recommended-setup.md)
2. 本番を守る: [GitHub と CI/CD で本番を守る](design/github-guardrails.md)
3. クラウドまで任せる: [AI 専用のクラウド環境](design/cloud-sandbox.md)
4. 制限を強める: [制限を足す選択肢](design/extra-restrictions.md)
5. Figma を任せる: [Figma で AI に任せる範囲](design/figma-sandbox.md)
6. 広げる: [導入の段階とチームへの配り方](design/rollout.md)
7. 比べる: [仕組みの比較](design/comparison.md)
8. 根拠を見る
   - [クラウドで範囲を区切る仕組み](facts/cloud-boundaries.md)
   - [GitHub で本番を守る仕組み](facts/github-protection.md)
   - [ローカルのエミュレーター](facts/local-emulators.md)
   - [GitHub Copilot を制限する仕組み](facts/copilot.md)
   - [Claude Code を制限する仕組み](facts/claude-code.md)
   - [ツールをまたぐ隔離の仕組み](facts/isolation.md)
   - [CLI に渡す権限と記録](facts/cli-credentials.md)
   - [Figma を制限する仕組み](facts/figma.md)
9. 出典: [参考文献](references.md)

関連: [AI エージェントと LLM アプリの守り](../ai-era-security/facts/agent-and-llm-app-defense.md)・[エージェントへの指示とガードレール](../testing/design/agent-instructions.md)

## まだ確かめていないこと

- Windows と Mac の実機での、サンドボックスの動き
- 組織向けの管理設定を、実際の組織で配ったときの動き。
  設定例は、公式の見本とキーの一覧をもとに書いた
- OpenAI Codex・Gemini CLI など、ほかのエージェントの制限の仕組み
- Docker Sandboxes の公式の文書（開けなかった）
- Bicep・自動の削除・SCP の例を、実際の Azure と AWS に適用したときの動き
- AI エージェントを、コンテナの例の中で動かしたときの動き
- Figma の権限・ブランチ・管理者の設定を、実際の組織で試したときの動き
- 設定例のフックを、Claude Code と Copilot の中から呼んだときの動き。
  スクリプト単体では試した
