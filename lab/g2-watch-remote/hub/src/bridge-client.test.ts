import { describe, expect, it, vi } from 'vitest';
import { BridgeClient, parseBatch, type BridgeEvent, type BridgeState } from './bridge-client';

describe('parseBatch', () => {
  it('ブリッジの答えを読む', () => {
    expect(
      parseBatch({
        next: 2,
        events: [
          { seq: 1, input: 'tap', origin: 'watch', sentAt: 100, receivedAt: 150 },
          { seq: 2, input: 'scroll_down', origin: 'phone', sentAt: null, receivedAt: 160 },
        ],
      }),
    ).toEqual({
      next: 2,
      events: [
        { seq: 1, input: 'tap', origin: 'watch', sentAt: 100, receivedAt: 150 },
        { seq: 2, input: 'scroll_down', origin: 'phone', sentAt: null, receivedAt: 160 },
      ],
      dictation: null,
    });
    expect(parseBatch({ next: 0, events: [], dictation: 3 })).toEqual({ next: 0, events: [], dictation: 3 });
  });

  it('形の違う答えは受け取らない', () => {
    expect(parseBatch(null)).toBeNull();
    expect(parseBatch({ next: '1', events: [] })).toBeNull();
    expect(parseBatch({ next: 1, events: [{ seq: 1, input: 'swipe_left', origin: 'watch', sentAt: 1, receivedAt: 1 }] })).toBeNull();
    expect(parseBatch({ next: 1, events: [{ seq: 1, input: 'tap', origin: 'pc', sentAt: 1, receivedAt: 1 }] })).toBeNull();
    expect(parseBatch({ next: 1, events: [], dictation: '2' })).toBeNull();
  });
});

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

/** 止めるまで答えない問い合わせ（ロングポーリングの待ちの代わり） */
function pendingUntilAborted(init?: RequestInit): Promise<Response> {
  return new Promise((_, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
  });
}

describe('BridgeClient', () => {
  it('最初は今の番号だけを聞き、その番号より新しい操作を待つ', async () => {
    const urls: string[] = [];
    const received: BridgeEvent[] = [];
    const states: BridgeState[] = [];
    const responses = [
      jsonResponse({ next: 7, events: [] }),
      jsonResponse({ next: 8, events: [{ seq: 8, input: 'tap', origin: 'watch', sentAt: 1, receivedAt: 2 }] }),
    ];
    const fetchFn = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      urls.push(String(url));
      const next = responses.shift();
      return next ? Promise.resolve(next) : pendingUntilAborted(init);
    }) as unknown as typeof fetch;

    const client = new BridgeClient({
      baseUrl: 'http://bridge.test',
      waitMs: 20_000,
      fetchFn,
      onInput: (event) => received.push(event),
      onState: (state) => states.push(state),
    });
    client.start();
    await vi.waitFor(() => expect(urls).toHaveLength(3));
    client.stop();

    expect(urls).toEqual([
      'http://bridge.test/events?after=-1&wait=20000',
      'http://bridge.test/events?after=7&wait=20000',
      'http://bridge.test/events?after=8&wait=20000',
    ]);
    expect(received.map((event) => event.input)).toEqual(['tap']);
    expect(states).toEqual(['connected']);
  });

  it('話した文の番号を伝えて待ち、番号が変わったら知らせる（0 のときは知らせない）', async () => {
    const urls: string[] = [];
    let dictations = 0;
    const responses = [
      jsonResponse({ next: 0, events: [], dictation: 0 }),
      jsonResponse({ next: 0, events: [], dictation: 1 }),
      jsonResponse({ next: 0, events: [], dictation: 1 }),
    ];
    const fetchFn = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      urls.push(String(url));
      const next = responses.shift();
      return next ? Promise.resolve(next) : pendingUntilAborted(init);
    }) as unknown as typeof fetch;

    const client = new BridgeClient({
      baseUrl: 'http://bridge.test',
      fetchFn,
      onInput: () => {},
      onState: () => {},
      onDictation: () => (dictations += 1),
    });
    client.start();
    await vi.waitFor(() => expect(urls).toHaveLength(4));
    client.stop();

    expect(urls).toEqual([
      'http://bridge.test/events?after=-1&wait=20000',
      'http://bridge.test/events?after=0&wait=20000&dictation=0',
      'http://bridge.test/events?after=0&wait=20000&dictation=1',
      'http://bridge.test/events?after=0&wait=20000&dictation=1',
    ]);
    expect(dictations).toBe(1);
  });

  it('起動前に話した文があれば、最初の答えで知らせる', async () => {
    let dictations = 0;
    const responses = [jsonResponse({ next: 4, events: [], dictation: 2 })];
    const fetchFn = vi.fn((_url: string | URL | Request, init?: RequestInit) => {
      const next = responses.shift();
      return next ? Promise.resolve(next) : pendingUntilAborted(init);
    }) as unknown as typeof fetch;
    const client = new BridgeClient({ fetchFn, onInput: () => {}, onState: () => {}, onDictation: () => (dictations += 1) });
    client.start();
    await vi.waitFor(() => expect(dictations).toBe(1));
    client.stop();
  });

  it('つながらなければ offline にして、nudge ですぐ問い合わせ直す', async () => {
    let calls = 0;
    const states: BridgeState[] = [];
    const fetchFn = vi.fn((_url: string | URL | Request, init?: RequestInit) => {
      calls += 1;
      if (calls === 1) return Promise.reject(new TypeError('Failed to fetch'));
      if (calls === 2) return Promise.resolve(jsonResponse({ next: 0, events: [] }));
      return pendingUntilAborted(init);
    }) as unknown as typeof fetch;

    const client = new BridgeClient({ fetchFn, onInput: () => {}, onState: (state) => states.push(state) });
    client.start();
    await vi.waitFor(() => expect(states).toEqual(['offline']));
    // やり直しは 1 秒後のはずだが、nudge で待たずに問い合わせ直す
    client.nudge();
    await vi.waitFor(() => expect(states).toEqual(['offline', 'connected']), { timeout: 500 });
    client.stop();
  });
});
