import { describe, expect, it } from 'vitest';
import type { InputSource, RemoteInput } from './input';
import { LOG_SIZE, ROOT_MENU, currentFrame, entriesOf, initialState, reduce, type AppState } from './menu';
import { MAX_LINES, render } from './render';

function press(state: AppState, input: RemoteInput, source: InputSource = 'watch') {
  return reduce(state, { input, source });
}

function run(inputs: RemoteInput[], source: InputSource = 'watch', start = initialState()): AppState {
  return inputs.reduce((state, input) => press(state, input, source).state, start);
}

const ROOT_COUNT = ROOT_MENU.items.length;
/** 一番上の「表示のテスト」（下の階層）の位置 */
const TEST_MENU_INDEX = ROOT_MENU.items.findIndex((item) => item.kind === 'menu');

describe('メニュー', () => {
  it('下は末尾の次で先頭に戻り、上は先頭の前で末尾に行く', () => {
    expect(currentFrame(run(Array(ROOT_COUNT).fill('scroll_down'))).cursor).toBe(0);
    expect(currentFrame(run(['scroll_up'])).cursor).toBe(ROOT_COUNT - 1);
  });

  it('一番上の階層には「← 戻る」を置かず、下の階層では先頭に置く', () => {
    expect(entriesOf(initialState()).some((entry) => entry.kind === 'back')).toBe(false);
    const inSub = run([...Array(TEST_MENU_INDEX).fill('scroll_down'), 'tap']);
    expect(entriesOf(inSub)[0].kind).toBe('back');
  });

  it('「次へ」と「決定」だけで、下の階層に入って戻れる。戻ると前の位置にいる', () => {
    // 片手モード: ピンチ＝下、手首＝タップ
    let state = run([...Array(TEST_MENU_INDEX).fill('scroll_down'), 'tap']);
    expect(state.stack).toHaveLength(2);
    expect(currentFrame(state).cursor).toBe(0); // 「← 戻る」
    state = press(state, 'tap').state;
    expect(state.stack).toHaveLength(1);
    expect(currentFrame(state).cursor).toBe(TEST_MENU_INDEX);
  });

  it('「次へ」と「決定」だけで、ページを開いて、送って、戻れる', () => {
    // 表示のテスト → 長い文（「← 戻る」「文字の種類」の次）
    let state = run([...Array(TEST_MENU_INDEX).fill('scroll_down'), 'tap', 'scroll_down', 'scroll_down', 'tap']);
    expect(state.page).toEqual({ id: 'long', index: 0 });
    state = press(state, 'scroll_down').state;
    expect(state.page?.index).toBe(1);
    state = press(state, 'tap').state;
    expect(state.page).toBeNull();
    expect(currentFrame(state).cursor).toBe(2);
  });

  it('R1 と Watch で、同じ操作は同じ動きになる', () => {
    const inputs: RemoteInput[] = ['scroll_down', 'scroll_down', 'tap', 'scroll_down', 'tap', 'scroll_down', 'double_tap'];
    const byRing = run(inputs, 'ring');
    const byWatch = run(inputs, 'watch');
    expect(byWatch.stack).toEqual(byRing.stack);
    expect(byWatch.page).toEqual(byRing.page);
  });

  it('ダブルタップは一つ上に戻る。一番上では、G2 からなら終了、Watch からなら案内だけ', () => {
    const inSub = run([...Array(TEST_MENU_INDEX).fill('scroll_down'), 'tap']);
    expect(press(inSub, 'double_tap').state.stack).toHaveLength(1);
    expect(press(initialState(), 'double_tap', 'ring').effect).toBe('exit');
    const fromWatch = press(initialState(), 'double_tap', 'watch');
    expect(fromWatch.effect).toBe('none');
    expect(fromWatch.state.notice).not.toBeNull();
    // 案内は次の操作で消える
    expect(press(fromWatch.state, 'scroll_down').state.notice).toBeNull();
  });

  it('入力の記録は新しい順に、決まった数だけ残す', () => {
    const state = run([...Array(LOG_SIZE + 2).fill('long_press'), 'scroll_down']);
    expect(state.log).toHaveLength(LOG_SIZE);
    expect(state.log[0]).toEqual({ input: 'scroll_down', source: 'watch' });
  });
});

describe('表示', () => {
  it('メニューは、見出し・カーソル・最後の入力を出す', () => {
    const state = run(['scroll_down', 'scroll_down']);
    expect(render(state, { bridge: 'connected' }).split('\n')).toEqual([
      'G2 リモコン　ブリッジ OK',
      '  入力ログ',
      '  ブリッジの状態',
      '> 表示のテスト >',
      '  使い方',
      '',
      '最後: Watch 下',
    ]);
  });

  it('下の階層では「← 戻る」が先頭に出る', () => {
    const state = run([...Array(TEST_MENU_INDEX).fill('scroll_down'), 'tap']);
    const lines = render(state, { bridge: 'offline' }).split('\n');
    expect(lines[0]).toBe('表示のテスト　ブリッジ なし');
    expect(lines[1]).toBe('> ← 戻る');
  });

  it('複数ページの見出しにページ数が出て、最後の次は最初に戻る', () => {
    let state = run([...Array(TEST_MENU_INDEX).fill('scroll_down'), 'tap', 'scroll_down', 'scroll_down', 'tap']);
    expect(render(state, { bridge: 'connected' }).split('\n')[0]).toBe('長い文（1/3）');
    state = run(['scroll_down', 'scroll_down', 'scroll_down'], 'watch', state);
    expect(render(state, { bridge: 'connected' }).split('\n')[0]).toBe('長い文（1/3）');
  });

  it('どの画面も 7 行に収める（はみ出すとスワイプが毎回届かなくなる）', () => {
    let state = run(Array(LOG_SIZE).fill('tap').flatMap(() => ['tap', 'tap'] as RemoteInput[]));
    const screens: AppState[] = [state];
    for (const id of ['log', 'bridge', 'howto', 'font', 'long'] as const) {
      for (let index = 0; index < 3; index++) screens.push({ ...state, page: { id, index } });
    }
    state = run([...Array(TEST_MENU_INDEX).fill('scroll_down'), 'tap']);
    screens.push(state);
    for (const screen of screens) {
      expect(render(screen, { bridge: 'offline' }).split('\n').length).toBeLessThanOrEqual(MAX_LINES);
    }
  });
});
