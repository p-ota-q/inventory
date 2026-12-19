// BFF の組み立て。ここで、どの道にどの守りを付けるかを決める。
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { createMiddleware } from 'hono/factory';
import { HTTPException } from 'hono/http-exception';
import { requestId } from 'hono/request-id';
import { BackendError } from './backend/client.ts';
import { apiError, type Deps, type Env } from './context.ts';
import { apiRoutes } from './routes/api.ts';
import { authRoutes } from './routes/auth.ts';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** SPA が毎回付ける固定のヘッダー。値はクライアント（web/src/api.ts）と同じにする */
export const CSRF_HEADER = 'x-taskboard-csrf';

/**
 * CSRF の対策（RFC 10017 の 6.1.3.3）。3 つを重ねる。
 * 1. クッキーの SameSite=Strict（別のサイトからのリクエストにクッキーが付かない）
 * 2. 独自のヘッダー。別のオリジンから付けるとプリフライトになり、BFF は CORS を許さないので止まる
 * 3. 書き換えのリクエストは、ブラウザが付ける Origin と Sec-Fetch-Site がこのアプリのものか確かめる
 *
 * `everyRequest` が true なら GET にもヘッダーを求める（/api）。
 * /auth の login と callback は画面の移動で来るので、ヘッダーを求めるのは書き換え（logout）だけにする。
 */
export function csrfGuard(publicOrigin: string, opts: { everyRequest: boolean }) {
  return createMiddleware(async (c, next) => {
    const unsafe = !SAFE_METHODS.has(c.req.method);
    if ((opts.everyRequest || unsafe) && c.req.header(CSRF_HEADER) !== '1') {
      return c.json(
        apiError('csrf_header_missing', 'このアプリの画面からの操作ではありません'),
        403,
      );
    }
    if (unsafe) {
      const origin = c.req.header('origin');
      const site = c.req.header('sec-fetch-site');
      if (origin !== publicOrigin || (site !== undefined && site !== 'same-origin')) {
        return c.json(
          apiError('forbidden_origin', 'このアプリの画面からの操作ではありません'),
          403,
        );
      }
    }
    await next();
  });
}

/** 個人のデータを、ブラウザや途中のキャッシュに残さない */
const noStore = createMiddleware(async (c, next) => {
  await next();
  c.header('Cache-Control', 'no-store');
});

export function createApp(deps: Deps) {
  const app = new Hono<Env>();

  // エッジ（Caddy / CloudFront）が付けた X-Request-Id を引き継ぎ、バックエンドへも渡す
  app.use(requestId({ limitLength: 64 }));
  app.use(async (c, next) => {
    const start = performance.now();
    await next();
    if (c.req.path === '/healthz' || c.req.path === '/readyz') return;
    deps.log.info('request', {
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      durationMs: Math.round(performance.now() - start),
      requestId: c.var.requestId,
    });
  });

  app.get('/healthz', (c) => c.text('ok'));
  app.get('/readyz', async (c) => {
    await deps.sessions.store.ping();
    return c.text('ok');
  });

  app.use(
    '/api/*',
    noStore,
    bodyLimit({ maxSize: 64 * 1024 }),
    csrfGuard(deps.config.PUBLIC_ORIGIN, { everyRequest: true }),
  );
  app.use('/auth/*', noStore, csrfGuard(deps.config.PUBLIC_ORIGIN, { everyRequest: false }));

  const routes = app.route('/auth', authRoutes(deps)).route('/api', apiRoutes(deps));

  routes.notFound((c) => c.json(apiError('not_found', '見つかりません'), 404));
  routes.onError((err, c) => {
    if (err instanceof BackendError) {
      if (err.status === 401)
        return c.json(apiError('unauthenticated', 'ログインし直してください'), 401);
      if (err.status === 400 || err.status === 403 || err.status === 404 || err.status === 409) {
        return c.json(apiError(err.code, err.message), err.status);
      }
      deps.log.error('backend error', {
        status: err.status,
        code: err.code,
        requestId: c.var.requestId,
      });
      return c.json(apiError('backend_unavailable', 'しばらくしてからやり直してください'), 502);
    }
    if (err instanceof HTTPException) return err.getResponse();
    deps.log.error('unhandled', { error: String(err), requestId: c.var.requestId });
    return c.json(apiError('internal', '内部エラー'), 500);
  });
  return routes;
}
