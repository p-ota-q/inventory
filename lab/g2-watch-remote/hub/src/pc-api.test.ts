import { describe, expect, it } from 'vitest';
import { SESSIONS_KEY } from './data';
import { currentFrame, entriesOf, initialState, recover, reduce, withData, type AppState } from './menu';
import { PC_NOT_CONFIGURED, PC_NOT_JSON, PcApi, PcApiError } from './pc-api';
import type { RemoteInput } from './input';
import { lineCount, pageCount, render } from './render';
import { settlePage } from './sources';

const T0 = 1_000_000;

describe('PC の行き先がないとき・PC ではない相手が答えたとき', () => {
  it('行き先がなければ、問い合わせずに「PC が未設定」で失敗する', async () => {
    let called = 0;
    const api = new PcApi({
      getToken: () => null,
      baseUrl: null,
      fetchFn: async () => {
        called += 1;
        return Response.json({});
      },
    });
    expect(api.configured).toBe(false);
    await expect(api.get('/claude/sessions')).rejects.toEqual(new PcApiError(0, PC_NOT_CONFIGURED));
    expect(called).toBe(0);
  });

  it('ブリッジを通すときは、合言葉が違うときの文を変えられる', async () => {
    const api = new PcApi({
      getToken: () => 'bridge',
      baseUrl: 'http://localhost:8787/pc',
      unauthorizedMessage: 'ブリッジの合言葉が違う',
      fetchFn: async () => Response.json({ error: 'token' }, { status: 401 }),
    });
    await expect(api.get('/health')).rejects.toEqual(new PcApiError(401, 'ブリッジの合言葉が違う'));
  });

  it('決まりの行き先は /api（PC の開発サーバーから読み込んだとき）', async () => {
    const urls: string[] = [];
    const api = new PcApi({
      getToken: () => null,
      fetchFn: async (input) => {
        urls.push(String(input));
        return Response.json({ ok: true });
      },
    });
    expect(api.configured).toBe(true);
    await expect(api.get('/health')).resolves.toEqual({ ok: true });
    expect(urls).toEqual(['/api/health']);
  });

  // 登録した版（0.1.0）では、/api がアプリ自身の置き場所に向き、HTML が 200 で返った
  it.each([
    ['HTML', () => new Response('<!doctype html><title>x</title>', { status: 200, headers: { 'Content-Type': 'text/html' } })],
    ['空', () => new Response('', { status: 200 })],
    ['null', () => Response.json(null)],
    ['数', () => Response.json(1)],
  ])('200 でも中身が JSON の入れ物でなければ失敗にする（%s）', async (_, respond) => {
    const api = new PcApi({ getToken: () => null, fetchFn: async () => respond() });
    await expect(api.get('/claude/sessions')).rejects.toEqual(new PcApiError(200, PC_NOT_JSON));
  });
});

describe('データの形が思っていたのと違っても止まらない', () => {
  function press(state: AppState, input: RemoteInput) {
    const result = reduce(
      state,
      { input, source: 'ring' },
      { now: T0, pageCount: (page) => pageCount(page, state), lineCount: (page) => lineCount(page, state) },
    );
    return { ...result, state: settlePage(result.state) };
  }
  const labels = (state: AppState) => entriesOf(state).map((entry) => ('label' in entry ? entry.label : entry.kind));

  /** 0.1.0 で止まったときと同じ: Claude Code の一覧が「読めた」のに、中身が null */
  function brokenSessions(state: AppState): AppState {
    return withData(state, SESSIONS_KEY, { status: 'ok', at: T0, value: null });
  }

  it('一番上の画面は、近道が作れなくても、いつもの項目を出して動かせる', () => {
    const state = brokenSessions(initialState(T0));
    expect(labels(state)).toContain('Claude Code');
    expect(() => render(state, { bridge: 'connected', now: T0 })).not.toThrow();
    const moved = press(state, 'scroll_down').state;
    expect(currentFrame(moved).cursor).toBe(1);
  });

  it('Claude Code を開くと「表示できない」を 1 行出し、ダブルタップで戻れる', () => {
    let state = brokenSessions(initialState(T0));
    const index = labels(state).indexOf('Claude Code');
    for (let i = 0; i < index; i += 1) state = press(state, 'scroll_down').state;
    state = press(state, 'tap').state;
    expect(currentFrame(state).menu.title).toBe('Claude Code');
    expect(labels(state)).toEqual(['← 戻る', expect.stringMatching(/^表示できない: /)]);
    expect(() => render(state, { bridge: 'connected', now: T0 })).not.toThrow();

    state = press(state, 'double_tap').state;
    expect(state.stack).toHaveLength(1);
  });

  it('PC が未設定なら、Claude Code を開いたときにそう出す', () => {
    let state = withData(initialState(T0), SESSIONS_KEY, { status: 'error', at: T0, message: PC_NOT_CONFIGURED });
    const index = labels(state).indexOf('Claude Code');
    for (let i = 0; i < index; i += 1) state = press(state, 'scroll_down').state;
    state = press(state, 'tap').state;
    expect(labels(state)).toEqual(['← 戻る', `読めない: ${PC_NOT_CONFIGURED}`]);
  });

  it('思わぬエラーのあとは、一番上の画面に戻し、読んだデータを捨てる', () => {
    let state = brokenSessions(initialState(T0));
    state = { ...state, stack: [...state.stack, { menu: { title: 'x', items: [] }, cursor: 3 }], page: { id: 'log', index: 2 } };
    const recovered = recover(state, new TypeError('boom'));
    expect(recovered.stack).toEqual([{ ...state.stack[0], cursor: 0 }]);
    expect(recovered.page).toBeNull();
    expect(recovered.voice).toBeNull();
    expect(recovered.data).toEqual({});
    expect(recovered.notice).toBe('エラーのため最初に戻った: boom');
  });
});
