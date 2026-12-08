import { describe, expect, it } from 'vitest';
import type { InputSource, RemoteInput } from './input';
import { LOG_SIZE, MENU_ITEMS, initialState, reduce, type AppState } from './menu';
import { render } from './render';

function press(state: AppState, input: RemoteInput, source: InputSource = 'watch') {
  return reduce(state, { input, source });
}

describe('reduce', () => {
  it('上下でカーソルが動き、端で止まる', () => {
    let state = initialState();
    state = press(state, 'scroll_up').state;
    expect(state.cursor).toBe(0);
    for (let i = 0; i < 10; i++) state = press(state, 'scroll_down').state;
    expect(state.cursor).toBe(MENU_ITEMS.length - 1);
  });

  it('タップで開き、タップかダブルタップで戻る', () => {
    let state = press(initialState(), 'scroll_down').state;
    state = press(state, 'tap').state;
    expect(state.screen).toEqual({ kind: 'detail', itemId: MENU_ITEMS[1].id });
    expect(press(state, 'tap').state.screen).toEqual({ kind: 'menu' });
    expect(press(state, 'double_tap', 'ring').state.screen).toEqual({ kind: 'menu' });
  });

  it('R1 と Watch で、同じ操作は同じ動きになる', () => {
    const inputs: RemoteInput[] = ['scroll_down', 'scroll_down', 'tap', 'scroll_up', 'tap', 'scroll_up'];
    const run = (source: InputSource) =>
      inputs.reduce((state, input) => press(state, input, source).state, initialState());
    const byRing = run('ring');
    const byWatch = run('watch');
    expect(byWatch.cursor).toBe(byRing.cursor);
    expect(byWatch.screen).toEqual(byRing.screen);
  });

  it('一番上の画面のダブルタップは、G2 からなら終了、Watch からなら案内だけ', () => {
    expect(press(initialState(), 'double_tap', 'ring').effect).toBe('exit');
    expect(press(initialState(), 'double_tap', 'temple_r').effect).toBe('exit');
    const fromWatch = press(initialState(), 'double_tap', 'watch');
    expect(fromWatch.effect).toBe('none');
    expect(fromWatch.state.notice).not.toBeNull();
    // 案内は次の操作で消える
    expect(press(fromWatch.state, 'scroll_down').state.notice).toBeNull();
  });

  it('入力の記録は新しい順に、決まった数だけ残す', () => {
    let state = initialState();
    for (let i = 0; i < LOG_SIZE + 2; i++) state = press(state, 'long_press').state;
    state = press(state, 'scroll_down', 'ring').state;
    expect(state.log).toHaveLength(LOG_SIZE);
    expect(state.log[0]).toEqual({ input: 'scroll_down', source: 'ring' });
  });
});

describe('render', () => {
  it('メニューは、カーソルと最後の入力を出す', () => {
    const state = press(press(initialState(), 'scroll_down').state, 'scroll_down').state;
    const text = render(state, { bridge: 'connected' });
    expect(text.split('\n')).toEqual([
      'G2 Remote   bridge: OK',
      '  Input log',
      '  Font test',
      '> Bridge status',
      '  How to use',
      '',
      'last: Watch scroll_down',
    ]);
  });

  it('どの画面も 7 行に収める（はみ出すとスワイプが毎回届かなくなる）', () => {
    let state = initialState();
    for (let i = 0; i < LOG_SIZE; i++) state = reduce(state, { input: 'tap', source: 'watch', latencyMs: 120 }).state;
    for (const [index] of MENU_ITEMS.entries()) {
      const opened: AppState = { ...state, cursor: index, screen: { kind: 'detail', itemId: MENU_ITEMS[index].id } };
      expect(render(opened, { bridge: 'offline' }).split('\n').length).toBeLessThanOrEqual(7);
    }
    expect(render(state, { bridge: 'offline' }).split('\n').length).toBeLessThanOrEqual(7);
  });
});
