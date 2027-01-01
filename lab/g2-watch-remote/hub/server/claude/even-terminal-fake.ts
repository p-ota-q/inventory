import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { FetchFn } from '../fetch-text.ts';

/**
 * テストのための、版ごとの Even Terminal の偽物（テストからだけ使う）。
 *
 * 振る舞いは、パッケージの中身と、0.20.2 を試し用の HOME フォルダーで動かした答えに合わせた
 * （README の「Even Terminal の版」）。新しい版を確かめたら、ここに版を足し、違いをまねる。
 * リモコンが使う呼び出し（状態・イベント・承認・質問・中断・指示）と、置き場（記録と設定）だけをまねる
 */

export type FakeVersion = '0.10.5' | '0.20.2';

interface FakeSession {
  state: 'idle' | 'busy' | 'awaiting';
  messages: Record<string, unknown>[];
  nextId: number;
  /** いま答えを待っているもの */
  pending: Record<string, unknown> | null;
}

export interface FakeOptions {
  version: FakeVersion;
  token?: string;
  port?: number;
  pid?: number;
  /** 0.20 の既定の provider（保存した provider がないときは codex） */
  defaultProvider?: string;
}

const AUTH_ERROR = { error: { code: 'auth_failed', message: 'Unauthorized' } };
const PROVIDERS_020 = ['codex', 'claude', 'hermes', 'opencode', 'pi', 'cursor-desktop', 'openclaw', 'antigravity', 'grok'];

export class FakeEvenTerminal {
  readonly version: FakeVersion;
  token: string;
  readonly port: number;
  readonly pid: number;
  defaultProvider: string;
  /** Claude のセッション（provider が claude のものだけ） */
  readonly sessions = new Map<string, FakeSession>();
  /** 届いた答え */
  readonly answers: { path: string; body: Record<string, unknown> }[] = [];
  private requestCount = 0;

  constructor(options: FakeOptions) {
    this.version = options.version;
    this.token = options.token ?? `token-${options.version}`;
    this.port = options.port ?? 3456;
    this.pid = options.pid ?? 4242;
    this.defaultProvider = options.defaultProvider ?? (options.version === '0.10.5' ? 'claude' : 'codex');
  }

  get baseUrl(): string {
    return `http://127.0.0.1:${this.port}`;
  }

  private get v020(): boolean {
    return this.version === '0.20.2';
  }

  /** その版が書く、動いている間の記録と設定を dir（~/.even-terminal の代わり）に書く */
  writeLayout(dir: string, options: { running?: boolean; startedAt?: number } = {}): void {
    mkdirSync(dir, { recursive: true });
    const running = options.running ?? true;
    const startedAt = options.startedAt ?? 1_000;
    if (this.v020) {
      writeFileSync(join(dir, 'config.json'), JSON.stringify({ version: 2, host: '127.0.0.1', port: this.port, provider: this.defaultProvider }));
      writeFileSync(join(dir, 'token'), `${this.token}\n`);
      if (running) {
        mkdirSync(join(dir, 'services'), { recursive: true });
        const record = { pid: this.pid, url: this.baseUrl, cwd: 'C:\\dev', startedAt, providers: ['claude'], token: this.token };
        writeFileSync(join(dir, 'services', `${this.pid}-0f0f0f0f-1111-4222-8333-444444444444.json`), JSON.stringify(record));
      }
    } else {
      writeFileSync(join(dir, 'config.json'), JSON.stringify({ version: 1, provider: 'claude', network: { mode: 'lan' }, port: this.port, token: this.token }));
      if (running) {
        mkdirSync(join(dir, 'instances'), { recursive: true });
        const record = { pid: this.pid, platform: 'win32', startedAt, port: this.port, token: this.token, cwd: 'C:\\dev', codexAppServerPort: 3457 };
        writeFileSync(join(dir, 'instances', `${this.pid}.json`), JSON.stringify(record));
      }
    }
  }

  private session(id: string): FakeSession {
    let session = this.sessions.get(id);
    if (!session) {
      session = { state: 'idle', messages: [], nextId: 1, pending: null };
      this.sessions.set(id, session);
    }
    return session;
  }

  private publish(session: FakeSession, message: Record<string, unknown>): Record<string, unknown> {
    const stored = { ...message, id: session.nextId++ };
    session.messages.push(stored);
    return stored;
  }

  /** Even Terminal が受け持つセッションを作る（待ち） */
  addSession(id: string): void {
    this.session(id);
  }

  /** 承認を待たせる。前の待ちがあれば、先に終わらせる（期限切れで「許可しない」になったことにする） */
  askPermission(id: string, toolUseId: string, options = ['allow', 'allowAlways', 'deny']): void {
    const session = this.session(id);
    if (session.pending?.type === 'permission_request') this.resolve(session, 'denied');
    session.state = 'awaiting';
    const requestId = this.v020 ? `req-${++this.requestCount}` : undefined;
    session.pending = this.publish(session, {
      type: 'permission_request',
      ...(requestId ? { requestId } : {}),
      toolUseId,
      toolName: 'Bash',
      description: 'Bash git push',
      detail: 'git push origin main',
      options: options.map((key) => ({ key, text: key })),
    });
  }

  askQuestion(id: string, toolUseId: string): void {
    const session = this.session(id);
    session.state = 'awaiting';
    const requestId = this.v020 ? `req-${++this.requestCount}` : undefined;
    session.pending = this.publish(session, {
      type: 'user_question',
      ...(requestId ? { requestId } : {}),
      toolUseId,
      questions: [{ question: 'どちら？', header: '方式', multiSelect: false, options: [{ label: 'A', description: '' }] }],
    });
  }

  /** 作業を終わらせる */
  finish(id: string, text = '終わりました'): void {
    const session = this.session(id);
    session.pending = null;
    this.publish(session, { type: 'result', success: true, text, sessionId: id, provider: 'claude', durationMs: 1200 });
    this.publish(session, { type: 'status', state: 'idle' });
    session.state = 'idle';
  }

  private resolve(session: FakeSession, decision: string): void {
    const pending = session.pending;
    if (!pending) return;
    session.pending = null;
    session.state = 'busy';
    if (pending.type === 'permission_request') {
      this.publish(session, { type: 'permission_result', ...(pending.requestId ? { requestId: pending.requestId } : {}), decision });
    } else {
      this.publish(session, { type: 'question_answer', ...(pending.requestId ? { requestId: pending.requestId } : {}), answers: {} });
    }
  }

  private providerError(name: string): { status: number; body: unknown } {
    return this.v020
      ? { status: 400, body: { error: `Supported providers: ${PROVIDERS_020.join(', ')}` } }
      : { status: 400, body: { error: `Unsupported provider "${name}". Supported providers: claude, claude-sync, codex` } };
  }

  /** provider を選ぶ（付けなければ既定） */
  private provider(name: unknown): { name: string } | { status: number; body: unknown } {
    const selected = typeof name === 'string' ? name : this.defaultProvider;
    const known = this.v020 ? PROVIDERS_020 : ['claude', 'claude-sync', 'codex'];
    if (!known.includes(selected)) return this.providerError(selected);
    return { name: selected === 'claude-sync' ? 'claude' : selected };
  }

  private handle(method: string, url: URL, headers: Headers, body: Record<string, unknown>): { status: number; body: unknown } {
    const path = url.pathname;
    if (path === '/health' || path === '/') {
      return this.v020 ? { status: 200, body: { status: 'ok' } } : { status: 404, body: null };
    }
    if (!path.startsWith('/api/')) return { status: 404, body: null };
    if (headers.get('authorization') !== `Bearer ${this.token}`) return { status: 401, body: AUTH_ERROR };

    if (path === '/api/providers') {
      if (!this.v020) return { status: 404, body: null };
      return { status: 200, body: { providers: [{ id: 'claude', displayName: 'Claude' }], extra: { expose: 'off' }, preferredProvider: this.defaultProvider } };
    }

    const chosen = this.provider(method === 'GET' ? (url.searchParams.get('provider') ?? undefined) : body.provider);
    if (!('name' in chosen)) return chosen;
    const id = String((method === 'GET' ? url.searchParams.get('sessionId') : body.sessionId) ?? '');
    const session = chosen.name === 'claude' ? this.sessions.get(id) : undefined;
    const notFound = this.v020 ? 'Session not found in this server process' : 'Session not found';

    if (method === 'GET' && path === '/api/status') {
      if (!session) return { status: 404, body: { error: notFound } };
      return { status: 200, body: { state: session.state, provider: chosen.name, sessionId: id } };
    }
    if (method === 'GET' && path === '/api/messages') {
      const after = Number(url.searchParams.get('after')) || 0;
      if (!session) return this.v020 ? { status: 404, body: { error: notFound } } : { status: 200, body: { messages: [], state: 'idle', sessionId: id, provider: chosen.name } };
      return { status: 200, body: { messages: session.messages.filter((m) => Number(m.id) > after), state: session.state, provider: chosen.name, sessionId: id } };
    }
    if (method !== 'POST') return { status: 404, body: null };

    if (path === '/api/permission-response' || path === '/api/question-response') {
      const kind = path === '/api/permission-response' ? 'permission_request' : 'user_question';
      if (!session && this.v020) return { status: 404, body: { error: 'Claude session not loaded' } };
      const pending = session?.pending?.type === kind ? session.pending : null;
      if (this.v020) {
        if (!pending || (body.requestId !== undefined && body.requestId !== pending.requestId)) {
          return { status: 409, body: { error: 'No matching pending Claude request' } };
        }
      }
      if (kind === 'permission_request') {
        const offered = ((pending?.options as { key: string }[] | undefined) ?? []).some((option) => option.key === body.decision);
        if (!pending || !offered) {
          return this.v020
            ? { status: 400, body: { error: 'Unknown permission choice' } }
            : { status: 400, body: { error: 'Permission decision was not offered or no permission request is pending' } };
        }
        this.answers.push({ path, body });
        this.resolve(session!, body.decision === 'deny' ? 'denied' : body.decision === 'allowAlways' ? 'always' : 'allowed');
      } else {
        if (!pending) return { status: 400, body: { error: 'No question is pending' } };
        this.answers.push({ path, body });
        this.resolve(session!, 'answered');
      }
      return { status: 200, body: { ok: true } };
    }
    if (path === '/api/interrupt') {
      if (!session && this.v020) return { status: 404, body: { error: 'Claude session not loaded' } };
      this.answers.push({ path, body });
      return { status: 200, body: { ok: true } };
    }
    if (path === '/api/prompt') {
      if (!session) return { status: 404, body: { error: 'Claude session not found' } };
      this.answers.push({ path, body });
      return { status: 202, body: { ok: true, sessionId: id, provider: chosen.name } };
    }
    return { status: 404, body: null };
  }

  /** fetch の代わり（このポートへの呼び出しだけを受ける。ほかはつながらない） */
  readonly fetch: FetchFn = async (input, init) => {
    const url = new URL(String(input));
    if (url.origin !== this.baseUrl) throw new TypeError('fetch failed (ECONNREFUSED)');
    const method = init?.method ?? 'GET';
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
    const result = this.handle(method, url, new Headers(init?.headers), body);
    return result.body === null
      ? new Response('Not Found', { status: result.status })
      : new Response(JSON.stringify(result.body), { status: result.status, headers: { 'Content-Type': 'application/json' } });
  };
}
