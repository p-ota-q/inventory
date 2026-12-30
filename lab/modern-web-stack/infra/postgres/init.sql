-- データベースと、権限を分けた 2 つのユーザーを作る（手元の PostgreSQL の初回だけ動く）。
--   taskboard_migrator: テーブルを作り変えられる。マイグレーションだけが使う
--   taskboard_app:      行の読み書きだけ。アプリ（api）が使う。テーブルを消したり変えたりできない
-- パスワードは手元用。クラウドでは Secrets Manager / Key Vault に置くか、IAM / Entra ID の認証にする。
CREATE ROLE taskboard_migrator LOGIN PASSWORD 'migrator-local';
CREATE ROLE taskboard_app LOGIN PASSWORD 'app-local';
CREATE DATABASE taskboard OWNER taskboard_migrator;
REVOKE ALL ON DATABASE taskboard FROM PUBLIC;
GRANT CONNECT ON DATABASE taskboard TO taskboard_app;

\connect taskboard
GRANT USAGE ON SCHEMA public TO taskboard_app;
-- これから migrator が作るテーブルに、app が読み書きだけできるようにする
ALTER DEFAULT PRIVILEGES FOR ROLE taskboard_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO taskboard_app;
ALTER DEFAULT PRIVILEGES FOR ROLE taskboard_migrator IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO taskboard_app;
