import type { AddressInfo } from 'node:net';
import type { Plugin } from 'vite';
import { createRouter, createServices } from './api.ts';
import { apiMiddleware } from './http.ts';
import { loadOrCreatePcToken, loadOrCreateWidgetToken } from './pc-token.ts';
import { tailscaleHttpsName, tailscaleIp } from './tailscale.ts';
import { widgetFiles } from './widget-manifest.ts';

/**
 * Vite の開発サーバー（と `vite preview`）に、PC 側の API（/api/...）を足す。
 *
 * G2 のアプリは開発サーバーから読み込まれるので、同じサーバーに API を置けば、
 * スマホのアプリを入れ直さずに、ニュース・GitHub・Claude Code の読み取りを足せる。
 */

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

/**
 * G2 のダッシュボードのウィジェットのファイル（widget/manifest.json・layout.json）を、組み立てるときに作る。
 *
 * - 取りに行く先は、この PC の Tailscale の HTTPS の名前（環境変数 G2_WIDGET_URL で上書きできる）
 * - 合言葉は ~/.g2remote/widget-token（読むだけ。G2_WIDGET_TOKEN で上書きできる）
 * - HTTPS の名前がわからないとき（Tailscale が止まっている・証明書がオフ）や、G2_WIDGET=off のときは入れない
 * - 開発サーバーでも同じものを出す（Even アプリの Widget preview が読む）
 *
 * 名前と合言葉はパッケージに入るが、ログには出さない
 */
export function g2Widget(): Plugin {
  let files: Record<string, string> | null | undefined;
  let ssr = false;
  const load = (): Record<string, string> | null => {
    if (files !== undefined) return files;
    if (process.env.G2_WIDGET === 'off') return (files = null);
    const fromEnv = process.env.G2_WIDGET_URL;
    const name = fromEnv ? null : tailscaleHttpsName();
    const baseUrl = fromEnv ?? (name ? `https://${name}` : null);
    files = baseUrl ? widgetFiles(baseUrl, loadOrCreateWidgetToken()) : null;
    return files;
  };

  return {
    name: 'g2-widget',
    configResolved(config) {
      ssr = Boolean(config.build.ssr);
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = new URL(req.url ?? '/', 'http://localhost').pathname.replace(/^\//, '');
        const body = path.startsWith('widget/') ? load()?.[path] : undefined;
        if (body === undefined) {
          next();
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(body);
      });
    },
    generateBundle() {
      // PC 側の API だけを組み立てるとき（build:pc）は入れない
      if (ssr) return;
      const found = load();
      if (!found) {
        this.warn('ウィジェットは入れない（Tailscale の HTTPS の名前がわからない、または G2_WIDGET=off）');
        return;
      }
      for (const [fileName, source] of Object.entries(found)) this.emitFile({ type: 'asset', fileName, source });
    },
  };
}
