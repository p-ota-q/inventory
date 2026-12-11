import { describe, expect, it } from 'vitest';
import { parseFlow } from '../src/flow';
import { isPresetName, layoutFlow } from '../src/layout';

const size = { width: 100, height: 200 };

function columns(text: string): Record<string, number> {
  const positions = layoutFlow(parseFlow(text).flow, { size, gapX: 10, gapY: 20 });
  return Object.fromEntries([...positions].map(([key, pos]) => [key, pos.column]));
}

describe('layoutFlow', () => {
  it('開始から近い順に左から並べる', () => {
    const positions = layoutFlow(parseFlow('[*] --> A\nA --> B\nA --> C\nC --> D').flow, { size, gapX: 10, gapY: 20 });
    expect(positions.get('A')).toEqual({ x: 0, y: 0, column: 0 });
    expect(positions.get('B')).toEqual({ x: 110, y: 0, column: 1 });
    expect(positions.get('C')).toEqual({ x: 110, y: 220, column: 1 });
    expect(positions.get('D')).toEqual({ x: 220, y: 0, column: 2 });
  });

  it('開始がなければ、入ってくるつながりのない画面から始める', () => {
    expect(columns('B --> C\nA --> B')).toEqual({ A: 0, B: 1, C: 2 });
  });

  it('戻りのつながりでは列を戻さない', () => {
    expect(columns('[*] --> A\nA --> B\nB --> A\nB --> [back]')).toEqual({ A: 0, B: 1 });
  });

  it('輪になっていて根のない画面も残らず並べる', () => {
    const result = columns('A --> B\nB --> A\nC --> D\nD --> C');
    expect(Object.keys(result).sort()).toEqual(['A', 'B', 'C', 'D']);
    expect(result).toEqual({ A: 0, B: 1, C: 0, D: 1 });
  });

  it('同じ位置に 2 つ置かない', () => {
    const positions = layoutFlow(parseFlow('A --> B\nC\nD\nA --> E').flow, { size });
    const spots = new Set([...positions.values()].map((p) => `${p.x},${p.y}`));
    expect(spots.size).toBe(positions.size);
  });
});

describe('isPresetName', () => {
  it('決まった大きさの名前だけ通す', () => {
    expect(isPresetName('mobile')).toBe(true);
    expect(isPresetName('toString')).toBe(false);
    expect(isPresetName(1)).toBe(false);
  });
});
