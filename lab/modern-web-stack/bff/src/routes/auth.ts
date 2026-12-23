// ログイン・ログアウト。ブラウザは IdP とだけ画面のやりとりをし、トークンは BFF だけが受け取る。
import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { pkce } from '../auth/oidc.ts';
import { createBackend, unwrap } from '../backend/client.ts';
import { cookieNames, type Deps, type Env } from '../context.ts';

/** ログイン後に戻る先は、このアプリの中のパスだけにする（オープンリダイレクトを防ぐ） */
export function safeReturnTo(v: string | undefined): string {
  if (!v || v.length > 512 || !v.startsWith('/') || v.startsWith('//') || v.includes('\\'))
    return '/';
  return v;
}

export function authRoutes(deps: Deps) {
  const names = cookieNames(deps.config.COOKIE_SECURE);
  const secure = deps.config.COOKIE_SECURE;

  return new Hono<Env>()
    .get('/login', async (c) => {
      const codeVerifier = pkce.verifier();
      const state = pkce.state();
      const nonce = pkce.nonce();
      const returnTo = safeReturnTo(c.req.query('returnTo'));
      const txId = await deps.sessions.saveLogin({ state, nonce, codeVerifier, returnTo });
      // IdP から戻ってくるのは別サイトからの遷移なので、このクッキーは Lax にする（Strict だと届かない）
      setCookie(c, names.login, txId, {
        httpOnly: true,
        secure,
        sameSite: 'Lax',
        path: '/',
        maxAge: 600,
      });
      const url = deps.oidc.authorizationUrl({
        state,
        nonce,
        codeChallenge: await pkce.challenge(codeVerifier),
      });
      return c.redirect(url.href, 302);
    })

    .get('/callback', async (c) => {
      const txId = getCookie(c, names.login);
      deleteCookie(c, names.login, { path: '/', secure });
      const tx = txId ? await deps.sessions.takeLogin(txId) : null;
      if (!tx) return c.redirect('/?login_error=expired', 302);
      if (c.req.query('error')) return c.redirect('/?login_error=denied', 302);

      // IdP に登録した redirect_uri と同じ形（公開の URL）で組み立てる
      const callbackUrl = new URL(
        `/auth/callback${new URL(c.req.url).search}`,
        deps.config.PUBLIC_ORIGIN,
      );
      let result: Awaited<ReturnType<typeof deps.oidc.exchangeCode>>;
      try {
        result = await deps.oidc.exchangeCode(callbackUrl, tx);
      } catch (err) {
        deps.log.info('code exchange failed', { error: String(err), requestId: c.var.requestId });
        return c.redirect('/?login_error=failed', 302);
      }

      // 名前やロールは、バックエンドが自分で検証したトークンから決めたものを使う（初回はここでユーザー登録される）
      const backend = createBackend(
        deps.config.BACKEND_URL,
        result.tokens.accessToken,
        c.var.requestId,
        deps.fetchBackend,
      );
      const me = await unwrap(backend.GET('/v1/me'));
      const id = await deps.sessions.create({
        sub: result.claims.sub,
        displayName: me.displayName,
        email: me.email,
        roles: me.roles,
        ...result.tokens,
        ...deps.sessions.newSessionTimes(),
      });
      // Strict: ほかのサイトから来たリクエストには付けない。SPA の fetch は同じサイトなので付く
      setCookie(c, names.session, id, { httpOnly: true, secure, sameSite: 'Strict', path: '/' });
      deps.log.info('login', { requestId: c.var.requestId });
      return c.redirect(tx.returnTo, 302);
    })

    .post('/logout', async (c) => {
      const id = getCookie(c, names.session);
      let idToken: string | undefined;
      if (id) {
        const s = await deps.sessions.load(id);
        await deps.sessions.destroy(id);
        idToken = s?.idToken;
        // リフレッシュトークンを IdP で取り消す（盗まれていても使えなくする）。失敗してもログアウトは続ける
        if (s?.refreshToken) {
          await deps.oidc.revoke(s.refreshToken).catch((err: unknown) => {
            deps.log.info('revoke failed', { error: String(err) });
          });
        }
      }
      deleteCookie(c, names.session, { path: '/', secure });
      // IdP 側のログイン（SSO のセッション）も終わらせるため、ブラウザを IdP のログアウトへ送る
      return c.json({ logoutUrl: deps.oidc.endSessionUrl(idToken).href }, 200);
    });
}
