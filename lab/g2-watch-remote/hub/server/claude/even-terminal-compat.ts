import { readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { PendingAction, Question, TurnResult } from './even-terminal.ts';

/**
 * Even Terminal（@evenrealities/even-terminal）の版ごとの違いを、このファイルに閉じ込める。
 * ほかのファイルは、ここの関数だけを使い、版の番号で分けない。
 * 新しい版で何かが変わったら、ここと even-terminal-compat.test.ts の「版ごとの偽物」を直す。
 *
 * 確かめた版は TESTED_VERSIONS。パッケージの中身と、0.20.2 を試し用の HOME フォルダーで動かした答えで確かめた
 * （README の「Even Terminal の版」）。
 *
 * | 違い | 0.10 | 0.20 | ここでの扱い |
 * |---|---|---|---|
 * | 動いている間の記録 | instances/<PID>.json（port・token） | services/<PID>-<id>.json（url・token・providers） | 両方を探し、動いているものを使う |
 * | 保存した合言葉 | config.json の token | config.json の隣の token | 記録がないときだけ読む |
 * | 既定の provider | claude | 保存したもの、なければ codex | いつも provider=claude を付ける |
 * | /health | ない（404） | {"status":"ok"} | 確かめ（even-terminal-check.ts）でだけ使う |
 * | 承認・質問の答え | sessionId で、いま待っているものに答える | requestId も付けられる（違えば 409） | 待ちに requestId があれば付ける |
 * | 受け持っていないセッションの /api/messages | 200（空） | 404 | どちらも「受け持っていない」 |
 * | エラーの中身 | {"error":"..."} | 文字列か {"error":{"code","message"}} | どちらも読む |
 */

/** 確かめた版（この表にない系列の版は、確かめで「未確認」と出す） */
export const TESTED_VERSIONS = ['0.10.5', '0.20.2'] as const;

/** PC 側の API が使う provider。0.20 は既定が codex になったので、いつも明示する */
export const PROVIDER = 'claude';

/** Even Terminal の決まりの番号（どの版も同じ） */
export const DEFAULT_PORT = 3456;

/** つなぎ先がどこから分かったか */
export type EndpointSource = 'env' | 'running' | 'saved' | 'default';

/** 記録や設定の形から分かった版の系列 */
export type Layout = '0.10' | '0.20';

export interface EvenTerminalEndpoint {
  baseUrl: string;
  token: string | null;
  source: EndpointSource;
  layout: Layout | null;
  /** その Even Terminal で使える provider（0.20 の記録にだけある。なければ null） */
  providers: string[] | null;
  /** 動いている Even Terminal の数（2 つ以上なら、新しく起動した方を使う） */
  running: number;
}

/** Even Terminal が設定と記録を置くフォルダ（どの版も、ホームの下の .even-terminal） */
export function evenTerminalDir(): string {
  return join(homedir(), '.even-terminal');
}

interface RunningRecord {
  pid: number;
  baseUrl: string;
  token: string;
  startedAt: number;
  providers: string[] | null;
  layout: Layout;
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function positiveInteger(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : null;
}

function port(value: unknown): number | null {
  const n = positiveInteger(typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value);
  return n !== null && n <= 65535 ? n : null;
}

/**
 * PC の中（ループバック）の http の URL だけを受け付ける。合言葉を PC の外へ送らないため。
 * 0.20.2 は --tailscale でも 127.0.0.1 でも待ち受け、記録には 127.0.0.1 の URL を書く。
 * Even Terminal 自身も、ループバックでない記録は読まない（`even-terminal claude` のつなぎ先探し）
 */
function loopbackOrigin(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' && ['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname) ? url.origin : null;
  } catch {
    return null;
  }
}

/** 0.20 の動いている間の記録（services/<PID>-<id>.json） */
export function parseServiceRecord(value: unknown): RunningRecord | null {
  const data = record(value);
  const pid = positiveInteger(data?.pid);
  const baseUrl = loopbackOrigin(data?.url);
  const providers = data?.providers;
  if (!data || pid === null || !baseUrl || typeof data.token !== 'string' || !data.token) return null;
  if (!Array.isArray(providers) || !providers.every((name) => typeof name === 'string')) return null;
  return { pid, baseUrl, token: data.token, startedAt: Number(data.startedAt) || 0, providers, layout: '0.20' };
}

/** 0.10 の動いている間の記録（instances/<PID>.json） */
export function parseInstanceRecord(value: unknown): RunningRecord | null {
  const data = record(value);
  const pid = positiveInteger(data?.pid);
  const listen = port(data?.port);
  if (!data || pid === null || listen === null || typeof data.token !== 'string' || !data.token) return null;
  return {
    pid,
    baseUrl: `http://127.0.0.1:${listen}`,
    token: data.token,
    startedAt: Number(data.startedAt) || 0,
    providers: null,
    layout: '0.10',
  };
}

function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return undefined;
  }
}

function readText(path: string): string | null {
  try {
    return readFileSync(path, 'utf8').trim() || null;
  } catch {
    return null;
  }
}

function listJson(dir: string): string[] {
  try {
    return readdirSync(dir)
      .filter((name) => name.endsWith('.json'))
      .map((name) => join(dir, name));
  } catch {
    return [];
  }
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // 権限がなくて調べられないときは、動いているとみなす
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/**
 * 動いている Even Terminal の記録（新しく起動した順）。
 * 強制終了すると記録のファイルが残るので、プロセスが生きているものだけを数える
 */
export function runningRecords(dir: string, alive: (pid: number) => boolean = isAlive): RunningRecord[] {
  const records = [
    ...listJson(join(dir, 'services')).map((path) => parseServiceRecord(readJson(path))),
    ...listJson(join(dir, 'instances')).map((path) => parseInstanceRecord(readJson(path))),
  ];
  return records
    .filter((item): item is RunningRecord => item !== null && alive(item.pid))
    .sort((a, b) => b.startedAt - a.startedAt);
}

/** 保存した設定から、つなぎ先と合言葉を読む（Even Terminal が動いていない・記録が書けなかったとき） */
function savedEndpoint(dir: string): { baseUrl: string; token: string | null; layout: Layout | null } | null {
  const config = record(readJson(join(dir, 'config.json')));
  if (!config) return null;
  const baseUrl = `http://127.0.0.1:${port(config.port) ?? DEFAULT_PORT}`;
  // 0.10: 設定の中。0.20: 設定の隣のファイル（0.20 は、初めて起動したときに移す）
  if (typeof config.token === 'string' && config.token) return { baseUrl, token: config.token, layout: '0.10' };
  return { baseUrl, token: readText(join(dir, 'token')), layout: config.version === 2 ? '0.20' : null };
}

export interface LocateOptions {
  dir?: string;
  env?: Record<string, string | undefined>;
  alive?: (pid: number) => boolean;
}

/**
 * 動いている Even Terminal のつなぎ先と合言葉を探す。
 *
 * 1. 環境変数 G2_ET_URL・G2_ET_TOKEN（両方あれば、ほかは読まない）
 * 2. 動いている間の記録（0.20 の services、0.10 の instances）。claude を使えるものを先に、新しいものを使う。
 *    G2_ET_PORT（なければ Even Terminal と同じ EVEN_TERMINAL_PORT）があれば、その番号のものだけ
 * 3. 保存した設定（0.10 は config.json の中、0.20 は隣の token）
 * 4. 決まりの番号で、合言葉なし
 */
export function locateEvenTerminal(options: LocateOptions = {}): EvenTerminalEndpoint {
  const env = options.env ?? process.env;
  const envUrl = env.G2_ET_URL || undefined;
  const envToken = env.G2_ET_TOKEN || undefined;
  if (envUrl && envToken) {
    return { baseUrl: envUrl, token: envToken, source: 'env', layout: null, providers: null, running: 0 };
  }
  const dir = options.dir ?? evenTerminalDir();
  const wanted = port(env.G2_ET_PORT ?? env.EVEN_TERMINAL_PORT);
  const records = runningRecords(dir, options.alive).filter((item) => wanted === null || Number(new URL(item.baseUrl).port) === wanted);
  const chosen = records.find((item) => item.providers === null || item.providers.includes(PROVIDER)) ?? records[0];
  let found: EvenTerminalEndpoint;
  if (chosen) {
    found = { baseUrl: chosen.baseUrl, token: chosen.token, source: 'running', layout: chosen.layout, providers: chosen.providers, running: records.length };
  } else {
    const saved = savedEndpoint(dir);
    const usable = saved && (wanted === null || Number(new URL(saved.baseUrl).port) === wanted) ? saved : null;
    found = usable
      ? { ...usable, source: 'saved', providers: null, running: 0 }
      : { baseUrl: `http://127.0.0.1:${wanted ?? DEFAULT_PORT}`, token: null, source: 'default', layout: null, providers: null, running: 0 };
  }
  if (!envUrl && !envToken) return found;
  return { ...found, baseUrl: envUrl ?? found.baseUrl, token: envToken ?? found.token, source: 'env' };
}

// ── 呼び出しの形 ─────────────────────────────────────

/** GET の道に provider を付ける */
export function withProvider(path: string): string {
  return `${path}${path.includes('?') ? '&' : '?'}provider=${PROVIDER}`;
}

export type RequestId = string | number;

function requestIdOf(value: unknown): RequestId | null {
  if (typeof value === 'string') return value || null;
  return typeof value === 'number' && Number.isSafeInteger(value) ? value : null;
}

/** POST の中身。provider を付け、答える待ちの requestId が分かっていれば付ける（0.10 は読まずに捨てる） */
export function requestBody(fields: Record<string, unknown>, requestId: RequestId | null = null): Record<string, unknown> {
  return { ...fields, provider: PROVIDER, ...(requestId === null ? {} : { requestId }) };
}

/** エラーの答えの説明（0.10 は文字列、0.20 は文字列か code と message の組） */
export function errorMessage(body: unknown): string | null {
  const error = record(body)?.error;
  if (typeof error === 'string') return error;
  const message = record(error)?.message;
  return typeof message === 'string' ? message : null;
}

/** エラーの答えの code（0.20 の、合言葉の誤り auth_failed など） */
export function errorCode(body: unknown): string | null {
  const code = record(record(body)?.error)?.code;
  return typeof code === 'string' ? code : null;
}

export interface StatusView {
  state: string;
  /**
   * 読めるが書けない（0.20。つながりの切れたセッションなど）。
   * 0.20.2 では、Claude のセッションにこの印は付かない（付けるのはほかの provider だけ）
   */
  readOnly: boolean;
}

/** /api/status・/api/messages の状態 */
export function statusFrom(body: unknown): StatusView {
  const data = record(body);
  return { state: typeof data?.state === 'string' ? data.state : 'unknown', readOnly: data?.readOnly === true };
}

// ── イベントの形 ─────────────────────────────────────

function str(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function parseQuestions(raw: unknown): Question[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const q = record(item) ?? {};
    const options = Array.isArray(q.options) ? q.options : [];
    return {
      question: str(q.question),
      header: str(q.header),
      multiSelect: q.multiSelect === true,
      options: options.map((option) => {
        const o = record(option) ?? {};
        return { label: str(o.label), description: str(o.description) };
      }),
    };
  });
}

/** 答えが、その待ちへのものか（requestId がどちらかにないとき＝0.10 は、待ちへの答えとみなす） */
function answers(pending: PendingAction | null, message: Record<string, unknown>): boolean {
  const id = requestIdOf(message.requestId);
  return pending !== null && (id === null || pending.requestId == null || id === pending.requestId);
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
          requestId: requestIdOf(message.requestId),
          toolUseId: str(message.toolUseId),
          requestedAt: null,
          expiresAt: null,
          toolName: str(message.toolName),
          description: str(message.description),
          detail: str(message.detail),
          options: options.map((option) => {
            const o = record(option) ?? {};
            return { key: str(o.key), text: str(o.text) };
          }),
        };
        break;
      }
      case 'permission_result':
        if (answers(permission, message)) permission = null;
        break;
      case 'user_question':
        question = {
          kind: 'question',
          messageId: Number(message.id) || 0,
          requestId: requestIdOf(message.requestId),
          toolUseId: str(message.toolUseId),
          requestedAt: null,
          expiresAt: null,
          questions: parseQuestions(message.questions),
        };
        break;
      case 'question_answer':
        if (answers(question, message)) question = null;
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

// ── 版 ─────────────────────────────────────

/** 版の系列（0.20.2 → 0.20）。読めなければ null */
export function versionLine(version: string): string | null {
  const match = /^(\d+)\.(\d+)\.\d+/.exec(version.trim());
  return match ? `${match[1]}.${match[2]}` : null;
}

/** 確かめた版と同じ系列か */
export function isTestedVersion(version: string): boolean {
  const line = versionLine(version);
  return line !== null && TESTED_VERSIONS.some((tested) => versionLine(tested) === line);
}
