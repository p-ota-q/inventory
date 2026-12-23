# 開発環境

チームの全員が同じ環境で作業するための道具を、PC の性能・OS・ネットワークの条件から選ぶための判断ガイドです。

## まとめ

- **第一候補**: 言語とツールは mise、DB だけコンテナ
- **ライブラリまでそろえる**: devbox（Windows は WSL2 の中）
- **先に試すこと**: 今の Dev Container の設定の見直しと、イメージの事前ビルド
- **情報は 2026-12 の時点**: 版・料金・対応 OS は変わるので、決める前に確かめる

## 状況から選ぶ

| 状況・条件 | 案 | 文書 |
|---|---|---|
| Dev Container が重い | mise ＋ DB だけコンテナ | [おすすめの構成](../notes/dev-environments/design/recommended-setup.md) |
| 今の形のまま軽くしたい | 設定の見直しと事前ビルド | [移行案の段階 0](../notes/dev-environments/design/recommended-setup.md#段階-0-今の環境を軽くする) |
| OS のライブラリもそろえる | devbox | [コンテナを使わない道具](../notes/dev-environments/facts/local-tools.md) |
| Docker Desktop の費用を避けたい | Rancher Desktop・Podman | [コンテナの実行環境](../notes/dev-environments/facts/container-runtimes.md) |
| PC の性能が足りない | Codespaces か Coder | [クラウド型と DevPod](../notes/dev-environments/facts/cloud-and-devpod.md) |
| DevPod を使ってよいか | 新しくは選ばない | [DevPod の現状](../notes/dev-environments/facts/cloud-and-devpod.md#4-devpod-の現状) |
| 社内の確認の材料が要る | 権限・通信・テレメトリの表 | [セキュリティとネットワーク](../notes/dev-environments/facts/security-and-network.md) |
| AI をコンテナの中で動かす | 通信先を絞ったプロキシを置く | [コンテナと通信の制限](../notes/ai-agent-permissions/design/recommended-setup.md#5-コンテナと通信の制限) |
| 候補を並べて比べたい | 5 つの表で見る | [観点ごとの比較](../notes/dev-environments/design/comparison.md) |

## 詳細ページ

この分野の文書の一覧です。
どんなときに読むかは、各文書の冒頭にあります。

### dev-environments

- [チームでそろえる開発環境](../notes/dev-environments/README.md)
- [観点ごとの比較](../notes/dev-environments/design/comparison.md)
- [おすすめの構成と移行案](../notes/dev-environments/design/recommended-setup.md)
- [クラウド型と DevPod](../notes/dev-environments/facts/cloud-and-devpod.md)
- [コンテナの実行環境](../notes/dev-environments/facts/container-runtimes.md)
- [コンテナを使わない道具](../notes/dev-environments/facts/local-tools.md)
- [セキュリティとネットワーク](../notes/dev-environments/facts/security-and-network.md)
- [参考文献](../notes/dev-environments/references.md)
