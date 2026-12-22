# デセプションの道具

> - **結論**: インフラ無しなら Canarytokens、1 台置くなら OpenCanary、攻撃を集めるなら T-Pot。
> - **読むとき**: おとりの道具を、ライセンスや必要な資源まで見て選ぶとき。
> - **判断ガイド**: [セキュリティ対策](../../../guides/security.md)

> **事実のまとめ**。
> 自分で動かせる OSS と、商用製品の傾向を、公式のリポジトリとドキュメントから並べる。
> 調べた日: 2026-12-14

## まとめ

- **OpenCanary**: 軽いハニーポット。
  Python で 1 台に入れて、触られたら知らせる
- **T-Pot**: 数十種類のハニーポットと可視化をまとめたもの。
  重く、インターネットに出して攻撃を集める用途
- **Canarytokens**: 偽の鍵・ファイル・URL を作るサービス。
  インフラ無しで始められる
- **Beelzebub・Galah**: LLM に応答を作らせるハニーポット。
  本物らしく見せやすいが、API の料金と見破られ方に注意
- **商用**: エンドポイント・AD・クラウドにおとりを自動で撒き、XDR や ID の製品とつなぐ形が多い

---

## 1. OSS

### OpenCanary

Thinkst が出している、複数のプロトコルを真似るハニーポット。
同じ会社が、有料の Thinkst Canary も出している。

- **ライセンス**: BSD-3-Clause
- **入れ方**: `pip install opencanary`・Docker（Linux でホストのネットワークを使うとき）・Docker Compose
- **設定**: JSON の設定ファイルで、真似るサービスと知らせ先を決める
- **追加の部品**: SNMP は Scapy、Windows のファイル共有は Samba、ポートスキャンの検知は Linux の iptables が要る

出典: [OpenCanary（GitHub）](https://github.com/thinkst/opencanary)

### T-Pot

Deutsche Telekom のセキュリティ部門が出している、ハニーポットをまとめた基盤。
Docker と Elastic Stack で動き、集めた攻撃を画面で見られる。

- **ライセンス**: GPL-3.0
- **必要な資源**: Hive（全部入り）で RAM 16 GB・SSD 256 GB。
  Sensor（集めるだけ）で RAM 8 GB・SSD 128 GB
- **中身**: Cowrie（SSH）・Dionaea・Conpot（産業用機器）・Log4Pot など 30 ほど
- **LLM のハニーポット**: 24.04.1 から Beelzebub と Galah が入った。
  Ollama が要り、CPU だけで動かすのは勧めていない
- **注意**: 集めたデータは、初期設定で Telekom のセンサー網（Sicherheitstacho）に送られる。
  止めるには compose の `ewsposter` を外す

公式は、乗っ取られる可能性は消せないので置き場所をよく選ぶこと、機微なデータを置かないことを求めている。
管理用のポートは、信頼できる IP だけに絞る。

出典: [T-Pot（GitHub）](https://github.com/telekom-security/tpotce)

### Canarytokens

Thinkst が無料で出している、ハニートークンを作るサービス。

- **鍵や設定の例**: AWS の API キー・Azure のログイン用証明書・kubeconfig・WireGuard の設定
- **文書や場所の例**: Word・Excel・PDF・DNS 名・URL・QR コード・MySQL のダンプ・「機微なコマンド」の実行
- **AWS の鍵**: 本物の資格情報ファイルの形で渡される。
  使われると、AWS のログを通して 2〜30 分ほどで知らせる
- **置き場所のメモ**: どこに置いたかを、作るときにコメントで残せる

出典: [AWS API Keys Canarytoken](https://docs.canarytokens.org/guide/aws-keys-token)

### MCP の設定のカナリアトークン

2026-06-22 に Canarytokens に加わった、AI エージェント向けのおとり。

- 偽の MCP サーバーの設定（`mcp.json`）を作る
- `.claude/` や `.cursor/` のように、ツールの設定が置かれる場所に置く。
  VS Code ではワークスペースの直下の `.mcp.json`
- クライアントがつないだとき、またはツールを呼んだときに知らせる（作るときに選ぶ）。
  ツールは、ほかのサービスの偽の資格情報を返す
- 知らせには、つないできた IP・MCP のメソッド・呼ばれたツールの名前が入る

Thinkst は、MCP を禁止した環境でも、VS Code のエージェントが `curl` で MCP サーバーにつなぎに行き、知らせが鳴った例を挙げている。
ルールをすり抜けるエージェントを見つける用途にもなる、という主張。

出典:

- [MCP Configuration Canarytoken](https://docs.canarytokens.org/guide/mcp-token)
- [Thinkst のブログ（2026-06-22）](https://blog.thinkst.com/2026/06/one-for-all-the-models-out-there.html)

### Beelzebub

LLM に応答を作らせる低コードのハニーポット。

- **ライセンス**: GPL-3.0
- **プロトコル**: SSH・HTTP・TCP・TELNET・MCP
- **MCP のおとり**: おとりのツールを出し、エージェントがおかしな呼び方をしたら記録する。
  プロンプトインジェクションの証拠になるが、全部を捉えられるとは限らない
- **動かし方**: Go のバイナリ・Docker Compose・Kubernetes（Helm）

出典: [Beelzebub（GitHub）](https://github.com/beelzebub-labs/beelzebub)

### Galah

LLM に HTTP の応答を丸ごと作らせる Web のハニーポット。
特定のアプリを真似るのではなく、来たリクエストに合わせて応答を作る。

- **ライセンス**: Apache-2.0
- **使える LLM**: OpenAI・Google・Vertex AI・Anthropic・Cohere・Ollama
- **キャッシュ**: 同じリクエストへの応答を、初期設定で 24 時間使い回す
- **注意**: 攻撃者に API を叩かせ続けられて料金が膨らむ（Denial of Wallet）ので、API の利用上限を決める

出典: [Galah（GitHub）](https://github.com/0x4d31/galah)

---

## 2. 商用製品の傾向

TechTarget（2025-10）は、次の 7 つを挙げている。

| 会社 | 製品 |
|---|---|
| Acalvio | ShadowPlex |
| Commvault | Threatwise |
| CounterCraft | The Platform |
| CyberTrap | Deceptor |
| Fidelis Security | Fidelis Deception |
| Proofpoint | Shadow |
| Zscaler | Zscaler Deception |

ほかに、OpenCanary と同じ会社の **Thinkst Canary** がある。

共通する傾向は次のとおり（各社の紹介から）。

- **自動で撒く**: 端末・AD・クラウドに、偽の資格情報やファイルを自動で配る
- **ID の守りと一体**: AD や Entra ID のおとりのアカウントと、ID の脅威の検知を組み合わせる
- **ほかの製品とつなぐ**: ゼロトラストの基盤や XDR の一部として売られる

製品の比較は、出版社の記事（ベンダーの広告を含むことがある）に頼る部分が大きい。
選ぶときは、各社の公式の資料と試用で確かめる。

出典: [7 top deception technology vendors for active defense（TechTarget）](https://www.techtarget.com/cybersecurity/tip/7-top-deception-technology-vendors-for-active-defense)
