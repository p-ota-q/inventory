import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { apiMiddleware, Router } from './http.ts';
import { hostAllowed, pcRequestHandler, setupLink } from './pc-server.ts';

describe('単独で動かす PC 側の API', () => {
  it('Host ヘッダーは、待ち受けているアドレスと localhost だけ通す', () => {
    const addresses = ['127.0.0.1', '100.64.0.7'];
    expect(hostAllowed('127.0.0.1:8790', addresses, 8790)).toBe(true);
    expect(hostAllowed('100.64.0.7:8790', addresses, 8790)).toBe(true);
    expect(hostAllowed('LOCALHOST:8790', addresses, 8790)).toBe(true);
    expect(hostAllowed('evil.example:8790', addresses, 8790)).toBe(false);
    expect(hostAllowed('127.0.0.1:5173', addresses, 8790)).toBe(false);
    expect(hostAllowed(undefined, addresses, 8790)).toBe(false);
  });

  it('ブリッジに覚えさせるリンクは、行き先と合言葉を符号にして入れる', () => {
    expect(setupLink('http://100.64.0.7:8790', 'abc')).toBe('g2remote://pc?url=http%3A%2F%2F100.64.0.7%3A8790&token=abc');
  });

  describe('リクエスト', () => {
    let server: Server | null = null;
    afterEach(() => {
      server?.close();
      server = null;
    });

    async function start(): Promise<number> {
      const router = new Router().get('/health', async () => ({ ok: true }));
      const middleware = apiMiddleware({ router, token: () => 'secret', trustLoopback: false });
      // 番号は待ち受けてから決まるので、Host の確かめには、リクエストのときの番号を渡す
      let port = 0;
      server = createServer((req, res) => pcRequestHandler({ middleware, addresses: () => ['127.0.0.1'], port })(req, res));
      await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
      port = (server.address() as AddressInfo).port;
      return port;
    }

    function get(port: number, path: string, headers: Record<string, string> = {}): Promise<{ status: number; body: string }> {
      return new Promise((resolve, reject) => {
        const req = request({ host: '127.0.0.1', port, path, headers }, (res) => {
          let body = '';
          res.on('data', (chunk) => (body += chunk));
          res.on('end', () => resolve({ status: res.statusCode ?? 0, body }));
        });
        req.on('error', reject);
        req.end();
      });
    }

    it('PC の中からでも、合言葉がなければ断る', async () => {
      const port = await start();
      expect((await get(port, '/api/health')).status).toBe(401);
      expect(await get(port, '/api/health', { Authorization: 'Bearer secret' })).toEqual({ status: 200, body: '{"ok":true}' });
    });

    it('知らない Host と、/api 以外の道は断る', async () => {
      const port = await start();
      expect((await get(port, '/api/health', { Authorization: 'Bearer secret', Host: `evil.example:${port}` })).status).toBe(421);
      expect((await get(port, '/', { Authorization: 'Bearer secret' })).status).toBe(404);
    });
  });
});
