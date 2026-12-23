import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { apiMiddleware, ApiError, isLoopback, isLoopbackOrTailnet, Router, tokenMatches } from './http.ts';

describe('Router', () => {
  const router = new Router()
    .get('/items/:id', async ({ params, query }) => ({ id: params.id, q: query.get('q') }))
    .post('/items/:id', async ({ body }) => ({ body }));

  it('道の変数と問い合わせを渡す', async () => {
    const result = await router.dispatch({ method: 'GET', path: '/items/a%20b', query: new URLSearchParams('q=1'), body: undefined });
    expect(result).toEqual({ id: 'a b', q: '1' });
  });

  it('ない道は 404、方法が違えば 405', async () => {
    const base = { query: new URLSearchParams(), body: undefined };
    await expect(router.dispatch({ ...base, method: 'GET', path: '/nothing' })).rejects.toMatchObject({ status: 404 });
    await expect(router.dispatch({ ...base, method: 'DELETE', path: '/items/1' })).rejects.toMatchObject({ status: 405 });
  });
});

describe('合言葉', () => {
  it('同じときだけ通す', () => {
    expect(tokenMatches('abc', 'abc')).toBe(true);
    expect(tokenMatches('abc', 'abd')).toBe(false);
    expect(tokenMatches('abc', 'ab')).toBe(false);
    expect(tokenMatches('', '')).toBe(false);
    expect(tokenMatches('abc', null)).toBe(false);
  });

  it('PC の中からのつなぎを見分ける', () => {
    expect(isLoopback('127.0.0.1')).toBe(true);
    expect(isLoopback('::ffff:127.0.0.1')).toBe(true);
    expect(isLoopback('100.64.0.1')).toBe(false);
  });

  it('Tailscale のアドレスと PC の中だけを通し、家の LAN は通さない', () => {
    expect(isLoopbackOrTailnet('127.0.0.1')).toBe(true);
    expect(isLoopbackOrTailnet('100.64.0.1')).toBe(true);
    expect(isLoopbackOrTailnet('::ffff:100.127.255.254')).toBe(true);
    expect(isLoopbackOrTailnet('fd7a:115c:a1e0::1')).toBe(true);
    expect(isLoopbackOrTailnet('100.63.0.1')).toBe(false);
    expect(isLoopbackOrTailnet('100.128.0.1')).toBe(false);
    expect(isLoopbackOrTailnet('192.168.1.10')).toBe(false);
    expect(isLoopbackOrTailnet('::ffff:192.168.1.10')).toBe(false);
    expect(isLoopbackOrTailnet(undefined)).toBe(false);
  });
});

describe('apiMiddleware', () => {
  let server: Server | null = null;

  afterEach(() => {
    server?.close();
    server = null;
  });

  /** 合言葉の確かめを試すため、PC の外からのつなぎとして扱うサーバーを立てる */
  async function start(): Promise<string> {
    const router = new Router()
      .get('/hello', async () => ({ hello: 'world' }))
      .post('/echo', async ({ body }) => body)
      .get('/fail', async () => {
        throw new ApiError(409, 'conflict');
      });
    const middleware = apiMiddleware({ router, token: () => 'secret' });
    server = createServer((req, res) => {
      Object.defineProperty(req.socket, 'remoteAddress', { value: '100.64.0.2' });
      middleware(req, res, () => {
        res.statusCode = 404;
        res.end('next');
      });
    });
    await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', resolve));
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }

  it('外からのつなぎは、合言葉がないと 401', async () => {
    const base = await start();
    expect((await fetch(`${base}/api/hello`)).status).toBe(401);
    expect(await (await fetch(`${base}/api/hello?pc=secret`)).json()).toEqual({ hello: 'world' });
    const withHeader = await fetch(`${base}/api/hello`, { headers: { Authorization: 'Bearer secret' } });
    expect(withHeader.status).toBe(200);
  });

  it('本文の JSON を読み、エラーは状態の番号で返す。/api 以外は次に回す', async () => {
    const base = await start();
    const echo = await fetch(`${base}/api/echo?pc=secret`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ a: 1 }),
    });
    expect(await echo.json()).toEqual({ a: 1 });
    const fail = await fetch(`${base}/api/fail?pc=secret`);
    expect(fail.status).toBe(409);
    expect(await fail.json()).toEqual({ error: 'conflict' });
    expect(await (await fetch(`${base}/index.html`)).text()).toBe('next');
  });

  it('POST は JSON でないと 415（ほかのサイトのページから、事前の確かめなしに送られないように）', async () => {
    const base = await start();
    const plain = await fetch(`${base}/api/echo?pc=secret`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{"a":1}' });
    expect(plain.status).toBe(415);
    const none = await fetch(`${base}/api/echo?pc=secret`, { method: 'POST', body: new Blob(['{"a":1}']) });
    expect(none.status).toBe(415);
  });
});
