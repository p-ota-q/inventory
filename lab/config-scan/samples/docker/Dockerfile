# わざと危なく書いた見本。ビルドして使わないこと。
# 検査の道具が何を見つけるかを確かめるためだけに置いている。

# 版を決めていない（latest）
FROM ubuntu:latest

# URL から ADD している（中身を確かめずに取り込む）
ADD https://example.com/app.tar.gz /opt/app/

# apt のキャッシュを消していない・版を決めていない
RUN apt-get update && apt-get install -y curl

# 22 番（SSH）を開けている
EXPOSE 22

# USER を書いていないので root で動く。HEALTHCHECK も無い
CMD ["/opt/app/start.sh"]
