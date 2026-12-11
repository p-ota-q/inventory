import { REMOTE_INPUTS, type RemoteInput } from './input';

/**
 * スマホのブリッジ（android/phone）の待ち受け先。
 * 番号は android/protocol の RemoteProtocol.BRIDGE_PORT と同じにする。
 *
 * 127.0.0.1 ではなく localhost と書く。Even アプリ（2.5.0、Pixel 9a）で確かめたところ、
 * 同じブリッジでも `http://127.0.0.1:8787` は通信ごと止められ、`http://localhost:8787` は通った（2026-12-08）。
 */
export const BRIDGE_BASE_URL = 'http://localhost:8787';

export type BridgeState = 'connecting' | 'connected' | 'offline';

export interface BridgeEvent {
  seq: number;
  input: RemoteInput;
  origin: 'watch' | 'phone';
  /** 送り元の時計での送信時刻（ミリ秒） */
  sentAt: number | null;
  /** ブリッジが受け取った時刻（スマホの時計、ミリ秒） */
  receivedAt: number;
}

export interface BridgeBatch {
  next: number;
  events: BridgeEvent[];
  /** Watch で話した文の、ブリッジでの最後の番号（中身は合言葉つきの /dictation で読む）。古いブリッジでは null */
  dictation: number | null;
}

/** ブリッジの答えを確かめて読む。形が違えば null。 */
export function parseBatch(json: unknown): BridgeBatch | null {
  if (typeof json !== 'object' || json === null) return null;
  const { next, events, dictation } = json as { next?: unknown; events?: unknown; dictation?: unknown };
  if (typeof next !== 'number' || !Array.isArray(events)) return null;
  if (dictation !== undefined && typeof dictation !== 'number') return null;
  const parsed: BridgeEvent[] = [];
  for (const raw of events) {
    const e = raw as Partial<Record<keyof BridgeEvent, unknown>>;
    if (typeof e.seq !== 'number' || typeof e.receivedAt !== 'number') return null;
    if (!REMOTE_INPUTS.includes(e.input as RemoteInput)) return null;
    if (e.origin !== 'watch' && e.origin !== 'phone') return null;
    if (e.sentAt !== null && typeof e.sentAt !== 'number') return null;
    parsed.push({
      seq: e.seq,
      input: e.input as RemoteInput,
      origin: e.origin,
      sentAt: e.sentAt as number | null,
      receivedAt: e.receivedAt,
    });
  }
  return { next, events: parsed, dictation: dictation ?? null };
}

export interface BridgeClientOptions {
  onInput: (event: BridgeEvent) => void;
  onState: (state: BridgeState) => void;
  /** Watch で話した文が、ブリッジに新しく届いた（起動前に届いていたものも含む） */
  onDictation?: () => void;
  /** つながらなかったときの理由（同じ理由が続くときは最初の 1 回だけ） */
  onError?: (message: string) => void;
  baseUrl?: string;
  /** ブリッジに待ってもらう時間（ミリ秒）。ブリッジ側の上限は 25 秒 */
  waitMs?: number;
  fetchFn?: typeof fetch;
}

/**
 * ブリッジへのロングポーリング。新しい操作が届くまでブリッジが答えを待つので、
 * 速く届き、問い合わせの回数も少ない。
 *
 * つながらないときは、1・2・4・8・10 秒…と間を空けてやり直す。
 * 画面が前に戻ったときなどは [nudge] で、待たずにすぐ問い合わせ直す。
 */
export class BridgeClient {
  private readonly baseUrl: string;
  private readonly waitMs: number;
  private readonly fetchFn: typeof fetch;
  private running = false;
  private state: BridgeState = 'connecting';
  private request: AbortController | null = null;
  private wakeUp: (() => void) | null = null;
  private lastError: string | null = null;

  constructor(private readonly options: BridgeClientOptions) {
    this.baseUrl = options.baseUrl ?? BRIDGE_BASE_URL;
    this.waitMs = options.waitMs ?? 20_000;
    this.fetchFn = options.fetchFn ?? ((input, init) => fetch(input, init));
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    void this.loop();
  }

  stop(): void {
    this.running = false;
    this.request?.abort();
    this.wakeUp?.();
  }

  /** やり直しの待ちを打ち切って、すぐ問い合わせ直す（待ちの間でなければ何もしない） */
  nudge(): void {
    this.wakeUp?.();
  }

  private setState(state: BridgeState): void {
    if (this.state === state) return;
    this.state = state;
    this.options.onState(state);
  }

  private async loop(): Promise<void> {
    // -1 は「今の番号だけ教えて」。起動前にたまっていた操作を実行しないため
    let after = -1;
    // 知っている、話した文の番号。ブリッジは、これと違う番号になったら待たずに答える
    let dictation: number | null = null;
    let failures = 0;
    while (this.running) {
      const controller = new AbortController();
      this.request = controller;
      // ブリッジの待ちより少し長く待っても答えがなければ、つながりが切れたとみなす
      const timer = setTimeout(() => controller.abort(), this.waitMs + 5_000);
      try {
        const known = dictation === null ? '' : `&dictation=${dictation}`;
        const response = await this.fetchFn(`${this.baseUrl}/events?after=${after}&wait=${this.waitMs}${known}`, {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const batch = parseBatch(await response.json());
        if (!batch) throw new Error('ブリッジの答えの形が違います');
        failures = 0;
        this.lastError = null;
        this.setState('connected');
        for (const event of batch.events) this.options.onInput(event);
        after = batch.next;
        if (batch.dictation !== null && batch.dictation !== dictation) {
          // 番号が 0 なら、まだ何も話していない。起動前に話した文は、ブリッジが 2 分までためている
          if (batch.dictation > 0) this.options.onDictation?.();
          dictation = batch.dictation;
        }
      } catch (error) {
        if (!this.running) break;
        const message = String(error);
        if (message !== this.lastError) {
          this.lastError = message;
          this.options.onError?.(message);
        }
        failures += 1;
        this.setState('offline');
        await this.sleep(Math.min(1_000 * 2 ** (failures - 1), 10_000));
      } finally {
        clearTimeout(timer);
        this.request = null;
      }
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(done, ms);
      const self = this;
      function done(): void {
        clearTimeout(timer);
        self.wakeUp = null;
        resolve();
      }
      this.wakeUp = done;
    });
  }
}
