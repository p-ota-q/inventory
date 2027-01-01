import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cachedVersionNotice, createRouter, PROMPT_MAX_CHARS, type ApiServices } from './api.ts';
import { EvenTerminalClient } from './claude/even-terminal.ts';
import { SessionReopener, type ReopenRequest } from './claude/reopen.ts';
import { ClaudeSessions } from './claude/sessions.ts';
import { DocsService } from './docs.ts';
import { GitHubService } from './github.ts';
import { NewsService } from './news.ts';

const ID = '11111111-1111-4111-8111-111111111111';
const TOOL_AT = Date.parse('2026-12-11T00:00:10Z');

describe('Claude Code の API', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'g2-api-'));
    mkdirSync(join(dir, 'C--dev-app'));
    const lines = [
      { type: 'user', cwd: 'C:\\dev\\app', timestamp: '2026-12-11T00:00:00Z', message: { content: 'push して' } },
      {
        type: 'assistant',
        timestamp: '2026-12-11T00:00:10Z',
        message: { content: [{ type: 'tool_use', id: 'toolu_1', name: 'Bash', input: { command: 'git push origin main', description: 'push' } }] },
      },
    ];
    writeFileSync(join(dir, 'C--dev-app', `${ID}.jsonl`), lines.map((line) => `${JSON.stringify(line)}\n`).join(''));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  /** Even Terminal に届いた POST（道と中身） */
  let posted: { path: string; body: unknown }[];
  /** 開き直しで開いた窓 */
  let launched: ReopenRequest[];

  function services(now: number, status: { code: number; state?: string } = { code: 200, state: 'awaiting' }): ApiServices {
    posted = [];
    launched = [];
    const fetchFn: typeof fetch = async (input, init) => {
      const url = String(input);
      if (init?.method === 'POST') {
        posted.push({ path: new URL(url).pathname, body: JSON.parse(String(init.body)) });
        return Response.json({ ok: true }, { status: url.endsWith('/prompt') ? 202 : 200 });
      }
      if (url.includes('/status')) return Response.json({ state: status.state }, { status: status.code });
      return Response.json({
        state: 'awaiting',
        messages: [
          {
            id: 3,
            type: 'permission_request',
            requestId: 'req-3',
            toolName: 'Bash',
            description: 'Bash push',
            detail: 'git push origin main',
            toolUseId: 'toolu_1',
            options: [{ key: 'allow', text: 'Yes' }, { key: 'deny', text: 'No' }],
          },
        ],
      });
    };
    return {
      news: new NewsService(fetchFn),
      docs: new DocsService(fetchFn),
      github: new GitHubService(async () => null, fetchFn),
      sessions: new ClaudeSessions(dir),
      evenTerminal: new EvenTerminalClient(() => ({ baseUrl: 'http://127.0.0.1:3456', token: 't' }), fetchFn, () => now),
      reopener: new SessionReopener(
        async (request) => {
          launched.push(request);
        },
        async () => new Set(),
        () => now,
      ),
    };
  }

  const get = (router: ReturnType<typeof createRouter>, path: string, query = '') =>
    router.dispatch({ method: 'GET', path, query: new URLSearchParams(query), body: undefined }) as Promise<Record<string, unknown>>;

  it('承認待ちに、会話の記録から中身（コマンド全体）と期限を足す', async () => {
    const router = createRouter(services(TOOL_AT + 5_000));
    const session = (await get(router, `/claude/sessions/${ID}`)) as { live: { pending: Record<string, unknown> } };
    expect(session.live.pending).toMatchObject({
      kind: 'permission',
      input: '（push）\ngit push origin main',
      // 期限は、ツールを呼び出した記録の時刻から 60 秒（最初に見た時刻より前なので、こちらを使う）
      requestedAt: TOOL_AT,
      expiresAt: TOOL_AT + 60_000,
    });
  });

  it('承認・質問は、G2 で見ていたもの（toolUseId）が待っているときだけ送る', async () => {
    const router = createRouter(services(TOOL_AT + 5_000));
    const post = (path: string, body: unknown) => router.dispatch({ method: 'POST', path, query: new URLSearchParams(), body });
    await expect(post(`/claude/sessions/${ID}/permission`, { decision: 'allow', toolUseId: 'toolu_1' })).resolves.toEqual({ ok: true });
    await expect(post(`/claude/sessions/${ID}/permission`, { decision: 'allow', toolUseId: 'toolu_old' })).rejects.toMatchObject({ status: 409 });
    await expect(post(`/claude/sessions/${ID}/question`, { answer: 'skip', toolUseId: 'toolu_1' })).rejects.toMatchObject({ status: 409 });
    // toolUseId がなければ、これまでどおり送る
    await expect(post(`/claude/sessions/${ID}/permission`, { decision: 'deny' })).resolves.toEqual({ ok: true });
  });

  it('答えには、いま待っている承認の番号（0.20 の requestId）と provider を付ける', async () => {
    const router = createRouter(services(TOOL_AT + 5_000));
    await router.dispatch({ method: 'POST', path: `/claude/sessions/${ID}/permission`, query: new URLSearchParams(), body: { decision: 'allow', toolUseId: 'toolu_1' } });
    expect(posted).toEqual([{ path: '/api/permission-response', body: { sessionId: ID, decision: 'allow', provider: 'claude', requestId: 'req-3' } }]);
  });

  it('一覧に、Even Terminal につながらない理由か、確かめていない版の知らせを付ける', async () => {
    const down = services(TOOL_AT);
    down.evenTerminal = new EvenTerminalClient(() => ({ baseUrl: 'http://127.0.0.1:3456', token: null }));
    const list = await get(createRouter(down), '/claude/sessions');
    expect(list).toMatchObject({ evenTerminal: 'disconnected', evenTerminalNote: 'Even Terminal の合言葉が見つからない' });

    const untested = { ...services(TOOL_AT), evenTerminalNotice: () => 'Even Terminal 0.30.0 は未確認の版' };
    expect(await get(createRouter(untested), '/claude/sessions')).toMatchObject({ evenTerminal: 'connected', evenTerminalNote: 'Even Terminal 0.30.0 は未確認の版' });
    expect(await get(createRouter(services(TOOL_AT)), '/claude/sessions')).not.toHaveProperty('evenTerminalNote');
  });

  describe('指示を送る', () => {
    const post = (router: ReturnType<typeof createRouter>, body: unknown) =>
      router.dispatch({ method: 'POST', path: `/claude/sessions/${ID}/prompt`, query: new URLSearchParams(), body });

    it('前後の空白を除いて Even Terminal に送る。作業中・承認待ちなら順番待ちと返す', async () => {
      await expect(post(createRouter(services(TOOL_AT, { code: 200, state: 'idle' })), { text: '  テストを直して\n' })).resolves.toEqual({ ok: true, queued: false });
      // Even Terminal の既定の provider に頼らず、いつも claude を明示する（0.20 の既定は codex）
      expect(posted).toEqual([{ path: '/api/prompt', body: { sessionId: ID, text: 'テストを直して', provider: 'claude' } }]);
      await expect(post(createRouter(services(TOOL_AT)), { text: '続けて' })).resolves.toEqual({ ok: true, queued: true });
    });

    it('Even Terminal が知らないセッション（ふつうの claude で開いたもの）には送らない', async () => {
      await expect(post(createRouter(services(TOOL_AT, { code: 404 })), { text: '続けて' })).rejects.toMatchObject({ status: 409 });
      expect(posted).toEqual([]);
    });

    it('空・長すぎる指示は送らない', async () => {
      const router = createRouter(services(TOOL_AT, { code: 200, state: 'idle' }));
      await expect(post(router, { text: '  ' })).rejects.toMatchObject({ status: 400 });
      await expect(post(router, { text: 'あ'.repeat(PROMPT_MAX_CHARS + 1) })).rejects.toMatchObject({ status: 400 });
      await expect(post(router, {})).rejects.toMatchObject({ status: 400 });
      expect(posted).toEqual([]);
    });
  });

  describe('Even Terminal で開き直す', () => {
    const OTHER = '33333333-3333-4333-8333-333333333333';
    const reopen = (router: ReturnType<typeof createRouter>, id: string) =>
      router.dispatch({ method: 'POST', path: `/claude/sessions/${id}/reopen`, query: new URLSearchParams(), body: {} });

    it('Even Terminal が知らないセッションを、会話の記録の作業フォルダで開き直す', async () => {
      // 作業フォルダが実際にあるセッション
      const line = { type: 'user', cwd: dir, timestamp: '2026-12-11T00:00:00Z', message: { content: '続き' } };
      writeFileSync(join(dir, 'C--dev-app', `${OTHER}.jsonl`), `${JSON.stringify(line)}\n`);
      await expect(reopen(createRouter(services(TOOL_AT, { code: 404 })), OTHER)).resolves.toEqual({ ok: true, launched: true });
      expect(launched).toEqual([{ sessionId: OTHER, cwd: dir, title: `${dir.split(/[\\/]/).pop()} (G2)`, port: 3456 }]);
    });

    it('もう Even Terminal で動いていれば開かない。Even Terminal がなければ断る', async () => {
      await expect(reopen(createRouter(services(TOOL_AT, { code: 200, state: 'idle' })), ID)).resolves.toEqual({ ok: true, launched: false, reason: 'managed' });
      await expect(reopen(createRouter(services(TOOL_AT, { code: 401 })), ID)).rejects.toMatchObject({ status: 502 });
      expect(launched).toEqual([]);
    });

    it('作業フォルダがないセッションは断る', async () => {
      // 記録の作業フォルダ（C:\\dev\\app）は、この PC にない
      await expect(reopen(createRouter(services(TOOL_AT, { code: 404 })), ID)).rejects.toMatchObject({ status: 409 });
      expect(launched).toEqual([]);
    });
  });

  it('一覧は期限だけを足し（中身は送らない）、古いページは offset で読む', async () => {
    const router = createRouter(services(TOOL_AT + 5_000));
    const list = (await get(router, '/claude/sessions')) as { total: number; sessions: { live: { pending: Record<string, unknown> } }[] };
    expect(list.total).toBe(1);
    expect(list.sessions[0].live.pending).toMatchObject({ expiresAt: TOOL_AT + 60_000 });
    expect(list.sessions[0].live.pending.input).toBeUndefined();

    const older = (await get(router, '/claude/sessions', 'offset=30')) as { offset: number; sessions: unknown[] };
    expect(older).toMatchObject({ offset: 30, sessions: [] });
  });
});

describe('確かめていない版の知らせ', () => {
  it('入れてある版は 1 分に 1 回だけ読む（上げたら、1 分ほどで知らせが変わる）', () => {
    let now = 0;
    let version = '0.20.2';
    let reads = 0;
    const notice = cachedVersionNotice(() => (reads++, version), () => now);
    expect(notice()).toBeNull();
    version = '0.30.0';
    now += 30_000;
    expect(notice()).toBeNull();
    now += 31_000;
    expect(notice()).toBe('Even Terminal 0.30.0 は未確認の版');
    expect(reads).toBe(2);
  });
});
