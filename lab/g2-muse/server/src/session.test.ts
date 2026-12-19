import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AsrTurn } from './asr.js';
import type { ChatMessage } from './chat.js';
import { TurnLimiter } from './limits.js';
import type { ServerMessage } from './protocol.js';
import { TalkSession, type SessionDeps } from './session.js';

/** 文字起こしの代わり。finish() の結果をテストから決める */
class FakeAsr implements AsrTurn {
  sent: Buffer[] = [];
  aborted = false;
  private resolve!: (text: string) => void;
  private reject!: (error: Error) => void;
  readonly result = new Promise<string>((resolve, reject) => {
    this.resolve = resolve;
    this.reject = reject;
  });
  constructor(readonly onPartial: (text: string) => void) {
    this.result.catch(() => undefined);
  }
  send(pcm: Buffer): void {
    this.sent.push(pcm);
  }
  finish(): Promise<string> {
    return this.result;
  }
  abort(): void {
    this.aborted = true;
    this.reject(new Error('aborted'));
  }
  hear(text: string): void {
    this.resolve(text);
  }
  break(): void {
    this.reject(new Error('asr closed: 1011'));
  }
}

function setup(overrides: Partial<SessionDeps> = {}) {
  const sent: ServerMessage[] = [];
  const closed: { code: number; reason: string }[] = [];
  const asrs: FakeAsr[] = [];
  const chats: ChatMessage[][] = [];
  const deps: SessionDeps = {
    findDevice: (token) => (token === 'good' ? 'phone' : null),
    limiter: new TurnLimiter(10),
    openAsr: (onPartial) => {
      const asr = new FakeAsr(onPartial);
      asrs.push(asr);
      return asr;
    },
    chat: async function* (messages) {
      chats.push([...messages]);
      yield '晴れ';
      yield 'です';
    },
    log: () => undefined,
    onAuthenticated: () => undefined,
    systemPrompt: '短く答える',
    maxTurnMs: 30_000,
    maxHistory: 1,
    ...overrides,
  };
  const session = new TalkSession(
    deps,
    (message) => sent.push(message),
    (code, reason) => closed.push({ code, reason }),
  );
  const types = () => sent.map((message) => message.type);
  return { session, sent, closed, asrs, chats, types };
}

const hello = (token = 'good', version = 1) => JSON.stringify({ type: 'hello', token, version });
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('TalkSession', () => {
  beforeEach(() => vi.useRealTimers());
  afterEach(() => vi.useRealTimers());

  it('合言葉 → 話す → 文字 → 答え、の順に返す', async () => {
    const { session, sent, asrs, chats, types } = setup();
    session.handleText(hello());
    expect(sent[0]).toEqual({ type: 'ready', maxTurnSeconds: 30, turnsLeftToday: 10 });

    session.handleText('{"type":"start"}');
    session.handleBinary(Buffer.from([1, 2]));
    asrs[0].onPartial('今日の');
    session.handleText('{"type":"stop"}');
    asrs[0].hear('今日の天気は？');
    await flush();

    expect(asrs[0].sent).toHaveLength(1);
    expect(types()).toEqual(['ready', 'listening', 'partial', 'heard', 'answer.delta', 'answer.delta', 'answer.done']);
    expect(chats[0]).toEqual([
      { role: 'system', content: '短く答える' },
      { role: 'user', content: '今日の天気は？' },
    ]);
  });

  it('前のやりとりを覚え、上限を超えた古いものは捨てる', async () => {
    const { session, asrs, chats } = setup();
    session.handleText(hello());
    for (const question of ['一つ目', '二つ目', '三つ目']) {
      session.handleText('{"type":"start"}');
      session.handleText('{"type":"stop"}');
      asrs.at(-1)!.hear(question);
      await flush();
    }
    // maxHistory: 1 なので、直前のやりとりだけが残る
    expect(chats[2].map((message) => message.content)).toEqual(['短く答える', '二つ目', '晴れです', '三つ目']);
  });

  it('合言葉が違えば、理由を返して閉じる', () => {
    const { session, sent, closed } = setup();
    session.handleText(hello('bad'));
    expect(sent).toEqual([{ type: 'error', code: 'auth', message: '合言葉が違います' }]);
    expect(closed).toEqual([{ code: 1008, reason: 'auth' }]);
  });

  it('合言葉の前の start や、古い版の端末は閉じる', () => {
    const first = setup();
    first.session.handleText('{"type":"start"}');
    expect(first.closed[0].reason).toBe('protocol');

    const second = setup();
    second.session.handleText(hello('good', 0));
    expect(second.closed[0].reason).toBe('version');
  });

  it('聞き取れなければ empty を返し、Muse には送らない', async () => {
    const { session, asrs, chats, sent } = setup();
    session.handleText(hello());
    session.handleText('{"type":"start"}');
    session.handleText('{"type":"stop"}');
    asrs[0].hear('  ');
    await flush();
    expect(chats).toHaveLength(0);
    expect(sent.at(-1)).toMatchObject({ type: 'error', code: 'empty' });
  });

  it('1 日の回数を超えたら、文字起こしを始めない', () => {
    const { session, asrs, sent } = setup({ limiter: new TurnLimiter(0) });
    session.handleText(hello());
    session.handleText('{"type":"start"}');
    expect(asrs).toHaveLength(0);
    expect(sent.at(-1)).toMatchObject({ type: 'error', code: 'limit' });
  });

  it('取りやめると Meta 側も閉じ、遅れて届いた結果は捨てる', async () => {
    const { session, asrs, types } = setup();
    session.handleText(hello());
    session.handleText('{"type":"start"}');
    session.handleText('{"type":"cancel"}');
    expect(asrs[0].aborted).toBe(true);
    await flush();
    expect(types()).toEqual(['ready', 'listening', 'cancelled']);

    // 取りやめのあとは、また始められる
    session.handleText('{"type":"start"}');
    expect(asrs).toHaveLength(2);
  });

  it('答えの途中で取りやめると、残りは送らない', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const { session, asrs, types } = setup({
      chat: async function* (_messages, signal) {
        yield '前半';
        await gate;
        if (signal.aborted) return;
        yield '後半';
      },
    });
    session.handleText(hello());
    session.handleText('{"type":"start"}');
    session.handleText('{"type":"stop"}');
    asrs[0].hear('質問');
    await flush();
    session.handleText('{"type":"cancel"}');
    release();
    await flush();
    expect(types()).toEqual(['ready', 'listening', 'heard', 'answer.delta', 'cancelled']);
  });

  it('文字起こしに失敗したら asr を返し、待ちに戻る', async () => {
    const { session, asrs, sent } = setup();
    session.handleText(hello());
    session.handleText('{"type":"start"}');
    session.handleText('{"type":"stop"}');
    asrs[0].break();
    await flush();
    expect(sent.at(-1)).toMatchObject({ type: 'error', code: 'asr' });
    session.handleText('{"type":"start"}');
    expect(asrs).toHaveLength(2);
  });

  it('話し終わりの操作がなくても、決まった長さで締める', async () => {
    vi.useFakeTimers();
    const { session, asrs, types } = setup({ maxTurnMs: 5_000 });
    session.handleText(hello());
    session.handleText('{"type":"start"}');
    vi.advanceTimersByTime(5_000);
    asrs[0].hear('長い話');
    await vi.runAllTimersAsync();
    expect(types()).toContain('heard');
  });

  it('処理中の start は busy、処理中の reset も busy', () => {
    const { session, sent } = setup();
    session.handleText(hello());
    session.handleText('{"type":"start"}');
    session.handleText('{"type":"start"}');
    expect(sent.at(-1)).toMatchObject({ type: 'error', code: 'busy' });
    session.handleText('{"type":"reset"}');
    expect(sent.at(-1)).toMatchObject({ type: 'error', code: 'busy' });
  });
});
