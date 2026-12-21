// BFF のあちこちで使う型と、小さな道具。
import type { RequestIdVariables } from 'hono/request-id';
import type { OidcClient } from './auth/oidc.ts';
import type { SessionData, SessionManager } from './auth/session.ts';
import type { Backend, FetchLike } from './backend/client.ts';
import type { Config } from './config.ts';

export type Logger = {
  info(msg: string, attrs?: Record<string, unknown>): void;
  error(msg: string, attrs?: Record<string, unknown>): void;
};

/** 1 行 1 件の JSON でログを出す。トークンやクッキーは渡さないこと */
export const jsonLogger: Logger = {
  info: (msg, attrs) =>
    console.log(JSON.stringify({ time: new Date().toISOString(), level: 'info', msg, ...attrs })),
  error: (msg, attrs) =>
    console.error(
      JSON.stringify({ time: new Date().toISOString(), level: 'error', msg, ...attrs }),
    ),
};

export type Deps = {
  config: Pick<Config, 'PUBLIC_ORIGIN' | 'BACKEND_URL' | 'COOKIE_SECURE'> & { ADMIN_ROLE?: string };
  sessions: SessionManager;
  oidc: OidcClient;
  log: Logger;
  /** テストでバックエンドの代わりを差し込む */
  fetchBackend?: FetchLike;
};

export type Env = {
  Variables: RequestIdVariables & {
    sessionId: string;
    session: SessionData;
    backend: Backend;
  };
};

export function cookieNames(secure: boolean) {
  // __Host- を付けると、Secure・Path=/・Domain 無しが強制され、サブドメインから上書きされない。
  // __Host-Http- は、さらに HttpOnly（JavaScript から作れない）も強制する（RFC 10017 の 6.1.3.2）。
  // 知らないブラウザでも __Host- の決まりは効く
  return secure
    ? { session: '__Host-Http-tb_session', login: '__Host-Http-tb_login' }
    : { session: 'tb_session', login: 'tb_login' };
}

/** 画面に返すエラーの形 */
export type ApiError = {
  error: { code: string; message: string; fields?: Record<string, string> };
};

export function apiError(code: string, message: string, fields?: Record<string, string>): ApiError {
  return { error: fields ? { code, message, fields } : { code, message } };
}
