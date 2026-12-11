import { describe, expect, it, vi } from 'vitest';
import { PROMPT_MAX_CHARS as SERVER_MAX } from '../server/api';
import { parseDictations, PROMPT_MAX_CHARS, takeDictations } from './dictation';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('話した指示を受け取る', () => {
  it('字数の上限は PC 側の API と同じ', () => {
    expect(PROMPT_MAX_CHARS).toBe(SERVER_MAX);
  });

  it('ブリッジの答えを読む。形が違えば読まない', () => {
    const item = { seq: 1, text: 'README の誤字を直して', sentAt: 10, receivedAt: 20 };
    expect(parseDictations({ latest: 1, items: [item] })).toEqual([item]);
    expect(parseDictations({ latest: 1, items: [{ ...item, sentAt: null }] })).toEqual([{ ...item, sentAt: null }]);
    expect(parseDictations({ latest: 1 })).toBeNull();
    expect(parseDictations({ latest: 1, items: [{ ...item, text: 3 }] })).toBeNull();
  });

  it('合言葉を付けて読み、合言葉がない・違う・つながらないを見分ける', async () => {
    const urls: string[] = [];
    const fetchFn = vi.fn((url: string | URL | Request) => {
      urls.push(String(url));
      return Promise.resolve(json({ latest: 2, items: [{ seq: 2, text: '指示', sentAt: null, receivedAt: 5 }] }));
    }) as unknown as typeof fetch;

    expect(await takeDictations('a b', { baseUrl: 'http://bridge.test', fetchFn })).toEqual({
      status: 'ok',
      items: [{ seq: 2, text: '指示', sentAt: null, receivedAt: 5 }],
    });
    expect(urls).toEqual(['http://bridge.test/dictation?token=a%20b']);

    expect(await takeDictations(null, { fetchFn })).toEqual({ status: 'no-token' });
    const unauthorized = vi.fn(() => Promise.resolve(json({ error: 'token' }, 401))) as unknown as typeof fetch;
    expect(await takeDictations('x', { fetchFn: unauthorized })).toEqual({ status: 'bad-token' });
    const offline = vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))) as unknown as typeof fetch;
    expect(await takeDictations('x', { fetchFn: offline })).toEqual({ status: 'offline' });
  });
});
