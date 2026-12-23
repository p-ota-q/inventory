import { describe, expect, it } from 'vitest';
import { buildPrototype, toSeconds } from '../src/build-prototype';
import type { RawAction, RawReaction, RawScreen } from '../src/build-prototype';

const overlay = { position: 'CENTER', background: null, closeOutside: false };

function screen(id: string, reactions: RawReaction[] = [], x = 0): RawScreen {
  return { id, name: `画面${id}`, x, y: 0, width: 100, height: 200, overlay, reactions };
}

function go(to: string, navigation = 'NAVIGATE'): RawAction {
  return { type: 'NODE', destinationId: to, navigation };
}

function click(...actions: RawAction[]): RawReaction {
  return { rect: { x: 10, y: 10, width: 20, height: 20 }, label: '押す', trigger: { type: 'ON_CLICK' }, actions };
}

const base = { selectedId: null, scope: 'reachable' as const };

describe('buildPrototype', () => {
  it('開始点からたどれる画面だけを、近い順に入れる', () => {
    const result = buildPrototype({
      ...base,
      screens: [screen('x'), screen('b'), screen('a', [click(go('b'))])],
      starts: [{ nodeId: 'a', name: '流れ' }],
    });
    expect(result.prototype.screens.map((s) => s.name)).toEqual(['画面a', '画面b']);
    expect(result.prototype.starts).toEqual([{ name: '流れ', screenId: 's1' }]);
    expect(result.prototype.screens[0].hotspots[0].actions).toEqual([{ type: 'navigate', to: 's2' }]);
    expect(result.figmaIds.get('s2')).toBe('b');
    expect(result.notes).toEqual(['開始点からたどれない画面を 1 個省いた']);
  });

  it('すべてを選ぶと、たどれない画面も後ろに入れる', () => {
    const result = buildPrototype({
      ...base,
      scope: 'all',
      screens: [screen('x'), screen('a')],
      starts: [{ nodeId: 'a', name: 'a' }],
    });
    expect(result.prototype.screens.map((s) => s.name)).toEqual(['画面a', '画面x']);
  });

  it('開始点がなければ、選んでいる画面、なければ左の画面から始める', () => {
    const screens = [screen('右', [], 500), screen('左', [], 0)];
    const first = (selectedId: string | null): string =>
      buildPrototype({ ...base, screens, starts: [], selectedId }).prototype.screens[0].name;
    expect(first(null)).toBe('画面左');
    expect(first('右')).toBe('画面右');
  });

  it('はみ出した場所は画面の中に切り、外の場所は省く', () => {
    const outside = { ...click({ type: 'BACK' }), rect: { x: 150, y: 0, width: 10, height: 10 } };
    const partly = { ...click({ type: 'BACK' }), rect: { x: 90, y: -5, width: 50, height: 10 } };
    const result = buildPrototype({ ...base, screens: [screen('a', [outside, partly])], starts: [] });
    expect(result.prototype.screens[0].hotspots).toMatchObject([{ x: 90, y: 0, width: 10, height: 5 }]);
    expect(result.notes.join()).toContain('押せない場所を 1 個省いた');
  });

  it('画面全体のつながりは一番下に敷く', () => {
    const whole = { ...click({ type: 'CLOSE' }), rect: null };
    const result = buildPrototype({ ...base, screens: [screen('a', [click({ type: 'BACK' }), whole])], starts: [] });
    expect(result.prototype.screens[0].hotspots.map((h) => h.actions[0].type)).toEqual(['close', 'back']);
    expect(result.prototype.screens[0].hotspots[0]).toMatchObject({ x: 0, y: 0, width: 100, height: 200 });
  });

  it('重ねて開く画面だけに、重ね方を残す', () => {
    const result = buildPrototype({
      ...base,
      screens: [screen('a', [click(go('b', 'OVERLAY'))]), screen('b')],
      starts: [{ nodeId: 'a', name: 'a' }],
    });
    expect(result.prototype.screens.map((s) => s.overlay)).toEqual([null, overlay]);
  });

  it('時間で進む動きを入れ、対応していないものは数えて知らせる', () => {
    const timer: RawReaction = { ...click(go('b')), rect: null, trigger: { type: 'AFTER_TIMEOUT', timeout: 0.8 } };
    const hover: RawReaction = { ...click(go('c')), trigger: { type: 'ON_HOVER' } };
    const result = buildPrototype({
      ...base,
      screens: [screen('a', [timer, hover, click({ type: 'URL' }), click(go('消えた')), click(go('b', 'SCROLL_TO'))]), screen('b'), screen('c')],
      starts: [{ nodeId: 'a', name: 'a' }],
    });
    expect(result.prototype.screens[0]).toMatchObject({ hotspots: [], timer: { seconds: 0.8 } });
    expect(result.notes).toEqual([
      '開始点からたどれない画面を 1 個省いた',
      '対応していないきっかけ（ON_HOVER）を 1 個省いた',
      '対応していない動作（URL）を 1 個省いた',
      '行き先の画面が見つからないつながりを 1 個省いた',
      '画面の中の動き（スクロール・部品の切り替え）を 1 個省いた',
    ]);
  });

  it('時間は、秒でもミリ秒でも秒にそろえる', () => {
    expect([0.8, 20, 800, 20000].map(toSeconds)).toEqual([0.8, 20, 0.8, 20]);
  });
});
