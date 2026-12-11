import { ApiError } from './http.ts';

/**
 * 外のサイトから文字を読む（文字コードを判断して、UTF-8 以外のページも読む）。
 */

export type FetchFn = typeof fetch;

export interface FetchedText {
  text: string;
  /** 転送のあとの URL（記事の中の相対リンクを解くのに使う） */
  url: string;
  contentType: string;
}

const USER_AGENT = 'Mozilla/5.0 (compatible; G2WatchRemote/0.1)';

/** 1 回に読む大きさの上限。大きすぎるページは読まない */
const MAX_BYTES = 8 * 1024 * 1024;

const TIMEOUT_MS = 15_000;

/** Content-Type か、HTML・XML の先頭の宣言から文字コードを決める */
export function detectCharset(contentType: string, head: Uint8Array): string {
  const fromHeader = /charset=["']?([\w-]+)/i.exec(contentType)?.[1];
  if (fromHeader) return fromHeader.toLowerCase();
  // 先頭の 2 KB だけを ASCII として見て、<meta charset> や <?xml encoding> を探す
  const ascii = Buffer.from(head.slice(0, 2048)).toString('latin1');
  const fromMarkup =
    /<meta[^>]+charset=["']?([\w-]+)/i.exec(ascii)?.[1] ?? /<\?xml[^>]+encoding=["']([\w-]+)/i.exec(ascii)?.[1];
  return (fromMarkup ?? 'utf-8').toLowerCase();
}

export function decode(bytes: Uint8Array, charset: string): string {
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    return new TextDecoder('utf-8').decode(bytes);
  }
}

export async function fetchText(url: string, fetchFn: FetchFn = fetch, headers: Record<string, string> = {}): Promise<FetchedText> {
  let response: Response;
  try {
    response = await fetchFn(url, {
      headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'ja,en;q=0.8', ...headers },
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new ApiError(502, `読めませんでした（${error instanceof Error ? error.message : String(error)}）`);
  }
  if (!response.ok) throw new ApiError(502, `読めませんでした（HTTP ${response.status}）`);
  const length = Number(response.headers.get('content-length') ?? 0);
  if (length > MAX_BYTES) throw new ApiError(502, '大きすぎて読めません');
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length > MAX_BYTES) throw new ApiError(502, '大きすぎて読めません');
  const contentType = response.headers.get('content-type') ?? '';
  return { text: decode(bytes, detectCharset(contentType, bytes)), url: response.url || url, contentType };
}

/** 決まった時間だけ結果を覚えておく入れ物（同じフィードやファイルを何度も読みに行かない） */
export class TtlCache<T> {
  private readonly entries = new Map<string, { at: number; value: Promise<T> }>();

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries = 200,
    private readonly now: () => number = Date.now,
  ) {}

  get(key: string, load: () => Promise<T>): Promise<T> {
    const hit = this.entries.get(key);
    if (hit && this.now() - hit.at < this.ttlMs) return hit.value;
    const value = load();
    this.entries.set(key, { at: this.now(), value });
    // 失敗は覚えない（次はすぐ読み直す）
    value.catch(() => {
      if (this.entries.get(key)?.value === value) this.entries.delete(key);
    });
    if (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) this.entries.delete(oldest);
    }
    return value;
  }

  clear(): void {
    this.entries.clear();
  }
}
