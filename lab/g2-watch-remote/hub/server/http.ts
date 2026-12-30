import { timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

/**
 * PC 側の API の入り口（Vite の開発サーバーに足す。Connect のミドルウェアの形）。
 *
 * G2 のアプリ（Even アプリの中の WebView）は、この開発サーバーから読み込まれるので、
 * API も同じオリジンになり、CORS の設定が要らない。
 */

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface ApiRequest {
  method: string;
  /** `/api` を除いた道（例: `/news/feeds`） */
  path: string;
  query: URLSearchParams;
  /** 道の中の変数（`:id` など） */
  params: Record<string, string>;
  body: unknown;
}

export type Handler = (request: ApiRequest) => Promise<unknown>;

interface Route {
  method: string;
  pattern: RegExp;
  names: string[];
  handler: Handler;
}

/** `/claude/sessions/:id` の形の道を、正規表現にする */
function compile(path: string): { pattern: RegExp; names: string[] } {
  const names: string[] = [];
  const source = path.replace(/:(\w+)/g, (_, name: string) => {
    names.push(name);
    return '([^/]+)';
  });
  return { pattern: new RegExp(`^${source}$`), names };
}

export class Router {
  private readonly routes: Route[] = [];

  get(path: string, handler: Handler): this {
    return this.add('GET', path, handler);
  }

  post(path: string, handler: Handler): this {
    return this.add('POST', path, handler);
  }

  private add(method: string, path: string, handler: Handler): this {
    this.routes.push({ method, ...compile(path), handler });
    return this;
  }

  /** 道に合う処理を探して動かす。合う道がなければ 404 */
  async dispatch(request: Omit<ApiRequest, 'params'>): Promise<unknown> {
    let methodMismatch = false;
    for (const route of this.routes) {
      const match = route.pattern.exec(request.path);
      if (!match) continue;
      if (route.method !== request.method) {
        methodMismatch = true;
        continue;
      }
      const params = Object.fromEntries(route.names.map((name, i) => [name, decodeURIComponent(match[i + 1])]));
      return route.handler({ ...request, params });
    }
    throw methodMismatch ? new ApiError(405, 'method') : new ApiError(404, 'not_found');
  }
}

/** 合言葉を、時間の差で中身が漏れない比べ方で比べる */
export function tokenMatches(expected: string, given: string | null | undefined): boolean {
  if (!expected || !given) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** PC の中（127.0.0.1・::1）からのつなぎか。シミュレーターは PC の中から読むので、合言葉を省ける */
export function isLoopback(address: string | undefined): boolean {
  return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1';
}

/**
 * Tailscale のアドレス（100.64.0.0/10・fd7a:115c:a1e0::/48）か、PC の中からのつなぎか。
 * 家の LAN（192.168.x.x など）からのつなぎは false
 */
export function isLoopbackOrTailnet(address: string | undefined): boolean {
  if (!address) return false;
  if (isLoopback(address)) return true;
  const lower = address.toLowerCase();
  if (lower.startsWith('fd7a:115c:a1e0:')) return true;
  const v4 = lower.startsWith('::ffff:') ? lower.slice('::ffff:'.length) : lower;
  const match = /^100\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(v4);
  if (!match) return false;
  const second = Number(match[1]);
  return second >= 64 && second <= 127;
}

/** リクエストの合言葉（`Authorization: Bearer` か、`?pc=`） */
export function requestToken(req: IncomingMessage, query: URLSearchParams): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice('Bearer '.length);
  return query.get('pc');
}

/** `Content-Type: application/json` のリクエストか */
export function isJsonRequest(req: IncomingMessage): boolean {
  return (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase() === 'application/json';
}

const MAX_BODY_BYTES = 64 * 1024;

export async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  if (req.method !== 'POST') return undefined;
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new ApiError(413, 'too_large');
    chunks.push(chunk);
  }
  if (size === 0) return undefined;
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new ApiError(400, 'bad_json');
  }
}

export function send(res: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(text);
}

export interface MiddlewareOptions {
  router: Router;
  /** 合言葉（PC の外からのつなぎに要る） */
  token: () => string;
  /**
   * PC の中（127.0.0.1）からのつなぎは、合言葉なしで通すか（決まりは通す。シミュレーターが読むため）。
   * 単独で動かすサーバー（pc-server.ts）は通さない。ブラウザーで開いたほかのページに読まれないように
   */
  trustLoopback?: boolean;
  log?: (message: string) => void;
}

/** `/api/...` を受け持つミドルウェア。ほかの道は次（Vite）に回す */
export function apiMiddleware(options: MiddlewareOptions) {
  return (req: IncomingMessage, res: ServerResponse, next: () => void): void => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (!url.pathname.startsWith('/api/')) {
      next();
      return;
    }
    void (async () => {
      try {
        const loopback = (options.trustLoopback ?? true) && isLoopback(req.socket.remoteAddress);
        if (!loopback && !tokenMatches(options.token(), requestToken(req, url.searchParams))) {
          throw new ApiError(401, 'token');
        }
        // POST は JSON だけ受ける。ブラウザーは、ほかのサイトから JSON を送るときに必ず事前の確かめ（preflight）をし、
        // Vite はほかのサイトを許さないので、PC で開いた知らないページから承認・指示を送られない
        if (req.method === 'POST' && !isJsonRequest(req)) throw new ApiError(415, 'content_type');
        const body = await readJsonBody(req);
        const result = await options.router.dispatch({
          method: req.method ?? 'GET',
          path: url.pathname.slice('/api'.length),
          query: url.searchParams,
          body,
        });
        send(res, 200, result);
      } catch (error) {
        const status = error instanceof ApiError ? error.status : 500;
        const message = error instanceof Error ? error.message : String(error);
        if (status >= 500) options.log?.(`[api] ${req.method} ${url.pathname}: ${message}`);
        send(res, status, { error: message });
      }
    })();
  };
}
