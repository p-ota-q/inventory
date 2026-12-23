import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { FetchFn } from '../fetch-text.ts';
import { ApiError } from '../http.ts';

/**
 * PC で動いている Even Terminal（@evenrealities/even-terminal）に、承認・質問への答え・中断を頼む。
 *
 * - つなぐのは PC の中（127.0.0.1）だけ。Even Terminal は --tailscale でも 127.0.0.1 で待ち受けている
 * - Even Terminal の合言葉は、その設定ファイル（~/.even-terminal/config.json）から読み、PC の外には出さない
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
 * （@evenrealities/even-terminal 0.10.5 の dist/claude/session.js）
 */
export const PERMISSION_TIMEOUT_MS = 60_000;
export const QUESTION_TIMEOUT_MS = 120_000;

interface PendingBase {
  /** Even Terminal のイベントの番号 */
  messageId: number;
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

const DEFAULT_PORT = 3456;

/** 設定の中から合言葉を探す（一番上か、1 つ下の階層の `token`） */
function findToken(config: Record<string, unknown>): string | null {
  if (typeof config.token === 'string' && config.token) return config.token;
  for (const value of Object.values(config)) {
    if (value && typeof value === 'object' && typeof (value as Record<string, unknown>).token === 'string') {
      return (value as Record<string, string>).token || null;
    }
  }
  return null;
}

/** Even Terminal のつなぎ先と合言葉（環境変数 G2_ET_URL・G2_ET_TOKEN で上書きできる） */
export function loadEvenTerminalConfig(): EvenTerminalConfig {
  let config: Record<string, unknown> = {};
  try {
    config = JSON.parse(readFileSync(join(homedir(), '.even-terminal', 'config.json'), 'utf8')) as Record<string, unknown>;
  } catch {
    // 設定がなければ、決まりのつなぎ先で、合言葉なし
  }
  const port = typeof config.port === 'number' ? config.port : Number(config.port) || DEFAULT_PORT;
  return {
    baseUrl: process.env.G2_ET_URL ?? `http://127.0.0.1:${port}`,
    token: process.env.G2_ET_TOKEN ?? findToken(config),
  };
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function parseQuestions(raw: unknown): Question[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const q = (item ?? {}) as Record<string, unknown>;
    const options = Array.isArray(q.options) ? q.options : [];
    return {
      question: str(q.question),
      header: str(q.header),
      multiSelect: q.multiSelect === true,
      options: options.map((option) => {
        const o = (option ?? {}) as Record<string, unknown>;
        return { label: str(o.label), description: str(o.description) };
      }),
    };
  });
}

/**
 * Even Terminal のイベントの並びから、いま答えを待っているもの（承認・質問）を探す。
 * 待ちが終わった印（結果・答え・待ち・最後の結果）があれば、待っていない
 */
export function pendingFrom(messages: readonly Record<string, unknown>[]): PendingAction | null {
  let permission: PendingAction | null = null;
  let question: PendingAction | null = null;
  for (const message of messages) {
    switch (message.type) {
      case 'permission_request': {
        const options = Array.isArray(message.options) ? message.options : [];
        permission = {
          kind: 'permission',
          messageId: Number(message.id) || 0,
          toolUseId: str(message.toolUseId),
          requestedAt: null,
          expiresAt: null,
          toolName: str(message.toolName),
          description: str(message.description),
          detail: str(message.detail),
          options: options.map((option) => {
            const o = (option ?? {}) as Record<string, unknown>;
            return { key: str(o.key), text: str(o.text) };
          }),
        };
        break;
      }
      case 'permission_result':
        permission = null;
        break;
      case 'user_question':
        question = {
          kind: 'question',
          messageId: Number(message.id) || 0,
          toolUseId: str(message.toolUseId),
          requestedAt: null,
          expiresAt: null,
          questions: parseQuestions(message.questions),
        };
        break;
      case 'question_answer':
        question = null;
        break;
      case 'result':
        permission = null;
        question = null;
        break;
      case 'status':
        if (message.state === 'idle') {
          permission = null;
          question = null;
        }
        break;
    }
  }
  return permission ?? question;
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

/** イベントの並びから、最後の作業の終わりを探す。まだ一度も終わっていなければ null */
export function lastResultFrom(messages: readonly Record<string, unknown>[]): TurnResult | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i];
    if (message.type !== 'result') continue;
    return {
      messageId: Number(message.id) || 0,
      success: message.success === true,
      text: str(message.text),
      durationMs: Number(message.durationMs) || 0,
    };
  }
  return null;
}

/** 待ち始めた時刻を [requestedAt] に入れ、期限を計算する */
export function withDeadline(pending: PendingAction, requestedAt: number): PendingAction {
  const timeout = pending.kind === 'permission' ? PERMISSION_TIMEOUT_MS : QUESTION_TIMEOUT_MS;
  return { ...pending, requestedAt, expiresAt: requestedAt + timeout };
}

export class EvenTerminalClient {
  /** 承認・質問を最初に見た時刻（セッションとイベントの番号ごと） */
  private readonly firstSeen = new Map<string, number>();

  constructor(
    private readonly config: () => EvenTerminalConfig = loadEvenTerminalConfig,
    private readonly fetchFn: FetchFn = fetch,
    private readonly now: () => number = Date.now,
  ) {}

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

  private async call(path: string, init: { method?: string; body?: unknown } = {}): Promise<Response | null> {
    const { baseUrl, token } = this.config();
    if (!token) return null;
    try {
      return await this.fetchFn(`${baseUrl}/api${path}`, {
        method: init.method ?? 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
        signal: AbortSignal.timeout(5_000),
      });
    } catch {
      return null;
    }
  }

  /** セッションのいまの状態（Even Terminal に届かなければ、つながっていない印を返す） */
  async live(sessionId: string): Promise<LiveState> {
    const status = await this.call(`/status?sessionId=${encodeURIComponent(sessionId)}`);
    if (!status || status.status === 401) return DISCONNECTED;
    if (status.status === 404) return { connected: true, managed: false, state: 'idle', pending: null };
    if (!status.ok) return DISCONNECTED;
    const { state } = (await status.json()) as { state?: string };
    const messages = await this.call(`/messages?sessionId=${encodeURIComponent(sessionId)}&after=0`);
    let pending: PendingAction | null = null;
    if (messages?.ok) {
      const body = (await messages.json()) as { messages?: Record<string, unknown>[] };
      pending = state === 'idle' ? null : pendingFrom(body.messages ?? []);
      if (pending) pending = withDeadline(pending, this.seen(sessionId, pending));
    }
    return { connected: true, managed: true, state: state ?? 'unknown', pending };
  }

  /** セッションの最後の作業の終わり（Even Terminal に届かない・まだ終わっていなければ null） */
  async lastResult(sessionId: string): Promise<TurnResult | null> {
    const messages = await this.call(`/messages?sessionId=${encodeURIComponent(sessionId)}&after=0`);
    if (!messages?.ok) return null;
    const body = (await messages.json()) as { messages?: Record<string, unknown>[] };
    return lastResultFrom(body.messages ?? []);
  }

  private async post(path: string, body: unknown): Promise<{ ok: true }> {
    const response = await this.call(path, { method: 'POST', body });
    if (!response) throw new ApiError(502, 'Even Terminal につながりません');
    if (!response.ok) {
      const detail = ((await response.json().catch(() => ({}))) as { error?: unknown }).error;
      throw new ApiError(response.status === 404 ? 404 : 409, typeof detail === 'string' ? detail : `HTTP ${response.status}`);
    }
    return { ok: true };
  }

  async respondPermission(sessionId: string, decision: string): Promise<{ ok: true }> {
    if (!['allow', 'allowAlways', 'deny'].includes(decision)) throw new ApiError(400, 'decision');
    return this.post('/permission-response', { sessionId, decision });
  }

  respondQuestion(sessionId: string, answer: string): Promise<{ ok: true }> {
    return this.post('/question-response', { sessionId, answer });
  }

  interrupt(sessionId: string): Promise<{ ok: true }> {
    return this.post('/interrupt', { sessionId });
  }

  /**
   * 指示を送る。`even-terminal claude` のターミナルのセッションなら、その画面に入力する。
   * 作業中なら、Even Terminal が順番待ちにして、いまの作業が終わってから渡す
   */
  prompt(sessionId: string, text: string): Promise<{ ok: true }> {
    return this.post('/prompt', { sessionId, text });
  }
}
