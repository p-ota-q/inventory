import { describe, expect, it } from 'vitest';
import type { Prototype, Screen, StepAction } from '../src/prototype';
import { applyAction, currentView, overlayPosition, startAt } from '../src/viewer-state';

function screen(id: string, width: number, height: number, position?: string): Screen {
  const overlay = position === undefined ? null : { position, background: null, closeOutside: true };
  return { id, name: id, width, height, hotspots: [], timer: null, overlay };
}

const prototype: Prototype = {
  starts: [{ name: 'a', screenId: 'a' }],
  screens: [screen('a', 100, 200), screen('b', 100, 200), screen('o', 50, 40, 'BOTTOM_CENTER'), screen('p', 20, 20, 'CENTER')],
};

/** 動きを順に行い、最後の様子を「土台+重ねた画面」の文字にする */
function play(...actions: StepAction[]): string {
  const history = actions.reduce((h, a) => applyAction(prototype, h, a, { x: 0, y: 0 }), startAt('a'));
  const view = currentView(history);
  return [view.base, ...view.overlays.map((o) => o.id)].join('+');
}

const toB: StepAction = { type: 'navigate', to: 'b' };
const openO: StepAction = { type: 'overlay', to: 'o' };
const openP: StepAction = { type: 'overlay', to: 'p' };
const back: StepAction = { type: 'back' };
const close: StepAction = { type: 'close' };

describe('viewer-state', () => {
  it('移る・戻る', () => {
    expect(play(toB)).toBe('b');
    expect(play(toB, back)).toBe('a');
    expect(play(back)).toBe('a');
  });

  it('重ねて開く・閉じる・戻る', () => {
    expect(play(openO, openP)).toBe('a+o+p');
    expect(play(openO, openP, close)).toBe('a+o');
    expect(play(openO, back)).toBe('a');
    expect(play(close)).toBe('a');
  });

  it('閉じたあとの「戻る」で、また開かない', () => {
    expect(play(toB, openO, close, back)).toBe('a');
  });

  it('重ねた画面から移って戻ると、土台の画面に戻る', () => {
    expect(play(openO, openP, toB)).toBe('b');
    expect(play(openO, openP, toB, back)).toBe('a');
  });

  it('入れ替えは「戻る」に残さない', () => {
    expect(play({ type: 'swap', to: 'b' }, back)).toBe('b');
    expect(play(openO, { type: 'swap', to: 'p' })).toBe('a+p');
    expect(play(openO, { type: 'swap', to: 'p' }, back)).toBe('a');
  });

  it('重ねる位置を、設定に合わせる', () => {
    const [a, , o, p] = prototype.screens;
    const at = (position: string): unknown => overlayPosition(a, screen('q', 20, 20, position), { x: 5, y: 5 }, { x: 10, y: 20 });
    expect(overlayPosition(a, o, { x: 0, y: 0 })).toEqual({ x: 25, y: 160 });
    expect(overlayPosition(a, p, { x: 0, y: 0 })).toEqual({ x: 40, y: 90 });
    expect(at('TOP_RIGHT')).toEqual({ x: 80, y: 0 });
    expect(at('BOTTOM_LEFT')).toEqual({ x: 0, y: 180 });
    expect(at('MANUAL')).toEqual({ x: 15, y: 25 });
  });
});
