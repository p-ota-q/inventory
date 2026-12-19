// セッションを読み、アクセストークンが切れかけていれば更新し、バックエンドのクライアントを用意する。
import type { Context } from 'hono';
import { deleteCookie, getCookie } from 'hono/cookie';
import { createMiddleware } from 'hono/factory';
import { createBackend } from '../backend/client.ts';
import { apiError, cookieNames, type Deps, type Env } from '../context.ts';
import type { SessionData } from './session.ts';

/** 期限の 60 秒前になったら更新する（バックエンドに届く前に切れないように） */
const REFRESH_MARGIN_MS = 60_000;

export function sessionMiddleware(deps: Deps) {
  const names = cookieNames(deps.config.COOKIE_SECURE);
  // 同じセッションの更新が同時に走らないようにする（SPA は並べてリクエストを出すため）
  const inflight = new Map<string, Promise<SessionData | null>>();

  async function refresh(id: string, data: SessionData): Promise<SessionData | null> {
    const refreshToken = data.refreshToken;
    if (!refreshToken) return null;
    try {
      const tokens = await deps.oidc.refresh(refreshToken);
      const next: SessionData = { ...data, ...tokens };
      await deps.sessions.save(id, next);
      return next;
    } catch (err) {
      // 別のインスタンスが先に更新していれば（ローテーションで古いトークンが使えない）、そちらを使う
      const latest = await deps.sessions.load(id);
      if (latest && latest.accessTokenExpiresAt - Date.now() > REFRESH_MARGIN_MS) return latest;
      deps.log.info('refresh failed', { error: String(err) });
      await deps.sessions.destroy(id);
      return null;
    }
  }

  async function fresh(id: string, data: SessionData): Promise<SessionData | null> {
    if (data.accessTokenExpiresAt - Date.now() > REFRESH_MARGIN_MS) return data;
    let p = inflight.get(id);
    if (!p) {
      p = refresh(id, data).finally(() => inflight.delete(id));
      inflight.set(id, p);
    }
    return p;
  }

  /** ログインしていればセッションを返す。していなければ null（クッキーも消す） */
  async function current(c: Context<Env>): Promise<{ id: string; data: SessionData } | null> {
    const id = getCookie(c, names.session);
    if (!id) return null;
    const loaded = await deps.sessions.load(id);
    const data = loaded && (await fresh(id, loaded));
    if (!data) {
      deleteCookie(c, names.session, { path: '/', secure: deps.config.COOKIE_SECURE });
      return null;
    }
    return { id, data };
  }

  const require = createMiddleware<Env>(async (c, next) => {
    const s = await current(c);
    if (!s) return c.json(apiError('unauthenticated', 'ログインしてください'), 401);
    c.set('sessionId', s.id);
    c.set('session', s.data);
    c.set(
      'backend',
      createBackend(
        deps.config.BACKEND_URL,
        s.data.accessToken,
        c.var.requestId,
        deps.fetchBackend,
      ),
    );
    await next();
  });

  return { current, require };
}
