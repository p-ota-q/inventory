/**
 * PC 側の API（hub/server。Vite の開発サーバーに足してある）を読む。
 *
 * G2 のアプリは、その開発サーバーから読み込まれるので、同じオリジンの `/api` を読めばよい。
 * PC の外（スマホ）から読むには合言葉が要る。合言葉は、QR の URL の `?pc=` で渡され、Even アプリに保存する。
 */

export class PcApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface PcApiOptions {
  getToken: () => string | null;
  baseUrl?: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

export class PcApi {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;

  constructor(private readonly options: PcApiOptions) {
    this.baseUrl = options.baseUrl ?? '/api';
    this.fetchFn = options.fetchFn ?? ((input, init) => fetch(input, init));
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  get<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'GET' });
  }

  post<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  private async request<T>(path: string, init: RequestInit): Promise<T> {
    const token = this.options.getToken();
    const headers = new Headers(init.headers);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    let response: Response;
    try {
      response = await this.fetchFn(`${this.baseUrl}${path}`, {
        ...init,
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      throw new PcApiError(0, 'PC につながらない');
    }
    if (response.status === 401) throw new PcApiError(401, 'PC の合言葉が違う（QR を読み直す）');
    const body = (await response.json().catch(() => null)) as { error?: unknown } | null;
    if (!response.ok) {
      const message = typeof body?.error === 'string' ? body.error : `HTTP ${response.status}`;
      throw new PcApiError(response.status, message);
    }
    return body as T;
  }
}
