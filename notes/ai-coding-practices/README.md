# トークンを節約しつつ精度を保つ使い方

> - **結論**: 考える量は既定のまま、確かめる手段を渡し、作業ごとに会話を分ける。
>   モデルは、Claude Code なら強いモデル 1 つ、Copilot なら Copilot Fusion に任せる。
> - **読むとき**: AI のコーディングツールの費用を抑えたいときや、前に覚えた使い方がまだ有効かを見直すとき。
> - **判断ガイド**: [AI ツール](../../guides/ai.md)

GitHub Copilot と Claude Code の使い方が、2024 年からどう変わり、今は何がよいのかを公式の資料で調べた。

- 調べた日: 2026-12-23（2026-12-24 に、一次情報ともう一度照らし合わせた）
- 事実（`facts/`）と考察（`design/`）を分けている
- 変化が速いので、2〜3 か月たったら公式の情報を見直す

## まとめ

- **考える量は、段階で選ぶ**（事実）: `think hard` のような言葉ではなく、effort で決める。
  Claude Code の既定は、5.5 世代以降の Opus と Sonnet で medium。
  日常の開発には、それで足りる
- **確かめる手段を渡す**（事実）: テストやビルドを渡すと、やり直しが減る。
  どちらの公式の文書も、無駄なトークンを減らす方法に挙げている。
- **会話は作業ごとに分ける**（事実）: 1 回の依頼ごとに、それまでの会話が全部送られる
- **途中でモデルを変えない**（事実）: キャッシュが切れ、会話の全部を読み直す。
  Copilot では、道具や推論の量を変えても切れる（推論の量は、CLI の新しい GPT なら残る）
- **サブエージェントは、目的で使う**（事実）: 並列・長い出力の隔離・第三者のレビューに向く。
  自分の分のトークンも使うので、簡単な役は安いモデルにする
- **計画は、難しい作業だけ**（事実）: 1 ファイルの直しに計画はいらない

## 2 つのツールで助言が違う点

推測と書いたもの以外は、公式の助言（2026-12-24 に確かめ直した）。

| 観点 | Claude Code | Copilot |
|---|---|---|
| モデル | 強いモデル 1 つと effort | Copilot Fusion を既定にする |
| 計画と実装 | 同じモデルで続ける（推測） | 計画は強いモデル、実装は安いモデル |
| 構成の説明 | CLAUDE.md に書かない | 指示のファイルに概要を書く |
| 見直し | 新しい目のサブエージェント | 別の系統のモデル |

出典: [Claude Code のベストプラクティス](https://code.claude.com/docs/en/best-practices)・[advisor の文書](https://code.claude.com/docs/en/advisor)・[Copilot の使い方の最適化](https://docs.github.com/en/copilot/tutorials/optimize-ai-usage)・[Copilot CLI のベストプラクティス](https://docs.github.com/en/copilot/how-tos/copilot-cli/cli-best-practices)

「同じモデルで続ける」は、advisor の文書が強いモデル 1 つを勧めていることからの推測。
計画と実装でモデルを分ける `opusplan` も、今も使える。

違う理由は、扱うモデルの範囲にあると見ている（推測）。
Copilot は多くの会社のモデルを選べるので、組み合わせる利点が大きい。

## 読む順番

1. 今のおすすめを知る
   - [Claude Code の今のおすすめ](design/best-practices-claude-code.md)
   - [Copilot の今のおすすめ](design/best-practices-copilot.md)
2. 変わり方を見る
   - [月ごとの早見表](facts/timeline-overview.md)
   - [Claude Code の月ごとの年表](facts/timeline-claude-code.md)
   - [GitHub Copilot の月ごとの年表](facts/timeline-copilot.md)
3. 出典: [参考文献](references.md)

関連: [Copilot のモデル一覧](../coding-ai/models-overview.md)・[Claude のモデル](../coding-ai/models-anthropic-claude.md)・[エージェントへの指示とガードレール](../testing/design/agent-instructions.md)

## まだ確かめていないこと

- 使い方を変えたときの、トークンと精度の実測。
  効果の数字は、どれも提供元の発表
- Copilot Fusion と、モデルを固定したときの差
- 年表で「未確認」と付けた点。
  一覧は [参考文献](references.md#確かめられなかったもの) にある
