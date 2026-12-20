import { describe, expect, it } from 'vitest';
import type { InputSource, RemoteInput } from './input';
import {
  AUTO_INTERVALS_MS,
  DEFAULT_DISPLAY,
  LOG_SIZE,
  MANUAL_PAUSE_MS,
  ROOT_MENU,
  SELECT_GRACE_MS,
  currentFrame,
  displayFromSaved,
  entriesOf,
  initialState,
  recover,
  reduce,
  tick,
  withNotes,
  withSplit,
  type AppState,
} from './menu';
import type { BridgeNote } from './notifications';
import { MAX_LINES, pageCount, render, renderSub } from './render';
import { applyLayout, byteLength, displayPx, MAX_CONTENT_BYTES } from './text';

const T0 = 1_000_000;

function press(state: AppState, input: RemoteInput, source: InputSource = 'watch', now = T0) {
  return reduce(state, { input, source }, { now, pageCount: (page) => pageCount(page, state) });
}

function run(inputs: RemoteInput[], source: InputSource = 'watch', start = initialState(T0)): AppState {
  return inputs.reduce((state, input) => press(state, input, source).state, start);
}

const ROOT_COUNT = ROOT_MENU.items.length;
const indexOf = (label: string) => ROOT_MENU.items.findIndex((item) => 'label' in item && item.label === label);
const NOTES_MENU = indexOf('通知');
const NAV_PAGE = indexOf('道案内');
const SETTINGS_MENU = indexOf('設定');
const CHECK_MENU = indexOf('確認用');

/** 一番上のメニューで、指定の位置まで手で動かして決定する */
function open(index: number, start = initialState(T0)): AppState {
  return run([...Array(index).fill('scroll_down'), 'tap'], 'watch', start);
}

/** 確認用 → 長い文（「← 戻る」「入力ログ」「ブリッジの状態」「文字の種類」の次）。9 行なので 2 ページある */
function openLongPage(): AppState {
  return run(['scroll_down', 'scroll_down', 'scroll_down', 'scroll_down', 'tap'], 'watch', open(CHECK_MENU));
}

function note(key: string, title: string, text: string, postedAt = T0): BridgeNote {
  return { key, app: 'line', title, text, postedAt };
}

function withMessages(state: AppState, messages: BridgeNote[], navigation: BridgeNote | null = null): AppState {
  return withNotes(state, { status: 'ok', messages, navigation });
}

describe('メニューの操作', () => {
  it('手で動かすと、末尾の次で先頭に戻り、先頭の前で末尾に行く', () => {
    expect(currentFrame(run(Array(ROOT_COUNT).fill('scroll_down'))).cursor).toBe(0);
    expect(currentFrame(run(['scroll_up'])).cursor).toBe(ROOT_COUNT - 1);
  });

  it('下の階層では先頭に「← 戻る」があり、決定すると前の位置に戻る', () => {
    expect(entriesOf(initialState(T0)).some((entry) => entry.kind === 'back')).toBe(false);
    const inSub = open(CHECK_MENU);
    expect(entriesOf(inSub)[0].kind).toBe('back');
    const back = press(inSub, 'tap').state;
    expect(back.stack).toHaveLength(1);
    expect(currentFrame(back).cursor).toBe(CHECK_MENU);
  });

  it('ページでは、決定で次のページ、最後のページで決定するとメニューに戻る', () => {
    let state = openLongPage();
    expect(state.page).toEqual({ id: 'long', index: 0, param: undefined });
    state = run(['tap'], 'watch', state);
    expect(state.page?.index).toBe(1);
    state = press(state, 'tap').state;
    expect(state.page).toBeNull();
    expect(currentFrame(state).cursor).toBe(4);
  });

  it('ページでは、戻るでもメニューに戻る', () => {
    expect(press(openLongPage(), 'double_tap').state.page).toBeNull();
  });

  it('R1 と Watch で、同じ操作は同じ動きになる', () => {
    const inputs: RemoteInput[] = ['scroll_up', 'tap', 'scroll_down', 'tap', 'tap', 'double_tap'];
    const byRing = run(inputs, 'ring');
    const byWatch = run(inputs, 'watch');
    expect(byWatch.stack).toEqual(byRing.stack);
    expect(byWatch.page).toEqual(byRing.page);
  });

  it('一番上の画面の戻るは、G2 からなら終了、Watch からなら案内だけ', () => {
    expect(press(initialState(T0), 'double_tap', 'ring').effect).toBe('exit');
    const fromWatch = press(initialState(T0), 'double_tap', 'watch');
    expect(fromWatch.effect).toBe('none');
    expect(fromWatch.state.notice).not.toBeNull();
    expect(press(fromWatch.state, 'scroll_down').state.notice).toBeNull();
  });

  it('入力の記録は新しい順に、決まった数だけ残す', () => {
    const state = run([...Array(LOG_SIZE + 2).fill('scroll_up'), 'scroll_down']);
    expect(state.log).toHaveLength(LOG_SIZE);
    expect(state.log[0]).toEqual({ input: 'scroll_down', source: 'watch' });
  });
});

describe('通知', () => {
  it('通知の一覧は、ブリッジから読んだ通知から作る', () => {
    const state = open(NOTES_MENU, withMessages(initialState(T0), [note('a', 'まこ', 'おはよう'), note('b', '母', '帰りは？')]));
    const entries = entriesOf(state);
    expect(entries.map((entry) => entry.kind)).toEqual(['back', 'page', 'page']);
    expect(entries[1]).toMatchObject({ label: 'まこ: おはよう', page: 'note', param: 'a' });
  });

  it('通知がないときは、理由の行だけを出す（選んでも何も起きない）', () => {
    const empty = open(NOTES_MENU, withNotes(initialState(T0), { status: 'no-token', messages: [], navigation: null }));
    expect(entriesOf(empty)[1]).toEqual({ kind: 'label', label: '合言葉が未設定（スマホで入れる）' });
    const pressed = run(['scroll_down', 'tap'], 'watch', empty);
    expect(pressed.page).toBeNull();
    expect(pressed.stack).toHaveLength(2);
  });

  it('通知を決定すると、その通知のページが開く', () => {
    const state = run(['scroll_down', 'tap'], 'watch', open(NOTES_MENU, withMessages(initialState(T0), [note('a', 'まこ', 'おはよう')])));
    expect(state.page).toEqual({ id: 'note', index: 0, param: 'a' });
    expect(render(state, { bridge: 'connected' }).split('\n').slice(1, 3)).toEqual(['まこ', 'おはよう']);
  });

  it('一覧を開いている間に通知が減っても、カーソルがはみ出さない', () => {
    let state = open(NOTES_MENU, withMessages(initialState(T0), [note('a', 'A', '1'), note('b', 'B', '2'), note('c', 'C', '3')]));
    state = run(['scroll_down', 'scroll_down', 'scroll_down'], 'watch', state);
    expect(currentFrame(state).cursor).toBe(3);
    state = withMessages(state, [note('a', 'A', '1')]);
    expect(currentFrame(state).cursor).toBe(1);
  });

  it('道案内のページに、いまの案内が出る。ナビ中でなければ案内の文', () => {
    const nav: BridgeNote = { key: 'n', app: 'maps', title: '200 m', text: '中央通りを右折', postedAt: T0 };
    const withNav = open(NAV_PAGE, withMessages(initialState(T0), [], nav));
    expect(render(withNav, { bridge: 'connected' }).split('\n').slice(1, 3)).toEqual(['200 m', '中央通りを右折']);
    const noNav = open(NAV_PAGE);
    expect(render(noNav, { bridge: 'connected' }).split('\n')[1]).toBe('ナビ中ではない');
  });

  it('ナビ中は、メニューの一番下の行に道案内を出す', () => {
    const nav: BridgeNote = { key: 'n', app: 'maps', title: '200 m', text: '中央通りを右折', postedAt: T0 };
    const lines = render(withMessages(initialState(T0), [], nav), { bridge: 'connected' }).split('\n');
    expect(lines[MAX_LINES - 1]).toBe('ナビ: 200 m 中央通りを右折');
  });
});

describe('自動送り', () => {
  const interval = initialState(T0).auto.intervalMs;

  it('間隔がたつと、カーソルが 1 つ進む。末尾の次は先頭', () => {
    let state = initialState(T0);
    expect(tick(state, T0 + interval - 1)).toBe(state);
    state = tick(state, T0 + interval);
    expect(currentFrame(state).cursor).toBe(1);
    for (let i = 2; i <= ROOT_COUNT; i++) state = tick(state, T0 + interval * i);
    expect(currentFrame(state).cursor).toBe(0);
  });

  it('決定するだけで、下の階層に入って「← 戻る」で戻れる（手首もリューズも使わない）', () => {
    let state = initialState(T0);
    let now = T0;
    for (let i = 0; i < CHECK_MENU; i++) {
      now += interval;
      state = tick(state, now);
    }
    now += 1_000; // 自動送りの直後ではない
    state = press(state, 'tap', 'watch', now).state;
    expect(state.stack).toHaveLength(2);
    expect(currentFrame(state).cursor).toBe(0); // 「← 戻る」
    state = press(state, 'tap', 'watch', now + 100).state;
    expect(state.stack).toHaveLength(1);
  });

  it('自動送りの直後の決定は、動く前の項目に当てる', () => {
    const moved = tick(initialState(T0), T0 + interval); // 0（Claude Code）→ 1（ニュース）
    const justAfter = press(moved, 'tap', 'watch', T0 + interval + SELECT_GRACE_MS - 1).state;
    expect(currentFrame(justAfter).menu.title).toBe('Claude Code'); // 0 番目を開いた
    const later = press(moved, 'tap', 'watch', T0 + interval + SELECT_GRACE_MS).state;
    expect(currentFrame(later).menu.title).toBe('ニュース'); // 1 番目を開いた
  });

  it('手で動かしたあとは、しばらく止まる', () => {
    const state = press(initialState(T0), 'scroll_down', 'watch', T0).state;
    expect(tick(state, T0 + MANUAL_PAUSE_MS - 1)).toBe(state);
    expect(currentFrame(tick(state, T0 + MANUAL_PAUSE_MS)).cursor).toBe(2);
  });

  it('ページを読んでいる間は止まる', () => {
    const state = open(NAV_PAGE);
    expect(state.page).not.toBeNull();
    expect(tick(state, T0 + 60_000)).toBe(state);
  });

  it('設定や長押しでオフにすると、止まる', () => {
    // 設定の先頭は「← 戻る」なので、1 つ下の「自動送り」を決定する
    const settings = run(['scroll_down', 'tap'], 'watch', open(SETTINGS_MENU));
    expect(settings.auto.enabled).toBe(false);
    expect(tick(settings, T0 + 60_000)).toBe(settings);

    const viaLongPress = press(initialState(T0), 'long_press', 'ring').state;
    expect(viaLongPress.auto.enabled).toBe(false);
    expect(viaLongPress.notice).toBe('自動送り: オフ');
    expect(press(viaLongPress, 'long_press').state.auto.enabled).toBe(true);
  });

  it('設定の「速さ」を決定するたびに、間隔が順に変わる', () => {
    let state = run(['scroll_down', 'scroll_down'], 'watch', open(SETTINGS_MENU));
    const seen: number[] = [];
    for (let i = 0; i < AUTO_INTERVALS_MS.length; i++) {
      state = press(state, 'tap').state;
      seen.push(state.auto.intervalMs);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([...AUTO_INTERVALS_MS]);
    expect(currentFrame(state).cursor).toBe(2); // 決定しても、同じ項目にいる
  });
});

describe('表示', () => {
  it('メニューは、見出し・カーソル・最後の入力を出す', () => {
    const state = run(['scroll_down', 'scroll_down'], 'watch', withMessages(initialState(T0), [note('a', 'A', '1')]));
    expect(render(state, { bridge: 'connected' }).split('\n')).toEqual([
      'G2 リモコン　ブリッジ OK　自動',
      '  Claude Code >',
      '  ニュース >',
      '> GitHub >',
      '  設定 >',
      '  使い方',
      '最後: Watch 下',
    ]);
    // 下の方の項目に動くと、見える範囲がずれる
    const lower = run(Array(5).fill('scroll_down'), 'watch', state);
    expect(render(lower, { bridge: 'connected' }).split('\n').slice(1, 6)).toEqual([
      '  設定 >',
      '  使い方',
      '  通知（1） >',
      '  道案内',
      '> 確認用 >',
    ]);
  });

  it('設定には、いまの値が出る', () => {
    const lines = render(open(SETTINGS_MENU), { bridge: 'offline' }).split('\n');
    expect(lines[0]).toBe('設定　ブリッジ なし　自動');
    expect(lines.slice(1, 6)).toEqual(['> ← 戻る', '  自動送り: オン', '  自動送りの速さ: 1.5 秒', '  会話の空行: あり', '  1 画面の量: 最大']);
  });

  it('会話の空行と 1 画面の量は、決定で切り替わる', () => {
    const settings = open(SETTINGS_MENU);
    const spacing = run(['scroll_down', 'scroll_down', 'scroll_down', 'tap'], 'watch', settings);
    expect(spacing.display).toEqual({ spacing: false, amount: 'max', split: false });
    // 最大 → ふつう → 多め → 最大 と回る
    const normal = run(['scroll_down', 'tap'], 'watch', spacing);
    expect(normal.display).toEqual({ spacing: false, amount: 'normal', split: false });
    const dense = run(['tap'], 'watch', normal);
    expect(dense.display.amount).toBe('dense');
    expect(render(dense, { bridge: 'offline' }).split('\n').slice(4, 6)).toEqual(['  会話の空行: なし', '> 1 画面の量: 多め']);
    expect(run(['tap'], 'watch', dense).display.amount).toBe('max');
  });

  it('1 画面の量が多めでも、9 行に収める', () => {
    applyLayout('dense');
    try {
      const base = run(Array(LOG_SIZE).fill('scroll_down'));
      for (const screen of [base, open(CHECK_MENU, base), open(SETTINGS_MENU, base), { ...base, page: { id: 'howto' as const, index: 0 } }]) {
        const lines = render(screen, { bridge: 'connecting' }).split('\n');
        expect(lines.length).toBeLessThanOrEqual(9);
      }
      // メニューの項目は 7 つまで出る
      expect(render(base, { bridge: 'connecting' }).split('\n').filter((line) => /^[ >] /.test(line))).toHaveLength(7);
    } finally {
      applyLayout('normal');
    }
  });

  it('どの画面も 7 行に収める（はみ出すとスワイプが毎回届かなくなる）', () => {
    const long = 'とても長いメッセージ。'.repeat(20);
    const notes = Array.from({ length: 8 }, (_, i) => note(`k${i}`, `送り主${i}`, long));
    const base = withMessages(run(Array(LOG_SIZE).fill('scroll_down')), notes, note('n', '200 m', long));
    const screens: AppState[] = [base, open(CHECK_MENU, base), open(SETTINGS_MENU, base), open(NOTES_MENU, base)];
    for (const id of ['log', 'bridge', 'howto', 'font', 'long', 'nav'] as const) {
      for (let index = 0; index < 4; index++) screens.push({ ...base, page: { id, index } });
    }
    for (let index = 0; index < 8; index++) screens.push({ ...base, page: { id: 'note', index, param: 'k0' } });
    for (const screen of screens) {
      expect(render(screen, { bridge: 'connecting' }).split('\n').length).toBeLessThanOrEqual(MAX_LINES);
    }
  });

  it('最大でも、どの画面も 10 行・幅 560px・999 バイトに収める', () => {
    applyLayout('max');
    try {
      const long = 'とても長いメッセージ。'.repeat(20) + ' const value = getMaximumWidthOfTheWindow(MMMMMMMM);';
      const notes = Array.from({ length: 8 }, (_, i) => note(`k${i}`, `送り主${i}`, long));
      const base = withMessages(run(Array(LOG_SIZE).fill('scroll_down')), notes, note('n', '200 m', long));
      const screens: AppState[] = [base, open(CHECK_MENU, base), open(SETTINGS_MENU, base), open(NOTES_MENU, base)];
      for (const id of ['log', 'bridge', 'howto', 'font', 'edge', 'long', 'nav'] as const) {
        for (let index = 0; index < 4; index++) screens.push({ ...base, page: { id, index } });
      }
      for (let index = 0; index < 8; index++) screens.push({ ...base, page: { id: 'note', index, param: 'k0' } });
      for (const screen of screens) {
        const content = render(screen, { bridge: 'connecting' });
        const lines = content.split('\n');
        expect(lines.length).toBeLessThanOrEqual(10);
        for (const line of lines) expect(displayPx(line), line).toBeLessThanOrEqual(560);
        expect(byteLength(content)).toBeLessThanOrEqual(MAX_CONTENT_BYTES);
      }
      // メニューの項目は 8 つまで出る
      expect(render(base, { bridge: 'connecting' }).split('\n').filter((line) => /^[ >] /.test(line))).toHaveLength(8);
    } finally {
      applyLayout('normal');
    }
  });

  it('画面の端は、いまの量の行と幅をいっぱいまで使う', () => {
    applyLayout('max');
    try {
      const lines = render({ ...initialState(T0), page: { id: 'edge', index: 0 } }, { bridge: 'connected' }).split('\n');
      expect(lines[0]).toBe('画面の端（10 行・全角 27 字）');
      expect(lines).toHaveLength(10);
      expect(lines[1].startsWith('2行目')).toBe(true);
      expect(lines[8].startsWith('9行目')).toBe(true);
      for (const line of lines.slice(1, 9)) {
        expect(line.endsWith('｜')).toBe(true);
        expect(displayPx(line)).toBeGreaterThan(520);
        expect(displayPx(line)).toBeLessThanOrEqual(540);
      }
    } finally {
      applyLayout('normal');
    }
  });
});

describe('画面を 2 つに分ける', () => {
  it('設定で分けると、小さい窓は一番上のメニューから始まる。やめると消える', () => {
    const settings = open(SETTINGS_MENU);
    const split = run(['scroll_down', 'scroll_down', 'scroll_down', 'scroll_down', 'scroll_down', 'tap'], 'watch', settings);
    expect(split.display.split).toBe(true);
    expect(split.other).toEqual({ stack: [{ menu: ROOT_MENU, cursor: 0 }], page: null });
    expect(render(split, { bridge: 'offline' }).split('\n')).toContain('> 画面を分ける: あり');
    const off = run(['tap'], 'watch', split);
    expect(off.display.split).toBe(false);
    expect(off.other).toBeNull();
  });

  it('長押しで、大きい窓と小さい窓の位置を入れ替える。分けていないときは自動送りのオン・オフ', () => {
    const reading = withSplit(open(CHECK_MENU), true);
    const swapped = run(['long_press'], 'ring', reading);
    expect(swapped.stack).toEqual(reading.other?.stack);
    expect(swapped.other?.stack).toEqual(reading.stack);
    expect(swapped.auto.enabled).toBe(reading.auto.enabled);
    expect(run(['long_press'], 'ring', swapped).stack).toEqual(reading.stack);
    expect(run(['long_press'], 'ring', open(CHECK_MENU)).auto.enabled).toBe(!initialState(T0).auto.enabled);
  });

  it('分けると、大きい窓は 7 行（最大）、小さい窓は 3 行で、幅と大きさも収める', () => {
    applyLayout('max', true);
    try {
      const state = withSplit(run(Array(LOG_SIZE).fill('scroll_down')), true);
      const screens = [state, open(CHECK_MENU, state), { ...state, page: { id: 'howto' as const, index: 0 } }, { ...state, page: { id: 'edge' as const, index: 0 } }];
      for (const screen of screens) {
        for (const view of [screen, run(['long_press'], 'ring', screen)]) {
          const main = render(view, { bridge: 'connecting' });
          const sub = renderSub(view, { bridge: 'connecting' });
          expect(main.split('\n').length).toBeLessThanOrEqual(7);
          expect(sub.split('\n').length).toBeLessThanOrEqual(3);
          for (const line of [...main.split('\n'), ...sub.split('\n')]) expect(displayPx(line), line).toBeLessThanOrEqual(560);
          expect(byteLength(main)).toBeLessThanOrEqual(MAX_CONTENT_BYTES);
          expect(byteLength(sub)).toBeLessThanOrEqual(MAX_CONTENT_BYTES);
        }
      }
      // 小さい窓のメニューは、見出しとカーソルのある項目から出す
      const swapped = run(['long_press'], 'ring', withSplit(open(CHECK_MENU), true));
      expect(renderSub(swapped, { bridge: 'connecting' }).split('\n')).toEqual(['確認用', '> ← 戻る', '  入力ログ']);
    } finally {
      applyLayout('normal');
    }
  });

  it('エラーで最初に戻るときは、小さい窓も一番上に戻す', () => {
    const state = withSplit({ ...open(CHECK_MENU), other: { stack: open(CHECK_MENU).stack, page: null } }, true);
    const recovered = recover(state, new Error('x'));
    expect(recovered.other).toEqual({ stack: [{ menu: ROOT_MENU, cursor: 0 }], page: null });
  });
});

describe('表示の設定を読む', () => {
  it('前の版で「多め」を選んでいた人は多めのまま、ほかは最大にする', () => {
    expect(displayFromSaved({ spacing: false, dense: true })).toEqual({ spacing: false, amount: 'dense', split: false });
    expect(displayFromSaved({ spacing: true, dense: false })).toEqual({ spacing: true, amount: 'max', split: false });
    expect(displayFromSaved({ spacing: true, amount: 'normal', split: true })).toEqual({ spacing: true, amount: 'normal', split: true });
    expect(displayFromSaved({ amount: 'huge' })).toEqual(DEFAULT_DISPLAY);
    expect(displayFromSaved(null)).toEqual(DEFAULT_DISPLAY);
  });
});
