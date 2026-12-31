# lab

技術検証・実験用のコードを管理するディレクトリです。  
TypeScript、Python、Goなど言語ごとにサブディレクトリを分けて検証コードを配置します。  
複数の言語にまたがる検証は、`lab/` の直下に置きます（例: `g2-watch-remote/` — Pixel Watch から G2 の自作アプリを操作する）。
`modern-web-stack/` は、React・Hono の BFF・Go の API で作った試しのアプリで、`docker compose up` で動きます。
認証・ネットワーク・AWS と Azure への移行と月額・CI/CD の設計の文書も入っています。
`pentest-lab/` は、手元だけで動かすペネトレーションテストの練習用ラボです。
`typescript/gherkin-e2e/` は、日本語の Gherkin で書いた E2E のシナリオを playwright-bdd で動かす見本です。
