import { describe, expect, it } from 'vitest';
import { EvenTerminalClient, lastResultFrom, pendingFrom } from './even-terminal.ts';

const PERMISSION = {
  id: 7,
  type: 'permission_request',
  toolUseId: 'toolu_1',
  toolName: 'Bash',
  description: 'git push',
  detail: 'git push origin main',
  options: [
    { text: 'Yes', key: 'allow' },
    { text: 'No', key: 'deny' },
  ],
};

describe('pendingFrom', () => {
  it('答えていない承認を返す', () => {
    expect(pendingFrom([{ type: 'status', state: 'busy' }, PERMISSION])).toEqual({
      kind: 'permission',
      messageId: 7,
      requestId: null,
      toolUseId: 'toolu_1',
      requestedAt: null,
      expiresAt: null,
      toolName: 'Bash',
      description: 'git push',
      detail: 'git push origin main',
      options: [
        { key: 'allow', text: 'Yes' },
        { key: 'deny', text: 'No' },
      ],
    });
  });

  it('結果が出た・待ちに戻った承認は返さない', () => {
    expect(pendingFrom([PERMISSION, { type: 'permission_result', decision: 'allowed' }])).toBeNull();
    expect(pendingFrom([PERMISSION, { type: 'status', state: 'idle' }])).toBeNull();
  });

  it('答えていない質問を返す', () => {
    const question = {
      type: 'user_question',
      questions: [{ question: 'どちら？', header: '方式', multiSelect: false, options: [{ label: 'A', description: '' }] }],
    };
    expect(pendingFrom([question])).toEqual({
      kind: 'question',
      messageId: 0,
      requestId: null,
      toolUseId: '',
      requestedAt: null,
      expiresAt: null,
      questions: [{ question: 'どちら？', header: '方式', multiSelect: false, options: [{ label: 'A', description: '' }] }],
    });
    expect(pendingFrom([question, { type: 'question_answer', answers: {} }])).toBeNull();
  });
});

describe('EvenTerminalClient', () => {
  const SESSION = '11111111-1111-4111-8111-111111111111';
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

  function client(handler: (url: string, init?: RequestInit) => Response, now: () => number = Date.now) {
    const calls: { url: string; init?: RequestInit }[] = [];
    const et = new EvenTerminalClient(
      () => ({ baseUrl: 'http://127.0.0.1:3456', token: 'secret' }),
      async (input, init) => {
        calls.push({ url: String(input), init });
        return handler(String(input), init);
      },
      now,
    );
    return { et, calls };
  }

  it('承認の期限は、最初に見た時刻から 60 秒（同じ承認は、何度読んでも同じ期限）', async () => {
    let now = 1_000_000;
    const { et } = client(
      (url) => (url.includes('/status') ? json({ state: 'awaiting' }) : json({ messages: [PERMISSION], state: 'awaiting' })),
      () => now,
    );
    expect((await et.live(SESSION)).pending).toMatchObject({ requestedAt: 1_000_000, expiresAt: 1_060_000 });
    now += 3_000;
    expect((await et.live(SESSION)).pending).toMatchObject({ requestedAt: 1_000_000, expiresAt: 1_060_000 });
  });

  it('状態と、答えを待っている承認を読む', async () => {
    const { et, calls } = client((url) =>
      url.includes('/status') ? json({ state: 'awaiting' }) : json({ messages: [PERMISSION], state: 'awaiting' }),
    );
    const live = await et.live(SESSION);
    expect(live).toMatchObject({ connected: true, managed: true, state: 'awaiting', pending: { kind: 'permission' } });
    expect(new Headers(calls[0].init?.headers).get('Authorization')).toBe('Bearer secret');
  });

  it('Even Terminal が持っていないセッションは、読むだけ', async () => {
    const { et } = client(() => json({ error: 'Session not found' }, 404));
    expect(await et.live(SESSION)).toEqual({ connected: true, managed: false, state: 'idle', pending: null });
  });

  it('Even Terminal が止まっていれば、つながっていない', async () => {
    const et = new EvenTerminalClient(
      () => ({ baseUrl: 'http://127.0.0.1:3456', token: 'secret' }),
      async () => {
        throw new Error('ECONNREFUSED');
      },
    );
    expect(await et.live(SESSION)).toMatchObject({ connected: false });
  });

  it('承認の答えを送る。知らない答えは送らない', async () => {
    const { et, calls } = client(() => json({ ok: true }));
    await et.respondPermission(SESSION, 'allow');
    expect(calls[0].url).toBe('http://127.0.0.1:3456/api/permission-response');
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ sessionId: SESSION, decision: 'allow', provider: 'claude' });
    await expect(et.respondPermission(SESSION, 'rm -rf')).rejects.toMatchObject({ status: 400 });
  });

  it('答えを受け付けなかったら 409 にする', async () => {
    const { et } = client(() => json({ error: 'no permission request is pending' }, 400));
    await expect(et.respondPermission(SESSION, 'deny')).rejects.toMatchObject({ status: 409 });
  });
});

describe('作業の終わり', () => {
  it('最後の result を返す。まだなければ null', () => {
    const messages = [
      { id: 1, type: 'result', success: true, text: '前の回', durationMs: 10 },
      { id: 2, type: 'status', state: 'busy' },
      { id: 3, type: 'result', success: false, text: 'Interrupted by user', durationMs: 20 },
      { id: 4, type: 'status', state: 'idle' },
    ];
    expect(lastResultFrom(messages)).toEqual({ messageId: 3, success: false, text: 'Interrupted by user', durationMs: 20 });
    expect(lastResultFrom([{ id: 1, type: 'status', state: 'busy' }])).toBeNull();
  });
});
