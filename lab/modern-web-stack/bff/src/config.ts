// BFF の設定。すべて環境変数から読み、起動時に形を確かめる（間違っていたら起動しない）。
import { z } from 'zod';

const schema = z.object({
  PORT: z.coerce.number().int().default(3000),
  /** ブラウザから見えるこのアプリの URL（例: https://app.example.com）。リダイレクト先と Origin の確認に使う */
  PUBLIC_ORIGIN: z.url(),
  /** バックエンド（Go）の URL。外には出さない */
  BACKEND_URL: z.url(),
  /** セッションを置く Valkey（Redis 互換） */
  VALKEY_URL: z.string().default('redis://localhost:6379'),

  /** IdP の発行者（iss）。トークンの iss と同じ値 */
  OIDC_ISSUER: z.url(),
  /** discovery の取り先。コンテナの中から IdP を見る URL が iss と違うときに指定する */
  OIDC_DISCOVERY_URL: z.url().optional(),
  OIDC_CLIENT_ID: z.string().min(1),
  OIDC_CLIENT_SECRET: z.string().min(1),
  OIDC_SCOPES: z.string().default('openid profile email'),
  /** http の IdP を許す（手元の Keycloak だけ。本番では false） */
  OIDC_ALLOW_HTTP: z.stringbool().default(false),

  /** セッションの中身を暗号化する鍵の元。本番は Secrets Manager / Key Vault から渡す */
  SESSION_SECRET: z.string().min(16),
  /** 操作が無いまま、この分数たつとセッションを消す */
  SESSION_IDLE_MINUTES: z.coerce.number().int().positive().default(30),
  /** 操作があっても、この時間たつとログインし直してもらう */
  SESSION_ABSOLUTE_HOURS: z.coerce.number().int().positive().default(8),
  /** Secure 属性と __Host- 接頭辞を付ける（http://localhost でもブラウザは受け付ける） */
  COOKIE_SECURE: z.stringbool().default(true),
});

export type Config = z.infer<typeof schema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const r = schema.safeParse(env);
  if (!r.success) {
    const lines = r.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
    throw new Error(`設定が正しくありません:\n${lines.join('\n')}`);
  }
  return r.data;
}
