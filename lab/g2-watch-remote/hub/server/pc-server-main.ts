import { createServer, type Server } from 'node:http';
import { createRouter, createServices } from './api.ts';
import { apiMiddleware } from './http.ts';
import { PC_SERVER_PORT, pcRequestHandler, setupLink } from './pc-server.ts';
import { loadOrCreatePcToken } from './pc-token.ts';
import { tailscaleIp } from './tailscale.ts';

/**
 * PC 側の API だけを動かす（`npm run pc`。ログオン時の自動起動は scripts/install-pc-server.ps1）。
 *
 * - `--link`: スマホのブリッジに PC を覚えさせるリンクを出して終わる（合言葉が入る）
 * - 環境変数 `G2_PC_PORT`: 待ち受けの番号（決まりは 8790）
 */

/** Tailscale がまだ動いていないとき（サインイン直後など）に、待ち受けを試し直す間隔 */
const TAILSCALE_RETRY_MS = 30_000;

const port = Number(process.env.G2_PC_PORT) || PC_SERVER_PORT;
const token = loadOrCreatePcToken();

function log(message: string): void {
  console.log(`${new Date().toISOString()} ${message}`);
}

function printLink(): void {
  const ip = tailscaleIp();
  if (!ip) {
    console.error('Tailscale のアドレスがわからない（Tailscale が動いているかを確かめる）');
    process.exitCode = 1;
    return;
  }
  console.log('スマホのブリッジに、この PC を覚えさせるリンク（合言葉が入るので、人に見せない）:');
  console.log(setupLink(`http://${ip}:${port}`, token));
}

function listen(server: Server, host: string): Promise<boolean> {
  return new Promise((resolve) => {
    const onError = (error: Error) => {
      log(`待ち受けられない（${host}:${port}）: ${error.message}`);
      resolve(false);
    };
    server.once('error', onError);
    server.listen(port, host, () => {
      server.off('error', onError);
      log(`待ち受け: http://${host}:${port}`);
      resolve(true);
    });
  });
}

async function serve(): Promise<void> {
  const addresses: string[] = ['127.0.0.1'];
  const middleware = apiMiddleware({
    router: createRouter(createServices()),
    token: () => token,
    trustLoopback: false,
    log,
  });
  const handler = pcRequestHandler({ middleware, addresses: () => addresses, port });

  if (!(await listen(createServer(handler), '127.0.0.1'))) {
    process.exitCode = 1;
    return;
  }

  // Tailscale のアドレスでも待ち受ける。まだ動いていなければ、少しあとで試し直す
  const bindTailscale = async (): Promise<void> => {
    const ip = tailscaleIp();
    if (ip && (await listen(createServer(handler), ip))) {
      addresses.push(ip);
      return;
    }
    if (!ip) log(`Tailscale のアドレスがまだない。${TAILSCALE_RETRY_MS / 1000} 秒後に試し直す`);
    setTimeout(() => void bindTailscale(), TAILSCALE_RETRY_MS);
  };
  await bindTailscale();
}

if (process.argv.includes('--link')) {
  printLink();
} else {
  void serve();
}
