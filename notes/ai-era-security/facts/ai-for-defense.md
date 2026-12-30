# AI の時代の守り方

> - **結論**: 通報メールの仕分け・穴探し・AI 向けのおとり・モデルの署名などで、AI の時代の守り方の実例が出ている。
> - **読むとき**: AI を守りに使う例や、モデルの出どころの確かめ方を調べるとき。
> - **判断ガイド**: [セキュリティ対策](../../../guides/security.md)

> **事実のまとめ**。
> AI を守りに使う例と、AI の時代に新しく出てきた守り方（AI 向けのおとり・モデルのサプライチェーン・出どころの証明）を並べる。
> 調べた日: 2026-12-14

## まとめ

- **AI の SOC**: 通報されたメールの仕分けのような、量の多い作業を AI エージェントに任せる製品が出ている
- **AI で穴を探す**: DARPA の AIxCC で、AI が人工の穴の 86% を見つけ、本物の穴も 18 個見つけた
- **AI 向けのおとり**: 偽の MCP の設定・MCP のハニーポット・クローラー向けの迷路など
- **モデルのサプライチェーン**: モデルに署名する（OpenSSF の model-signing）、部品表を作る（CycloneDX の ML-BOM）
- **出どころの証明**: 画像や動画に、誰がどう作ったかを署名付きで残す（C2PA）

---

## 1. AI の SOC

### Phishing Triage Agent

Microsoft Defender の、Security Copilot のエージェント。
利用者が怪しいメールを通報すると、自動で調べて仕分ける。

- **調べ方**: 本文の分析・ファイルと URL の試し実行（デトネーション）・画面の分析・脅威の情報
- **判断**: フィッシングなら分析者に残し、無害なら自分で閉じる
- **説明**: 判断の理由を文章と図で示す
- **人の関わり**: 分析者は判断を変えられ、言葉で指摘して教えられる
- **前提**: Security Copilot と、Defender for Office 365 Plan 2
- **広がり**: ID とクラウドの知らせも仕分ける「Security Alert Triage Agent」に広がった。
  広がった分はプレビュー（2026-12-23 に確認）

出典: [Phishing Triage Agent（Microsoft Learn）](https://learn.microsoft.com/en-us/defender-xdr/phishing-triage-agent)

---

## 2. AI で穴を探して直す

### DARPA AIxCC（2025-08）

米 DARPA の AI Cyber Challenge は、OSS の穴を AI で見つけて直す大会。
決勝の結果は 2025-08-08 に出た。

- **優勝**: Team Atlanta（Georgia Tech・Samsung Research・KAIST・POSTECH）
- **人工の穴**: 63 個のうち 54 個（86%）を見つけ、43 個（約 68%）を直した
- **本物の穴**: 人工でない穴を 18 個見つけ、OSS の作者に届けた
- **公開**: 決勝の 7 チームのシステムを OSS として公開する

出典: [AIxCC Results（DARPA）](https://darpa.mil/news/2025/aixcc-results)

### Google の Big Sleep

Google DeepMind と Project Zero の AI エージェント。
SQLite の重大な穴（CVE-2025-6965）を見つけた。

Google は、脅威の情報からこの穴が攻撃に使われそうだと予測し、先に止めたとしている。
AI エージェントが野外の攻撃を直接防いだ初めての例、というのが Google の主張。

出典: [A summer of security（Google、2025-07-15）](https://blog.google/innovation-and-ai/technology/safety-security/cybersecurity-updates-summer-2025/)

---

## 3. AI 向けのおとり

AI エージェントや AI のクローラーは、見つけた物を疑わずに試すことが多い。
そこを使うおとりが出てきた。

- **MCP の設定のカナリアトークン**（Thinkst、2026-06）: 偽の `mcp.json` に AI エージェントがつなぐと知らせる。
  MCP を禁止した環境で、ルールをすり抜けるエージェントを見つける用途にもなる
- **Beelzebub の MCP のおとり**: おとりのツールを出し、エージェントのおかしな呼び方を記録する
- **LLM Agent Honeypot**: プロンプトインジェクションへの反応と応答の速さで、AI の攻撃者を見分ける
- **AI Labyrinth**（Cloudflare、2025-03）: ルールを守らない AI のクローラーを、AI で作った偽のページに誘い込む。
  人には見えないリンクで、検索エンジンには載らないようにしている。
  無料のプランを含む全員が、自分で有効にして使える

詳しくは [サイバーデセプション](../../cyber-deception/README.md)。

出典:

- [MCP Configuration Canarytoken](https://docs.canarytokens.org/guide/mcp-token)
- [Beelzebub（GitHub）](https://github.com/beelzebub-labs/beelzebub)
- [LLM Agent Honeypot（arXiv:2410.13919）](https://arxiv.org/abs/2410.13919)
- [Trapping misbehaving bots in an AI Labyrinth（Cloudflare）](https://blog.cloudflare.com/ai-labyrinth/)

---

## 4. モデルのサプライチェーン

ソフトウェアの依存と同じように、モデルやデータにも「どこから来たか」「書き換えられていないか」の問題がある。

### モデルの署名

OpenSSF の model-signing は、2025-04 に 1.0 になった。
Google・NVIDIA・HiddenLayer と作った。

- `model_signing sign` と `model_signing verify` で、モデルに署名し、確かめる
- 既定は Sigstore で、作った人や CI の ID に結び付いた短い期間の証明書で署名する
- 署名は透明性ログに残るので、証明書の期限が過ぎても確かめられる
- Hugging Face や Kaggle のようなモデルの置き場に組み込める

出典: [Taming the Wild West of ML（Sigstore）](https://blog.sigstore.dev/model-transparency-v1.0)

### AI の部品表（ML-BOM）

SBOM の形式の CycloneDX は、1.5 から機械学習の部品表（ML-BOM）を書ける。

- **モデル**: 名前・版・ライセンス・作った人
- **データセット**: 出どころ・選び方・前処理
- **モデルカード**: 使い道・限界・偏りなどの考慮
- **ほか**: トークナイザー・プロンプトのテンプレート・学習の環境・元にしたモデル

出典: [CycloneDX の AI/ML-BOM の手引き（OWASP）](https://cyclonedx.org/guides/OWASP_CycloneDX-Authoritative-Guide-to-AI-ML-BOM-en.pdf)

---

## 5. 出どころの証明（C2PA）

C2PA（Content Credentials）は、画像・動画・音声に「誰が・何で作り・どう編集したか」を、改ざんが分かる形で残す仕様。

- 作成や編集の記録（アサーション）をまとめ、X.509 の証明書で署名する
- 時刻の証明を付けて、後からも確かめられるようにする
- 今の版は 2.5（2026-10）。
  2.3（2025-12）でライブの動画、2.5 で量子計算機に耐える署名（ML-DSA）に対応した（2026-12-23 に検索の抜粋で確認）
- ディープフェイクを見破る道具ではなく、本物の側が「本物だ」と示すための仕組み

出典: [C2PA の仕様 2.5](https://spec.c2pa.org/specifications/specifications/2.5/specs/C2PA_Specification.html)
