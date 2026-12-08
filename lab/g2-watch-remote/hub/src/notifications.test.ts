import { describe, expect, it, vi } from 'vitest';
import { NotificationsClient, parseSnapshot, type NotificationSnapshot, type NotificationStatus } from './notifications';
import { LINE_UNITS, truncate, wrapText } from './render';

const sample = {
  version: 3,
  messages: [{ key: 'k', app: 'line', title: 'まこ', text: 'おはよう', postedAt: 10 }],
  navigation: { key: 'n', app: 'maps', title: '200 m', text: '右折', postedAt: 11 },
};

describe('parseSnapshot', () => {
  it('ブリッジの答えを読む', () => {
    expect(parseSnapshot(sample)).toEqual(sample);
    expect(parseSnapshot({ ...sample, navigation: null })?.navigation).toBeNull();
  });

  it('形の違う答えは受け取らない', () => {
    expect(parseSnapshot(null)).toBeNull();
    expect(parseSnapshot({ ...sample, version: '3' })).toBeNull();
    expect(parseSnapshot({ ...sample, messages: [{ ...sample.messages[0], app: 'mail' }] })).toBeNull();
    expect(parseSnapshot({ ...sample, navigation: { key: 'n' } })).toBeNull();
  });
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('NotificationsClient', () => {
  function setup(token: string | null, respond: () => Promise<Response>) {
    const statuses: NotificationStatus[] = [];
    const snapshots: NotificationSnapshot[] = [];
    const urls: string[] = [];
    const fetchFn = vi.fn((url: string | URL | Request) => {
      urls.push(String(url));
      return respond();
    }) as unknown as typeof fetch;
    const client = new NotificationsClient({
      baseUrl: 'http://bridge.test',
      getToken: () => token,
      onSnapshot: (snapshot) => snapshots.push(snapshot),
      onStatus: (status) => statuses.push(status),
      fetchFn,
    });
    return { client, statuses, snapshots, urls };
  }

  it('合言葉がなければ、問い合わせずに no-token', async () => {
    const { client, statuses, urls } = setup(null, () => Promise.resolve(jsonResponse(sample)));
    await client.refresh();
    expect(statuses).toEqual(['no-token']);
    expect(urls).toEqual([]);
  });

  it('合言葉を付けて問い合わせ、変わったときだけ知らせる', async () => {
    const { client, statuses, snapshots, urls } = setup('abc 123', () => Promise.resolve(jsonResponse(sample)));
    await client.refresh();
    await client.refresh();
    expect(urls[0]).toBe('http://bridge.test/notifications?token=abc%20123');
    expect(statuses).toEqual(['ok']);
    expect(snapshots).toHaveLength(1);
    await client.refresh(true); // 入れ直したときは、同じ中身でも出し直す
    expect(snapshots).toHaveLength(2);
  });

  it('合言葉が違えば bad-token、つながらなければ offline', async () => {
    const bad = setup('x', () => Promise.resolve(jsonResponse({ error: 'token' }, 401)));
    await bad.client.refresh();
    expect(bad.statuses).toEqual(['bad-token']);
    const off = setup('x', () => Promise.reject(new TypeError('Failed to fetch')));
    await off.client.refresh();
    expect(off.statuses).toEqual(['offline']);
  });
});

describe('文の折り返し', () => {
  it('全角は 2、半角は 1 と数えて、決まった幅で折り返す', () => {
    expect(wrapText('あいうえお', 4)).toEqual(['あい', 'うえ', 'お']);
    expect(wrapText('abcdef', 4)).toEqual(['abcd', 'ef']);
    expect(wrapText('1行目\n2行目', LINE_UNITS)).toEqual(['1行目', '2行目']);
  });

  it('長すぎる見出しは切って「..」を付ける', () => {
    expect(truncate('あいうえおかきくけこ', 10)).toBe('あいうえ..');
    expect(truncate('短い', 10)).toBe('短い');
  });
});
