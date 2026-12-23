// @vitest-environment happy-dom
// 書き出した HTML の再生の部品（viewer.ts）を、組み立てた HTML の上で動かす。

import { beforeAll, describe, expect, it, vi } from 'vitest';
import { buildHtml } from '../src/html';
import type { Prototype } from '../src/prototype';

const spot = { x: 10, y: 20, width: 50, height: 20 };
const prototype: Prototype = {
  starts: [{ name: '流れ', screenId: 's1' }],
  screens: [
    {
      id: 's1',
      name: '一覧',
      width: 100,
      height: 200,
      timer: null,
      overlay: null,
      hotspots: [
        { ...spot, label: '開く', actions: [{ type: 'navigate', to: 's2' }] },
        { ...spot, label: '削除', actions: [{ type: 'overlay', to: 's3' }] },
      ],
    },
    { id: 's2', name: '起動中', width: 100, height: 200, hotspots: [], timer: { seconds: 2, actions: [{ type: 'navigate', to: 's1' }] }, overlay: null },
    {
      id: 's3',
      name: '確認',
      width: 50,
      height: 50,
      hotspots: [{ ...spot, label: 'やめる', actions: [{ type: 'close' }] }],
      timer: null,
      overlay: { position: 'CENTER', background: 'rgba(0, 0, 0, 0.25)', closeOutside: true },
    },
  ],
};

function shown(): string[] {
  return [...document.querySelectorAll<HTMLImageElement>('#stage img')].map((i) => i.alt);
}

function press(label: string): void {
  document.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)?.click();
}

beforeAll(async () => {
  vi.useFakeTimers();
  const html = buildHtml('題', prototype, {}, { script: '', style: '', scriptHash: '', styleHash: '' });
  document.body.innerHTML = /<body>([\s\S]*)<\/body>/.exec(html)?.[1] ?? '';
  await import('../src/viewer');
});

describe('viewer.ts', () => {
  it('開始点の画面を出し、押せる場所を割合で置く', () => {
    expect(shown()).toEqual(['一覧']);
    const style = document.querySelector<HTMLElement>('[aria-label="開く"]')?.style;
    expect([style?.left, style?.top, style?.width, style?.height]).toEqual(['10%', '10%', '50%', '10%']);
  });

  it('重ねて開き、ボタンでも外側を押しても閉じる', () => {
    press('削除');
    expect(shown()).toEqual(['一覧', '確認']);
    press('やめる');
    expect(shown()).toEqual(['一覧']);
    press('削除');
    document.querySelector<HTMLElement>('.backdrop')?.click();
    expect(shown()).toEqual(['一覧']);
  });

  it('移ったあと、時間がたつと進む', () => {
    press('開く');
    expect(shown()).toEqual(['起動中']);
    vi.advanceTimersByTime(2000);
    expect(shown()).toEqual(['一覧']);
  });

  it('先に戻ったら、時間の動きは止まる', () => {
    press('開く');
    document.getElementById('back')?.click();
    expect(shown()).toEqual(['一覧']);
    press('削除');
    vi.advanceTimersByTime(5000);
    expect(shown()).toEqual(['一覧', '確認']);
  });
});
