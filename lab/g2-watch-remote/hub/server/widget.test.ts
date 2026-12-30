import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { DISCONNECTED, type LiveState, type PendingAction, type TurnResult } from './claude/even-terminal.ts';
import type { SessionSummary } from './claude/sessions.ts';
import {
  clockOf,
  NOTIFY_WINDOW_MS,
  pickNotification,
  receivedIdsOf,
  widgetData,
  widgetRequestHandler,
  WidgetService,
  type FinishedTurn,
  type WidgetSnapshot,
} from './widget.ts';

const NOW = Date.UTC(2026, 11, 23, 0, 5);

function session(id: string, project: string, title: string, updatedAt = NOW - 60_000): SessionSummary {
  return { id, project, title, updatedAt, sizeBytes: 1 };
}

function live(state: string, pending: PendingAction['kind'] | null = null): LiveState {
  const base = { messageId: 1, toolUseId: 't', requestedAt: null, expiresAt: null };
  const action: PendingAction | null =
    pending === 'permission'
      ? { ...base, kind: 'permission', toolName: 'Bash', description: '', detail: '', options: [] }
      : pending === 'question'
        ? { ...base, kind: 'question', questions: [] }
        : null;
  return { connected: true, managed: true, state, pending: action };
}

function result(overrides: Partial<TurnResult> = {}): TurnResult {
  return { messageId: 5, success: true, text: 'PR を作りました。', durationMs: 1234, ...overrides };
}

describe('ダッシュボードの行', () => {
  it('時刻は 2 桁の時:分', () => {
    expect(clockOf(NOW, 'UTC')).toBe('00:05');
    expect(clockOf(NOW, 'Asia/Tokyo')).toBe('09:05');
  });

  it('承認待ち・質問待ち・作業中・指示待ちの順に数え、セッションを並べる', () => {
    const snapshot: WidgetSnapshot = {
      connected: true,
      sessions: [
        { session: session('a', 'inv', '文書を直す'), live: live('idle') },
        { session: session('b', 'g2', 'ウィジェット'), live: live('busy') },
        { session: session('c', 'inv', 'push する'), live: live('awaiting', 'permission') },
        { session: session('d', '', '名前だけ'), live: live('busy') },
      ],
    };
    const data = widgetData(snapshot, NOW, 'Asia/Tokyo');
    expect(data.head).toBe('Claude Code　09:05');
    expect(data.counts).toBe('承認待ち 1・作業中 2・指示待ち 1');
    expect([data.s1, data.s2, data.s3, data.s4, data.s5, data.s6]).toEqual([
      '承認 inv：push する',
      '作業 g2：ウィジェット',
      '作業 名前だけ',
      '待ち inv：文書を直す',
      '',
      '',
    ]);
  });

  it('セッションは 6 行まで。長い名前は切る', () => {
    const long = 'あ'.repeat(80);
    const sessions = Array.from({ length: 8 }, (_, i) => ({ session: session(`s${i}`, 'p', i === 0 ? long : `t${i}`), live: live('idle') }));
    const data = widgetData({ connected: true, sessions }, NOW);
    expect(data.s6).toBe('待ち p：t5');
    expect([...data.s1].length).toBe(60);
    expect(data.s1.endsWith('…')).toBe(true);
  });

  it('Even Terminal が止まっている・セッションがないときは、そう出す', () => {
    expect(widgetData({ connected: false, sessions: [] }, NOW).counts).toBe('Even Terminal が止まっている');
    expect(widgetData({ connected: true, sessions: [] }, NOW).counts).toBe('動いているセッションなし');
  });
});

describe('作業が終わった知らせ', () => {
  const turn = (id: string, updatedAt: number, overrides: Partial<TurnResult> = {}): FinishedTurn => ({
    session: session(id, 'inv', `仕事${id}`, updatedAt),
    result: result(overrides),
  });

  it('まだ受け取っていないものを、古い順に 1 件', () => {
    const turns = [turn('new', NOW - 10_000), turn('old', NOW - 120_000)];
    const first = pickNotification(turns, [], NOW);
    expect(first).toEqual({
      available: true,
      id: 'old:5:1234',
      title: 'Claude Code：inv',
      description: '仕事old が終わりました。PR を作りました。',
    });
    expect(pickNotification(turns, ['old:5:1234'], NOW)?.id).toBe('new:5:1234');
    expect(pickNotification(turns, ['old:5:1234', 'new:5:1234'], NOW)).toBeNull();
  });

  it('終わってから時間がたったものは知らせない', () => {
    expect(pickNotification([turn('a', NOW - NOTIFY_WINDOW_MS - 1)], [], NOW)).toBeNull();
  });

  it('中断・エラーは「止まりました」。返事が空なら、題だけ', () => {
    expect(pickNotification([turn('a', NOW, { success: false, text: '' })], [], NOW)?.description).toBe('仕事a が止まりました。');
  });

  it('受け取った番号は、文字だけを 64 件まで', () => {
    expect(receivedIdsOf({ receivedIds: ['a', 1, 'b'] })).toEqual(['a', 'b']);
    expect(receivedIdsOf({ receivedIds: Array.from({ length: 70 }, (_, i) => `${i}`) })).toHaveLength(64);
    expect(receivedIdsOf(undefined)).toEqual([]);
  });

  it('指示待ちのセッションの、最後の作業の終わりから選ぶ（作業中・Even Terminal の外のものは見ない）', async () => {
    const sessions = [session('idle', 'inv', '終わった'), session('busy', 'inv', '作業中'), session('outside', 'inv', '外')];
    const lives: Record<string, LiveState> = {
      idle: live('idle'),
      busy: live('busy'),
      outside: { connected: true, managed: false, state: 'idle', pending: null },
    };
    const asked: string[] = [];
    const service = new WidgetService(
      { list: async () => sessions },
      {
        live: async (id) => lives[id] ?? DISCONNECTED,
        lastResult: async (id) => {
          asked.push(id);
          return result();
        },
      },
      () => NOW,
    );
    expect(await service.notification([])).toEqual({
      notification: { available: true, id: 'idle:5:1234', title: 'Claude Code：inv', description: '終わった が終わりました。PR を作りました。' },
    });
    expect(asked).toEqual(['idle']);
    expect(await service.notification(['idle:5:1234'])).toEqual({ notification: { available: false } });
  });
});

describe('ウィジェットの入り口', () => {
  let server: Server | null = null;
  afterEach(() => {
    server?.close();
    server = null;
  });

  async function start(): Promise<number> {
    const service = {
      data: async () => widgetData({ connected: true, sessions: [] }, NOW),
      notification: async (ids: readonly string[]) => ({ notification: { available: false as const, ids } }),
    };
    server = createServer(widgetRequestHandler({ service, token: () => 'secret' }));
    await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
    return (server.address() as AddressInfo).port;
  }

  function call(port: number, method: string, path: string, body?: string): Promise<{ status: number; body: string }> {
    return new Promise((resolve, reject) => {
      const headers = body === undefined ? {} : { 'Content-Type': 'application/json' };
      const req = request({ host: '127.0.0.1', port, path, method, headers }, (res) => {
        let text = '';
        res.on('data', (chunk) => (text += chunk));
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body: text }));
      });
      req.on('error', reject);
      req.end(body);
    });
  }

  it('合言葉がなければ、道によらず断る', async () => {
    const port = await start();
    expect((await call(port, 'GET', '/widget')).status).toBe(401);
    expect((await call(port, 'GET', '/widget?w=wrong')).status).toBe(401);
    expect((await call(port, 'GET', '/claude/sessions')).status).toBe(401);
  });

  it('行と知らせを返す。ほかの道は 404', async () => {
    const port = await start();
    const data = await call(port, 'GET', '/widget?w=secret');
    expect(data.status).toBe(200);
    expect(JSON.parse(data.body).counts).toBe('動いているセッションなし');
    const notify = await call(port, 'POST', '/notify?w=secret', JSON.stringify({ receivedIds: ['x'] }));
    expect(JSON.parse(notify.body)).toEqual({ notification: { available: false, ids: ['x'] } });
    expect((await call(port, 'GET', '/notify?w=secret')).status).toBe(404);
    expect((await call(port, 'POST', '/claude/sessions/x/prompt?w=secret', '{}')).status).toBe(404);
  });
});
