/**
 * PC 側の API（hub/server。Vite の開発サーバーに足してある）を読む。
 *
 * G2 のアプリは、その開発サーバーから読み込まれるので、同じオリジンの `/api` を読めばよい。
 * PC の外（スマホ）から読むには合言葉が要る。合言葉は、QR の URL の `?pc=` で渡され、Even アプリに保存する。
 *
 * Even Hub に登録した版（.ehpk）は、PC の開発サーバーから読み込まれない。
 * スマホのブリッジ（`http://localhost:8787/pc`）を通して、PC 側の API を読む（2026-12-20）。
 * そのときの合言葉は、ブリッジとの合言葉（PC の合言葉はブリッジが付ける）。
 * `baseUrl: null` にすると、問い合わせずに「PC が未設定」を返す。
 */

/** PC の行き先がないときのエラーの文 */
export const PC_NOT_CONFIGURED = 'PC が未設定';

/**
 * PC ではない相手が答えたときのエラーの文。
 * 登録した版では `/api` がアプリ自身の置き場所に向き、JSON ではない中身が 200 で返った。
 * それを「読めた」と扱ったため、PC につながっていると表示され、そのあとの処理が止まった（2026-12-20）
 */
export const PC_NOT_JSON = 'PC ではない相手が答えた（PC の設定を確かめる）';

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
  /** 問い合わせ先。null なら PC の行き先がない（問い合わせずに [PC_NOT_CONFIGURED] を返す） */
  baseUrl?: string | null;
  /** 合言葉が違うと言われたときの文（ブリッジを通すときは、ブリッジの合言葉のこと） */
  unauthorizedMessage?: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

export class PcApi {
  private readonly baseUrl: string | null;
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;

  constructor(private readonly options: PcApiOptions) {
    this.baseUrl = options.baseUrl === undefined ? '/api' : options.baseUrl;
    this.fetchFn = options.fetchFn ?? ((input, init) => fetch(input, init));
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** PC の行き先があるか（ないときは、問い合わせても必ず失敗する） */
  get configured(): boolean {
    return this.baseUrl !== null;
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
    if (this.baseUrl === null) throw new PcApiError(0, PC_NOT_CONFIGURED);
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
    if (response.status === 401) throw new PcApiError(401, this.options.unauthorizedMessage ?? 'PC の合言葉が違う（QR を読み直す）');
    // PC 側の API は、いつも JSON の入れ物（{ ... }）で答える。読めなければ、PC ではない相手と見なす
    const parsed: unknown = await response.json().catch(() => undefined);
    const body = typeof parsed === 'object' && parsed !== null ? (parsed as { error?: unknown }) : null;
    if (!response.ok) {
      const message = typeof body?.error === 'string' ? body.error : `HTTP ${response.status}`;
      throw new PcApiError(response.status, message);
    }
    if (body === null) throw new PcApiError(response.status, PC_NOT_JSON);
    return body as T;
  }
}
