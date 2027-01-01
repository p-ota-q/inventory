import type { FetchFn } from '../fetch-text.ts';
import { ApiError } from '../http.ts';
import {
  DEFAULT_PORT,
  errorMessage,
  lastResultFrom,
  locateEvenTerminal,
  pendingFrom,
  requestBody,
  statusFrom,
  withProvider,
  type EvenTerminalEndpoint,
} from './even-terminal-compat.ts';

export { lastResultFrom, pendingFrom } from './even-terminal-compat.ts';

/**
 * PC で動いている Even Terminal（@evenrealities/even-terminal）に、承認・質問への答え・中断を頼む。
 *
 * - つなぐのは PC の中（127.0.0.1）だけ。Even Terminal は --tailscale でも 127.0.0.1 で待ち受けている
 * - つなぎ先と合言葉は、Even Terminal が動いている間に書く記録から読み、PC の外には出さない。
 *   版ごとの置き場や呼び出しの違いは even-terminal-compat.ts に閉じ込めてある
 * - 操作できるのは、Even Terminal が持っているセッションだけ（G2 の Terminal Mode で始めたもの、
 *   または PC で `even-terminal claude` として始めたもの）。それ以外は読むだけ
 */

export interface EvenTerminalConfig {
  baseUrl: string;
  token: string | null;
}

export interface PermissionOption {
  key: string;
  text: string;
}

export interface QuestionOption {
  label: string;
  description: string;
}

export interface Question {
  question: string;
  header: string;
  multiSelect: boolean;
  options: QuestionOption[];
}

/**
 * Even Terminal が答えを待つ時間。過ぎると、承認は「許可しない」、質問は「スキップ」になる
 * （0.10.5・0.20.2 とも。Even Terminal が Claude Code を動かしているセッションのとき。
 * `even-terminal claude` の端末のセッションは、Claude Code の端末の決まりに従い、この時間では切れない）
 */
export const PERMISSION_TIMEOUT_MS = 60_000;
export const QUESTION_TIMEOUT_MS = 120_000;

interface PendingBase {
  /** Even Terminal のイベントの番号 */
  messageId: number;
  /** Even Terminal の待ちの番号（0.20 から。答えるときに付けると、違う待ちに答えない。0.10 は null） */
  requestId?: string | number | null;
  /** Claude Code のツールの呼び出しの id（会話の記録と突き合わせる） */
  toolUseId: string;
  /** 待ち始めた時刻（分かる範囲で。会話の記録の時刻、なければ PC 側の API が最初に見た時刻） */
  requestedAt: number | null;
  /** この時刻を過ぎると、Even Terminal が自動で答える */
  expiresAt: number | null;
}

export type PendingAction =
  | (PendingBase & {
      kind: 'permission';
      toolName: string;
      description: string;
      detail: string;
      options: PermissionOption[];
      /** ツールに渡す値の全体（Bash のコマンド、Edit の差分など）。会話の記録から取る */
      input?: string;
    })
  | (PendingBase & { kind: 'question'; questions: Question[] });

export interface LiveState {
  /** Even Terminal につながったか（止まっている・合言葉がないときは false） */
  connected: boolean;
  /** Even Terminal がこのセッションを持っているか（持っていなければ、読むだけ） */
  managed: boolean;
  /** idle: 待ち、busy: 作業中、awaiting: 承認・質問の答えを待っている */
  state: string;
  pending: PendingAction | null;
}

export const DISCONNECTED: LiveState = { connected: false, managed: false, state: 'unknown', pending: null };

/** Even Terminal とのつながりのようす（つながっていないときは、その理由） */
export interface EvenTerminalHealth {
  connected: boolean;
  problem: string | null;
}

/** 作業の 1 回分の終わり（Even Terminal の `result` のイベント） */
export interface TurnResult {
  /** Even Terminal のイベントの番号（Even Terminal を起動し直すと、1 から数え直す） */
  messageId: number;
  /** 最後まで終わったか（中断・エラーなら false） */
  success: boolean;
  /** 終わったときの Claude の返事（中断・エラーなら、その理由） */
  text: string;
  /** かかった時間（ミリ秒）。起動し直したあとも、ほかの回と見分けるのに使う */
  durationMs: number;
}

/** 待ち始めた時刻を [requestedAt] に入れ、期限を計算する */
export function withDeadline(pending: PendingAction, requestedAt: number): PendingAction {
  const timeout = pending.kind === 'permission' ? PERMISSION_TIMEOUT_MS : QUESTION_TIMEOUT_MS;
  return { ...pending, requestedAt, expiresAt: requestedAt + timeout };
}

/**
 * つなぎ先を少しの間だけ覚えておく（問い合わせのたびにフォルダを読まない）。
 * つながらない・合言葉が違うときは、すぐに探し直す（Even Terminal を起動し直すと、番号や合言葉が変わることがある）
 */
export class EvenTerminalLocator {
  private cached: { endpoint: EvenTerminalEndpoint; at: number } | null = null;

  constructor(
    private readonly locate: () => EvenTerminalEndpoint = () => locateEvenTerminal(),
    private readonly now: () => number = Date.now,
    private readonly ttlMs = 5_000,
  ) {}

  get(): EvenTerminalEndpoint {
    const at = this.now();
    if (!this.cached || at - this.cached.at > this.ttlMs) this.cached = { endpoint: this.locate(), at };
    return this.cached.endpoint;
  }

  invalidate(): void {
    this.cached = null;
  }
}

const DECISIONS = ['allow', 'allowAlways', 'deny'];

export class EvenTerminalClient {
  /** 承認・質問を最初に見た時刻（セッションとイベントの番号ごと） */
  private readonly firstSeen = new Map<string, number>();
  private readonly locator: { get(): EvenTerminalConfig; invalidate(): void };
  private health: EvenTerminalHealth = { connected: false, problem: null };
  /** いちばん最近の呼び出しが届かなかった理由 */
  /** つながった・切れたときに呼ぶ（PC 側の API の記録に出す） */
  onChange: ((health: EvenTerminalHealth) => void) | null = null;

  constructor(
    config: (() => EvenTerminalConfig) | EvenTerminalLocator = new EvenTerminalLocator(),
    private readonly fetchFn: FetchFn = fetch,
    private readonly now: () => number = Date.now,
  ) {
    this.locator = typeof config === 'function' ? { get: config, invalidate: () => {} } : config;
  }

  /** いまのつなぎ先（合言葉は入れない。開き直しの窓に番号を渡すときに使う） */
  endpointPort(): number {
    return Number(new URL(this.locator.get().baseUrl).port) || DEFAULT_PORT;
  }

  /** いちばん最近の問い合わせで分かった、つながりのようす */
  status(): EvenTerminalHealth {
    return this.health;
  }

  private report(health: EvenTerminalHealth): void {
    const changed = health.connected !== this.health.connected || health.problem !== this.health.problem;
    this.health = health;
    if (changed) this.onChange?.(health);
  }

  private down(problem: string): LiveState {
    this.report({ connected: false, problem });
    return DISCONNECTED;
  }

  private seen(sessionId: string, pending: PendingAction): number {
    const key = `${sessionId}:${pending.messageId}`;
    let at = this.firstSeen.get(key);
    if (at === undefined) {
      at = this.now();
      this.firstSeen.set(key, at);
      // 古いものから捨てる
      if (this.firstSeen.size > 200) this.firstSeen.delete(this.firstSeen.keys().next().value as string);
    }
    return at;
  }

  /** 届かなかったときは、その理由を返す（呼び出しごとに持つ。同時に動くほかの呼び出しと混ざらない） */
  private async call(path: string, init: { method?: string; body?: unknown } = {}): Promise<Response | { failure: string }> {
    const { baseUrl, token } = this.locator.get();
    if (!token) {
      this.locator.invalidate();
      return { failure: 'Even Terminal の合言葉が見つからない' };
    }
    try {
      const response = await this.fetchFn(`${baseUrl}/api${path}`, {
        method: init.method ?? 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
        signal: AbortSignal.timeout(5_000),
      });
      // 合言葉が変わった（上げた・設定し直した）ときは、次の呼び出しで探し直す
      if (response.status === 401) this.locator.invalidate();
      return response;
    } catch {
      this.locator.invalidate();
      return { failure: 'Even Terminal が動いていない' };
    }
  }

  private async messages(sessionId: string): Promise<Record<string, unknown>[] | null> {
    const response = await this.call(withProvider(`/messages?sessionId=${encodeURIComponent(sessionId)}&after=0`));
    if ('failure' in response || !response.ok) return null;
    const body = (await response.json()) as { messages?: Record<string, unknown>[] };
    return Array.isArray(body.messages) ? body.messages : [];
  }

  /** セッションのいまの状態（Even Terminal に届かなければ、つながっていない印を返す） */
  async live(sessionId: string): Promise<LiveState> {
    const status = await this.call(withProvider(`/status?sessionId=${encodeURIComponent(sessionId)}`));
    if ('failure' in status) return this.down(status.failure);
    if (status.status === 401) return this.down('Even Terminal の合言葉が違う');
    // Even Terminal が受け持っていない（読むだけ）
    if (status.status === 404) {
      this.report({ connected: true, problem: null });
      return { connected: true, managed: false, state: 'idle', pending: null };
    }
    if (!status.ok) {
      const detail = errorMessage(await status.json().catch(() => null));
      const problem = `Even Terminal が断った（HTTP ${status.status}${detail ? `: ${detail}` : ''}）`;
      // 400 は問い合わせの形を断った（どのセッションでも同じ）ので、全体のつながりの困りごとにする。
      // ほかの断り（500 など）は、そのセッションだけのこと。全体のつながりは変えない
      if (status.status === 400) return this.down(problem);
      return DISCONNECTED;
    }
    this.report({ connected: true, problem: null });
    const view = statusFrom(await status.json().catch(() => null));
    const messages = await this.messages(sessionId);
    let pending = messages && view.state !== 'idle' && !view.readOnly ? pendingFrom(messages) : null;
    if (pending) pending = withDeadline(pending, this.seen(sessionId, pending));
    return { connected: true, managed: !view.readOnly, state: view.state, pending };
  }

  /** セッションの最後の作業の終わり（Even Terminal に届かない・まだ終わっていなければ null） */
  async lastResult(sessionId: string): Promise<TurnResult | null> {
    const messages = await this.messages(sessionId);
    return messages ? lastResultFrom(messages) : null;
  }

  private async post(path: string, body: Record<string, unknown>): Promise<{ ok: true }> {
    const response = await this.call(path, { method: 'POST', body });
    if ('failure' in response) throw new ApiError(502, response.failure);
    if (!response.ok) {
      const detail = errorMessage(await response.json().catch(() => null));
      if (response.status === 401) throw new ApiError(502, 'Even Terminal の合言葉が違う');
      throw new ApiError(response.status === 404 ? 404 : 409, detail ?? `HTTP ${response.status}`);
    }
    return { ok: true };
  }

  /**
   * 承認に答える。pending（いま待っている承認）を渡すと、その選択肢にない答えは送らず、
   * 0.20 からは待ちの番号（requestId）も付けて、見ていない承認に答えないようにする
   */
  async respondPermission(sessionId: string, decision: string, pending?: PendingAction | null): Promise<{ ok: true }> {
    if (!DECISIONS.includes(decision)) throw new ApiError(400, 'decision');
    if (pending?.kind === 'permission' && pending.options.length > 0 && !pending.options.some((option) => option.key === decision)) {
      throw new ApiError(409, 'いまの承認にない選択肢です');
    }
    return this.post('/permission-response', requestBody({ sessionId, decision }, pending?.requestId));
  }

  respondQuestion(sessionId: string, answer: string, pending?: PendingAction | null): Promise<{ ok: true }> {
    return this.post('/question-response', requestBody({ sessionId, answer }, pending?.requestId));
  }

  interrupt(sessionId: string): Promise<{ ok: true }> {
    return this.post('/interrupt', requestBody({ sessionId }));
  }

  /**
   * 指示を送る。`even-terminal claude` のターミナルのセッションなら、その画面に入力する。
   * 作業中なら、Even Terminal が順番待ちにして、いまの作業が終わってから渡す
   */
  prompt(sessionId: string, text: string): Promise<{ ok: true }> {
    return this.post('/prompt', requestBody({ sessionId, text }));
  }
}
