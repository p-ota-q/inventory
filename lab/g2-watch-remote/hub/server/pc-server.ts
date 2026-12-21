import type { IncomingMessage, ServerResponse } from 'node:http';
import { send } from './http.ts';

/**
 * PC 側の API だけを動かすサーバー（Vite の開発サーバーなし）の部品。起動は pc-server-main.ts。
 *
 * Even Hub に上げた版は、PC の開発サーバーから読み込まれないので、スマホのブリッジを通してここを読む。
 * - 待ち受けは PC の中（127.0.0.1）と Tailscale のアドレスだけ。家の LAN には出さない
 * - 合言葉は、PC の中からのつなぎでも要る（ブラウザーで開いたほかのページに読まれないように）
 * - Host ヘッダーも確かめる（DNS の付け替えで、ほかのサイトが自分のページとして読もうとしても断る）
 */

/** 決まりの待ち受けの番号（開発サーバーの 5173、Even Terminal の 3456、ブリッジの 8787 とぶつけない） */
export const PC_SERVER_PORT = 8790;

/** Host ヘッダーが、待ち受けているアドレスのどれかか */
export function hostAllowed(host: string | undefined, addresses: readonly string[], port: number): boolean {
  if (!host) return false;
  const given = host.toLowerCase();
  return [...addresses, 'localhost'].some((address) => given === `${address}:${port}`);
}

export interface PcHandlerOptions {
  /** PC 側の API の入り口（http.ts の apiMiddleware） */
  middleware: (req: IncomingMessage, res: ServerResponse, next: () => void) => void;
  /** いま待ち受けているアドレス（Tailscale のアドレスは、あとから増える） */
  addresses: () => readonly string[];
  port: number;
}

/** リクエストを受ける。`/api/...` 以外は 404 */
export function pcRequestHandler(options: PcHandlerOptions) {
  return (req: IncomingMessage, res: ServerResponse): void => {
    if (!hostAllowed(req.headers.host, options.addresses(), options.port)) {
      send(res, 421, { error: 'host' });
      return;
    }
    options.middleware(req, res, () => send(res, 404, { error: 'not_found' }));
  };
}

/**
 * スマホのブリッジに PC を覚えさせるリンク。ブリッジのアプリが開き、確かめてから保存する。
 * 合言葉が入るので、人に見せない・リポジトリに書かない
 */
export function setupLink(url: string, token: string): string {
  return `g2remote://pc?url=${encodeURIComponent(url)}&token=${encodeURIComponent(token)}`;
}
