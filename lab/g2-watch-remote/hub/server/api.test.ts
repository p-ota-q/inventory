import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRouter, type ApiServices } from './api.ts';
import { EvenTerminalClient } from './claude/even-terminal.ts';
import { ClaudeSessions } from './claude/sessions.ts';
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

  function services(now: number): ApiServices {
    const fetchFn: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('/status')) return Response.json({ state: 'awaiting' });
      return Response.json({
        state: 'awaiting',
        messages: [
          {
            id: 3,
            type: 'permission_request',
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
      github: new GitHubService(async () => null, fetchFn),
      sessions: new ClaudeSessions(dir),
      evenTerminal: new EvenTerminalClient(() => ({ baseUrl: 'http://127.0.0.1:3456', token: 't' }), fetchFn, () => now),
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
