import { BRIDGE_BASE_URL } from './bridge-client';

/**
 * スマホのブリッジが受け取った通知（LINE・Google Maps の道案内）を読む。
 *
 * 通知には個人のメッセージが入るので、ブリッジは合言葉（ブリッジの画面に出る）がないと答えない。
 * 合言葉は、G2 アプリのスマホ側の画面で 1 回だけ入れる。
 */

export type NotificationAppId = 'line' | 'maps' | 'test';

export interface BridgeNote {
  key: string;
  app: NotificationAppId;
  title: string;
  text: string;
  postedAt: number;
}

export interface NotificationSnapshot {
  version: number;
  /** 道案内以外の通知。新しい順 */
  messages: BridgeNote[];
  /** いま出ている道案内（なければ null） */
  navigation: BridgeNote | null;
}

/**
 * 通知の読み込みの状態。
 * - loading: まだ一度も読んでいない
 * - no-token: 合言葉が入っていない
 * - bad-token: 合言葉が違う
 * - offline: ブリッジにつながらない
 */
export type NotificationStatus = 'loading' | 'ok' | 'no-token' | 'bad-token' | 'offline';

const APPS: readonly NotificationAppId[] = ['line', 'maps', 'test'];

function parseNote(raw: unknown): BridgeNote | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const n = raw as Partial<Record<keyof BridgeNote, unknown>>;
  if (typeof n.key !== 'string' || typeof n.title !== 'string' || typeof n.text !== 'string') return null;
  if (typeof n.postedAt !== 'number' || !APPS.includes(n.app as NotificationAppId)) return null;
  return { key: n.key, app: n.app as NotificationAppId, title: n.title, text: n.text, postedAt: n.postedAt };
}

/** ブリッジの答えを確かめて読む。形が違えば null */
export function parseSnapshot(json: unknown): NotificationSnapshot | null {
  if (typeof json !== 'object' || json === null) return null;
  const { version, messages, navigation } = json as Record<string, unknown>;
  if (typeof version !== 'number' || !Array.isArray(messages)) return null;
  const parsed = messages.map(parseNote);
  if (parsed.some((note) => note === null)) return null;
  const nav = navigation === null ? null : parseNote(navigation);
  if (navigation !== null && nav === null) return null;
  return { version, messages: parsed as BridgeNote[], navigation: nav };
}

export interface NotificationsClientOptions {
  getToken: () => string | null;
  onSnapshot: (snapshot: NotificationSnapshot) => void;
  onStatus: (status: NotificationStatus) => void;
  baseUrl?: string;
  intervalMs?: number;
  fetchFn?: typeof fetch;
}

/**
 * 決まった間隔（2 秒。道案内が遅れすぎないように）で、ブリッジに通知を問い合わせる（スマホの中だけの通信なので、軽い）。
 * 中身が変わったとき（version が増えたとき）だけ [onSnapshot] を呼ぶ。
 */
export class NotificationsClient {
  private readonly baseUrl: string;
  private readonly intervalMs: number;
  private readonly fetchFn: typeof fetch;
  private timer: ReturnType<typeof setInterval> | null = null;
  private status: NotificationStatus | null = null;
  private version = -1;

  constructor(private readonly options: NotificationsClientOptions) {
    this.baseUrl = options.baseUrl ?? BRIDGE_BASE_URL;
    this.intervalMs = options.intervalMs ?? 2_000;
    this.fetchFn = options.fetchFn ?? ((input, init) => fetch(input, init));
  }

  start(): void {
    if (this.timer) return;
    void this.refresh();
    this.timer = setInterval(() => void this.refresh(), this.intervalMs);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** すぐに読み直す（合言葉を入れ直したときなど）。前の中身も出し直す */
  async refresh(force = false): Promise<void> {
    if (force) this.version = -1;
    const token = this.options.getToken();
    if (!token) {
      this.setStatus('no-token');
      return;
    }
    try {
      const response = await this.fetchFn(`${this.baseUrl}/notifications?token=${encodeURIComponent(token)}`, {
        cache: 'no-store',
      });
      if (response.status === 401) {
        this.setStatus('bad-token');
        return;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const snapshot = parseSnapshot(await response.json());
      if (!snapshot) throw new Error('ブリッジの答えの形が違います');
      this.setStatus('ok');
      if (snapshot.version !== this.version) {
        this.version = snapshot.version;
        this.options.onSnapshot(snapshot);
      }
    } catch {
      this.setStatus('offline');
    }
  }

  private setStatus(status: NotificationStatus): void {
    if (this.status === status) return;
    this.status = status;
    this.options.onStatus(status);
  }
}
