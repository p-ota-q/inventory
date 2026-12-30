# Copilot の今のおすすめ

> - **結論**: Copilot Fusion を既定にし、調査・計画・実装で会話を分け、テストとリンターで確かめる。
> - **読むとき**: Copilot の設定や頼み方を、AI Credits の従量課金に合わせるとき。
> - **判断ガイド**: [AI ツール](../../../guides/ai.md)

GitHub Copilot（VS Code と CLI）で、トークンを抑えながら精度を保つやり方をまとめた。

> **考察（推測を含む）**。
> 中身は公式の文書がもとで、順番と優先度はこちらで付けた。
> こちらの推測には（推測）と書いた。
> 書いた日: 2026-12-23。
> 出典は、2026-12-24 にすべて確かめ直した

## まとめ

- **まず入れる 3 つ**: Copilot Fusion を選ぶ・作業ごとに新しい会話・テストとリンターのコマンドを指示のファイルに書く
- **費用はトークンの量で決まる**: 2026-06-01 から、長い会話はそのまま高くなる
- **途中で設定を変えない**: モデル・推論の量・道具は、始める前に決める
- **計画は強いモデル、実装は安いモデル**: 段階ごとに、新しい会話にする

## モデルを選ぶ

### 迷ったら Copilot Fusion

| 段階 | 向く作業 | 動き |
|---|---|---|
| Standard | 日常の作業 | いつもモデル 1 つ |
| High | 難しいバグや、複数のファイルの変更 | 必要なら別のモデルが見直す |
| Max | いちばん深く考えたい作業 | モデルを足すことが最も多く、費用も最も増えうる |

- High と Max は、Pro+・Max・Business・Enterprise のプランで使える
- High と Max でも、別のモデルを足すのは、作業に見合うと判断したときだけ
- Opus 5.6 が使われるのは、Business と Enterprise だけ
- 使ったモデルの分だけ、それぞれ課金される
- 会話は、できるだけ同じモデルで続くので、キャッシュが残りやすい
- 有料プランの 30% 引きは、2026-12-31 まで

公式の文書は、Copilot の自動のモデル選択を既定に勧めている。
Copilot Fusion はその後継として 2026-10-28 に出たので、ここでは Fusion を既定にした。

割り引きが終わる 1 月に、費用を見直すとよい（推測）。

出典: [About GitHub Copilot Fusion](https://docs.github.com/en/copilot/concepts/models/copilot-fusion)・[対応モデル](https://docs.github.com/en/copilot/reference/ai-models/supported-models)・[VS Code 1.144](https://code.visualstudio.com/updates/v1_144)

### 自分で選ぶとき

| 作業 | モデル | 推論の量 |
|---|---|---|
| 設計・難しい調査 | 推論に強いモデル | 必要なら上げる |
| 計画が決まった実装 | 中くらいのモデル | 既定のまま |
| 整形・文書の更新 | 軽いモデル | 既定のまま |
| サブエージェント | 安いモデル | 既定のまま |

実装だけの作業に推論の強いモデルを使うと、考えすぎて質が落ちることもある。
モデルの単価は、[Copilot のモデル一覧](../../coding-ai/models-overview.md)にある。

出典: [Optimizing your AI usage](https://docs.github.com/en/copilot/tutorials/optimize-ai-usage)

## 精度を上げる

### 調査・計画・実装を分ける

1. 調査: 関係するファイルと依存を調べさせる
2. 計画: 強いモデルで計画を作る。
   CLI は `/plan`、VS Code は Plan のエージェント
3. 実装: 新しい会話に計画だけを渡し、安いモデルで進める
4. 見直し: テストを通し、`/review` か Rubber Duck に見せる

- 計画だけモデルを変えたいなら、CLI の `/model plan` を使う
- 簡単な直しや、1 ファイルの変更に計画はいらない

出典: [Optimizing your AI usage](https://docs.github.com/en/copilot/tutorials/optimize-ai-usage)・[Copilot CLI のベストプラクティス](https://docs.github.com/en/copilot/how-tos/copilot-cli/cli-best-practices)・[CLI の changelog](https://github.com/github/copilot-cli/blob/main/changelog.md)

### 合否が分かる検査を置く

- 単体テスト・リンター・セキュリティの検査を、エージェントが自分で動かせるようにする
- 誤りが早く見つかり、間違った変更が積み重ならない
- 公式も、検査を増やすとトークンの合計が減ることが多い、と書いている

出典: [Optimizing your AI usage](https://docs.github.com/en/copilot/tutorials/optimize-ai-usage)

### 別の系統のモデルに見せる

- 別の系統のモデルは、同じ見落としをしにくい。
  Rubber Duck は、初めからセッションと違うモデルを選ぶ
- 効くのは、計画を立てた後と、複雑な変更の途中。
  小さな直しには要らない
- CLI では Rubber Duck に頼む。
  2026-09-21 から、どの系統のモデルで作業していても使える
- Copilot Fusion の High と Max は、必要と判断したターンで見直しを足す。
  重ねて頼むと、費用が増えることがある（推測）

出典: [Rubber duck](https://docs.github.com/en/copilot/concepts/agent-capabilities/choosing-and-delegating-agent-work/getting-a-second-opinion)・[About GitHub Copilot Fusion](https://docs.github.com/en/copilot/concepts/models/copilot-fusion)・[CLI の changelog](https://github.com/github/copilot-cli/blob/main/changelog.md)

## トークンを減らす

### 頼み方を具体的にする

- 何を直すか、どこで起きるか、どうなれば正しいかを書く
- 分かっているファイル・ログ・エラーは、初めに渡す
- 終わりの条件を書く。
  ないと、頼んでいない変更まで進むことがある

出典: [Optimizing your AI usage](https://docs.github.com/en/copilot/tutorials/optimize-ai-usage)

### 会話と文脈を軽くする

- 別の作業に移るときは、`/new` か新しいチャットにする
- 続けるなら、`/compact focus on …` で残すことを指定する
- `/context` で、文脈の内訳を見る
- MCP は、使う道具だけを有効にする
- 指示のファイルは短く保つ。
  使うフレームワーク・ビルドとテストとリンターのコマンド・繰り返しやすい失敗を書く

CLI は、文脈の約 80% で圧縮を始める。

出典: [Optimizing your AI usage](https://docs.github.com/en/copilot/tutorials/optimize-ai-usage)・[Managing context](https://docs.github.com/en/copilot/concepts/prompting-and-context/context-management)

### キャッシュを切らない

キャッシュから読む分は、普通の入力の約 10% の単価になる。
次の操作をすると、会話の全部を読み直す。

- 途中でモデルを変える
- 推論の量・文脈の大きさ・有効な道具を変える
- しばらく放っておく（OpenAI のモデルは 24 時間、ほかの多くは 1 時間）

CLI のベストプラクティスには「作業の難しさに合わせて、途中でモデルを変えられる」ともある。
費用を見るなら、段階が変わるときに新しい会話にして、そこで変える（推測）。

CLI では 2026-12-15 から、対応する新しい GPT なら、推論の量を変えてもキャッシュが残る。

出典: [Optimizing your AI usage](https://docs.github.com/en/copilot/tutorials/optimize-ai-usage)・[Copilot CLI のベストプラクティス](https://docs.github.com/en/copilot/how-tos/copilot-cli/cli-best-practices)・[CLI の changelog](https://github.com/github/copilot-cli/blob/main/changelog.md)

### 上限を決めて、振り返る

- CLI のセッションに、AI Credits の上限を付ける。
  止まったら、続けるかを自分で決める
- `/chronicle cost-tips` で、費用のかかった使い方を調べる
- 繰り返す失敗は、`copilot-instructions.md` に 1 行で書く

出典: [Optimizing your AI usage](https://docs.github.com/en/copilot/tutorials/optimize-ai-usage)

## もう使わなくてよい助言

| 前の助言 | 今 |
|---|---|
| 1 回の依頼に全部詰める | トークンの量で課金。段階ごとに分ける |
| 倍率の低いモデルを選ぶ | 単価とトークンの量で見る |
| モデルを毎回手で選ぶ | Copilot Fusion に任せる |
| prompt files を増やす | Skills に移す |
| Local ハーネスに合わせる | Copilot ハーネスに移る（2027-02 に削除） |

初めの 2 つは、依頼の回数で課金されていたころの工夫で、課金の形が変わったことからの推測。
年払いの古い契約の一部では、今も回数で数える。

出典: [What changed with Copilot billing](https://docs.github.com/en/copilot/reference/copilot-billing/request-based-billing-legacy/what-changed-with-billing)・[VS Code 1.129](https://code.visualstudio.com/updates/v1_129)・[VS Code 1.146](https://code.visualstudio.com/updates/v1_146)

## 始め方

1. モデルの欄で Copilot Fusion の Standard を選ぶ
2. 指示のファイルに、ビルド・テスト・リンターのコマンドを書く
3. CLI なら、セッションの上限を付ける
4. 1〜2 週間使い、`/chronicle cost-tips` と利用量のページを見る
5. 難しい作業だけ、High に上げて比べる
