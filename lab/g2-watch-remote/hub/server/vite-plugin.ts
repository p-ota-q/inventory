import { execFileSync } from 'node:child_process';
import type { AddressInfo } from 'node:net';
import type { Plugin } from 'vite';
import { createRouter, createServices } from './api.ts';
import { apiMiddleware } from './http.ts';
import { loadOrCreatePcToken } from './pc-token.ts';

/**
 * Vite の開発サーバー（と `vite preview`）に、PC 側の API（/api/...）を足す。
 *
 * G2 のアプリは開発サーバーから読み込まれるので、同じサーバーに API を置けば、
 * スマホのアプリを入れ直さずに、ニュース・GitHub・Claude Code の読み取りを足せる。
 */

function tailscaleIp(): string | null {
  try {
    return execFileSync('tailscale', ['ip', '-4'], { timeout: 3_000, windowsHide: true }).toString().trim().split('\n')[0] || null;
  } catch {
    return null;
  }
}

export function g2Api(): Plugin {
  // 合言葉とサービスは、サーバーを立てるときに作る（テストや build では作らない）
  let token = '';
  let middleware: ReturnType<typeof apiMiddleware> | null = null;
  const setUp = () => {
    token = loadOrCreatePcToken();
    middleware ??= apiMiddleware({ router: createRouter(createServices()), token: () => token, log: (message) => console.warn(message) });
    return middleware;
  };

  const banner = (port: number) => {
    const ip = tailscaleIp();
    console.log('');
    console.log('  G2 アプリ（PC 側の API つき）');
    if (ip) console.log(`  Even アプリで読む URL: http://${ip}:${port}/?pc=${token}`);
    console.log(`  QR を出す: npm run qr -- --url "http://${ip ?? '<Tailscale の IP>'}:${port}/?pc=${token}" --external --scale 12`);
    console.log('');
  };

  return {
    name: 'g2-api',
    configureServer(server) {
      server.middlewares.use(setUp());
      server.httpServer?.once('listening', () => {
        const address = server.httpServer?.address() as AddressInfo | null;
        if (address) banner(address.port);
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use(setUp());
    },
  };
}
