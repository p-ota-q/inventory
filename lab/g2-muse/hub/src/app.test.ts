import { OsEventTypeList, type EvenHubEvent } from '@evenrealities/even_hub_sdk';
import { describe, expect, it } from 'vitest';
import { initialState, onAudio, onInput, onLink, onServer, render, type AppState, type Input } from './app.ts';
import { inputFromHubEvent } from './input.ts';
import { toPcmBytes } from './pcm.ts';
import { charUnits, LINE_UNITS, truncate, wrapText } from './text.ts';

const online = (): AppState => onServer(initialState('connecting'), { type: 'ready', maxTurnSeconds: 30, turnsLeftToday: 5 }).state;

function press(state: AppState, ...inputs: Input[]): AppState {
  return inputs.reduce((current, input) => onInput(current, input).state, state);
}

function units(line: string): number {
  return Array.from(line).reduce((sum, char) => sum + charUnits(char), 0);
}

describe('操作と返事の流れ', () => {
  it('タップで聞き始め、もう一度で送る（マイクは話す間だけ開ける）', () => {
    const start = onInput(online(), 'tap');
    expect(start.state.phase).toBe('listening');
    expect(start.effects).toEqual([
      { type: 'mic', on: true },
      { type: 'send', command: 'start' },
    ]);

    const stop = onInput(start.state, 'tap');
    expect(stop.state.phase).toBe('thinking');
    expect(stop.effects).toEqual([
      { type: 'mic', on: false },
      { type: 'send', command: 'stop' },
    ]);
  });

  it('マイクの音が届くまでは「準備中」、届いたら「聞いています」', () => {
    const opening = press(online(), 'tap');
    expect(render(opening).split('\n')[0]).toBe('○ マイクを準備しています');
    const live = onAudio(opening).state;
    expect(render(live).split('\n')[0]).toBe('● 聞いています');
    // 聞いていないときに届いた音は、表示を変えない
    expect(onAudio(online()).state.micLive).toBe(false);
  });

  it('つながっていなければ、マイクを開けない', () => {
    const step = onInput(initialState('offline'), 'tap');
    expect(step.effects).toEqual([]);
    expect(render(step.state)).toContain('つながっていません');
    expect(onInput(initialState('no-token'), 'tap').state.notice).toBe('合言葉を入れてください');
  });

  it('答えが少しずつ届き、終わったら待ちに戻る', () => {
    let state = onAudio(press(online(), 'tap')).state;
    state = onServer(state, { type: 'partial', text: '東京の' }).state;
    expect(render(state)).toContain('東京の');
    state = press(state, 'tap');
    state = onServer(state, { type: 'heard', text: '東京の天気は？' }).state;
    state = onServer(state, { type: 'answer.delta', text: '晴れ' }).state;
    expect(state.phase).toBe('answering');
    state = onServer(state, { type: 'answer.delta', text: 'です。' }).state;
    state = onServer(state, { type: 'answer.done' }).state;
    expect(state.phase).toBe('idle');
    expect(state.turnsLeft).toBe(4);
    const screen = render(state).split('\n');
    expect(screen[0]).toBe('「東京の天気は？」');
    expect(screen[1]).toBe('晴れです。');
  });

  it('ダブルタップ: 話している途中なら取りやめ、待っているときは閉じる', () => {
    const listening = press(online(), 'tap');
    const cancel = onInput(listening, 'double_tap');
    expect(cancel.state.phase).toBe('idle');
    expect(cancel.effects).toEqual([
      { type: 'mic', on: false },
      { type: 'send', command: 'cancel' },
    ]);
    expect(onInput(online(), 'double_tap').effects).toEqual([{ type: 'exit' }]);
  });

  it('長押しで新しい話題にする（待っているときだけ）', () => {
    expect(onInput(online(), 'long_press').effects).toEqual([{ type: 'send', command: 'reset' }]);
    expect(onInput(press(online(), 'tap'), 'long_press').effects).toEqual([]);
  });

  it('長い答えはページに分け、届く間は最後のページを追う。スクロールしたら追わない', () => {
    let state = onServer(press(online(), 'tap', 'tap'), { type: 'heard', text: '質問' }).state;
    state = onServer(state, { type: 'answer.delta', text: 'あ'.repeat(20 * 12) }).state;
    expect(state.page).toBe(2);
    expect(render(state).split('\n').at(-1)).toContain('3/3');
    state = press(state, 'scroll_up');
    state = onServer(state, { type: 'answer.delta', text: 'い'.repeat(20 * 5) }).state;
    expect(state.page).toBe(1);
    state = press(state, 'scroll_down', 'scroll_down', 'scroll_down');
    expect(state.page).toBe(3);
  });

  it('エラーや切断のときは、聞いている途中でもマイクを閉じる', () => {
    const listening = press(online(), 'tap');
    const error = onServer(listening, { type: 'error', code: 'asr', message: '文字にできませんでした' });
    expect(error.effects).toEqual([{ type: 'mic', on: false }]);
    expect(render(error.state)).toContain('文字にできませんでした');

    const dropped = onLink(listening, 'offline');
    expect(dropped.effects).toEqual([{ type: 'mic', on: false }]);
    expect(dropped.state.phase).toBe('idle');

    const auth = onServer(online(), { type: 'error', code: 'auth', message: '合言葉が違います' });
    expect(auth.state.link).toBe('no-token');
  });

  it('取りやめたあとに遅れて届いた答えは出さない', () => {
    const cancelled = press(onServer(press(online(), 'tap', 'tap'), { type: 'heard', text: '質問' }).state, 'double_tap');
    const late = onServer(cancelled, { type: 'answer.delta', text: '遅れた答え' }).state;
    expect(late.answer).toBe('');
  });

  it('どの画面も 7 行・1 行全角 20 字に収まる', () => {
    let state = onServer(onAudio(press(online(), 'tap')).state, { type: 'partial', text: 'これはとても長い問いかけです。'.repeat(10) }).state;
    const screens = [render(initialState('no-token')), render(initialState('offline')), render(online()), render(state)];
    state = onServer(press(state, 'tap'), { type: 'heard', text: '長い'.repeat(40) }).state;
    state = onServer(state, { type: 'answer.delta', text: 'Muse Spark is a model. '.repeat(20) }).state;
    screens.push(render(state), render(onServer(state, { type: 'answer.done' }).state));
    for (const screen of screens) {
      const lines = screen.split('\n');
      expect(lines).toHaveLength(7);
      for (const line of lines) expect(units(line)).toBeLessThanOrEqual(LINE_UNITS + 2);
    }
  });
});

describe('文の組み方', () => {
  it('句読点を行の頭に置かない', () => {
    const lines = wrapText(`${'あ'.repeat(20)}。次の文`);
    expect(lines).toEqual([`${'あ'.repeat(20)}。`, '次の文']);
  });

  it('1 行に収まらなければ … で切る', () => {
    expect(units(truncate('い'.repeat(30)))).toBeLessThanOrEqual(LINE_UNITS);
    expect(truncate('短い')).toBe('短い');
  });
});

describe('toPcmBytes', () => {
  it('Uint8Array・数の配列・base64 のどれでも受ける', () => {
    expect(Array.from(toPcmBytes(new Uint8Array([1, 2]))!)).toEqual([1, 2]);
    expect(Array.from(toPcmBytes([3, 4])!)).toEqual([3, 4]);
    expect(Array.from(toPcmBytes(btoa(String.fromCharCode(5, 6)))!)).toEqual([5, 6]);
  });

  it('空や形の違うものは捨てる', () => {
    expect(toPcmBytes(new Uint8Array())).toBeNull();
    expect(toPcmBytes([1, 999])).toBeNull();
    expect(toPcmBytes('%%%')).toBeNull();
    expect(toPcmBytes({})).toBeNull();
  });
});

describe('inputFromHubEvent', () => {
  const event = (fields: Record<string, unknown>) => fields as unknown as EvenHubEvent;

  it('タップ（eventType が省かれたもの）・ダブルタップ・長押し・スワイプ', () => {
    expect(inputFromHubEvent(event({ sysEvent: {} }))).toBe('tap');
    expect(inputFromHubEvent(event({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } }))).toBe('double_tap');
    expect(inputFromHubEvent(event({ sysEvent: { eventType: OsEventTypeList.LONG_PRESS_EVENT } }))).toBe('long_press');
    expect(inputFromHubEvent(event({ textEvent: { eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT } }))).toBe('scroll_down');
    expect(inputFromHubEvent(event({ audioEvent: { audioPcm: new Uint8Array([1]) } }))).toBeNull();
  });
});
