import type { AddressInfo } from 'node:net';
import type { Plugin } from 'vite';
import { createRouter, createServices } from './api.ts';
import { apiMiddleware, isLoopbackOrTailnet } from './http.ts';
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
    if (!middleware) {
      const services = createServices();
      services.evenTerminal.onChange = (health) =>
        console.warn(health.connected ? '[g2-api] Even Terminal につながった' : `[g2-api] Even Terminal につながらない: ${health.problem ?? '理由が分からない'}`);
      middleware = apiMiddleware({ router: createRouter(services), token: () => token, log: (message) => console.warn(message) });
    }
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
 * - 開発サーバーでも同じものを出す（Even アプリの Widget preview が読む）。
 *   合言葉が入るので、開発サーバーと `vite preview` は、PC の中と Tailscale からのつなぎにだけ出す（家の LAN には出さない）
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
        const path = widgetPath(req.url);
        if (path === null) {
          next();
          return;
        }
        if (!isLoopbackOrTailnet(req.socket.remoteAddress)) {
          res.statusCode = 404;
          res.end();
          return;
        }
        const body = load()?.[path];
        if (body === undefined) {
          next();
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(body);
      });
    },
    configurePreviewServer(server) {
      // dist/widget/ の中身は、PC の中と Tailscale からのつなぎにだけ出す
      server.middlewares.use((req, res, next) => {
        if (widgetPath(req.url) !== null && !isLoopbackOrTailnet(req.socket.remoteAddress)) {
          res.statusCode = 404;
          res.end();
          return;
        }
        next();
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

/** `widget/` の下のファイルへのリクエストなら、その道（例: `widget/manifest.json`）。ほかは null */
function widgetPath(url: string | undefined): string | null {
  const path = new URL(url ?? '/', 'http://localhost').pathname.replace(/^\/+/, '');
  return path.startsWith('widget/') ? path : null;
}
