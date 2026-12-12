import { describe, expect, it } from 'vitest';
import { buildFlowFromPage } from '../src/page-flow';
import type { PageLink } from '../src/page-flow';

const click = { type: 'ON_CLICK' };

function nav(screenId: string, label: string, to: string | null, navigation = 'NAVIGATE'): PageLink {
  return {
    screenId,
    sourceLabel: label,
    sourceIsScreen: false,
    trigger: click,
    action: { type: 'NODE', destinationId: to, navigation },
  };
}

describe('buildFlowFromPage', () => {
  it('ページのつながりを流れにする', () => {
    const { flow, notes } = buildFlowFromPage(
      [
        { id: '1:1', name: '一覧' },
        { id: '1:2', name: '詳細' },
        { id: '1:3', name: '確認' },
      ],
      [
        nav('1:1', ' 行をタップ ', '1:2'),
        nav('1:2', '削除', '1:3', 'OVERLAY'),
        { screenId: '1:3', sourceLabel: 'やめる', sourceIsScreen: false, trigger: click, action: { type: 'CLOSE' } },
      ],
      [{ nodeId: '1:1', name: 'はじめ' }],
    );
    expect(notes).toEqual([]);
    expect(flow.starts).toEqual(['一覧']);
    expect(flow.screens[0]).toEqual({ key: '一覧', name: '一覧', figmaId: '1:1' });
    expect(flow.links).toEqual([
      { from: '一覧', to: '詳細', label: '行をタップ', kind: 'navigate', trigger: 'ON_CLICK' },
      { from: '詳細', to: '確認', label: '削除', kind: 'overlay', trigger: 'ON_CLICK' },
      { from: '確認', to: null, label: 'やめる', kind: 'back', trigger: 'ON_CLICK' },
    ]);
  });

  it('同じ名前の画面に番号を付ける', () => {
    const { flow, notes } = buildFlowFromPage(
      [
        { id: 'a', name: 'ホーム' },
        { id: 'b', name: 'ホーム' },
        { id: 'c', name: '' },
      ],
      [nav('a', '次へ', 'b')],
      [],
    );
    expect(flow.screens.map((s) => s.name)).toEqual(['ホーム', 'ホーム (2)', '（名前なし）']);
    expect(flow.links[0].to).toBe('ホーム (2)');
    expect(notes).toHaveLength(1);
  });

  it('流れにならないものは省いて、数を知らせる', () => {
    const { flow, notes } = buildFlowFromPage(
      [{ id: 'a', name: 'A' }],
      [
        nav('a', '消えた画面へ', null),
        nav('a', 'ほかのページへ', 'zz'),
        nav('a', '下へ', 'a', 'SCROLL_TO'),
        { screenId: 'a', sourceLabel: 'サイト', sourceIsScreen: false, trigger: click, action: { type: 'URL' } },
      ],
      [{ nodeId: 'zz', name: 'ほかのページ' }],
    );
    expect(flow.links).toEqual([]);
    expect(flow.starts).toEqual([]);
    expect(notes).toEqual([
      '行き先の画面が見つからないつながりを 2 個省いた（消えた画面や、ほかのページの画面）',
      '画面の中の動き（スクロール・部品の切り替え）を 1 個省いた',
      '流れにならない動作（URL）を 1 個省いた',
    ]);
  });

  it('画面そのもののつながりは、きっかけを文言にする', () => {
    const { flow } = buildFlowFromPage(
      [
        { id: 'a', name: 'スプラッシュ' },
        { id: 'b', name: 'ホーム' },
      ],
      [{ ...nav('a', 'スプラッシュ', 'b'), sourceIsScreen: true, trigger: { type: 'AFTER_TIMEOUT' } }],
      [],
    );
    expect(flow.links[0]).toMatchObject({ label: '時間で', trigger: 'AFTER_TIMEOUT' });
  });

  it('同じつながりは 1 つにまとめる', () => {
    const { flow } = buildFlowFromPage(
      [
        { id: 'a', name: 'A' },
        { id: 'b', name: 'B' },
      ],
      [nav('a', '次へ', 'b'), nav('a', '次へ', 'b')],
      [],
    );
    expect(flow.links).toHaveLength(1);
  });
});
