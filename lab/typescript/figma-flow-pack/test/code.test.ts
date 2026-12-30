// code.ts（Figma とのやりとり）を、Figma の API の小さな偽物の上で動かす。
// 本物の Figma の動きは確かめられない。

import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ExportOptions, PluginToUi, UiToPlugin } from '../src/messages';

class FakeNode {
  parent: FakeNode | null = null;
  children: FakeNode[] = [];
  visible = true;
  clipsContent = false;
  reactions: unknown[] = [];
  characters = '';
  overlayPositionType = 'CENTER';
  overlayBackground: unknown = { type: 'NONE' };
  overlayBackgroundInteraction = 'NONE';
  exported: unknown = null;

  constructor(
    public type: string,
    public id: string,
    public absoluteBoundingBox: { x: number; y: number; width: number; height: number },
  ) {}

  get name(): string {
    return this.id;
  }

  add(...children: FakeNode[]): this {
    children.forEach((c) => (c.parent = this));
    this.children.push(...children);
    return this;
  }

  on(type: string, ...actions: unknown[]): this {
    this.reactions.push({ trigger: { type }, actions });
    return this;
  }

  findAll(match: (n: FakeNode) => boolean): FakeNode[] {
    return this.children.flatMap((c) => [...(match(c) ? [c] : []), ...c.findAll(match)]);
  }

  findOne(match: (n: FakeNode) => boolean): FakeNode | null {
    return this.findAll(match)[0] ?? null;
  }

  async exportAsync(settings: unknown): Promise<Uint8Array> {
    this.exported = settings;
    if (this.id === '壊れた画面') {
      throw new Error('大きすぎる');
    }
    return new Uint8Array([1, 2, 3]);
  }
}

function node(type: string, id: string, x = 0, y = 0, width = 100, height = 200): FakeNode {
  return new FakeNode(type, id, { x, y, width, height });
}

const go = (to: string, navigation = 'NAVIGATE') => ({ type: 'NODE', destinationId: to, navigation });
const posted: PluginToUi[] = [];
const page = { children: [] as FakeNode[], selection: [] as FakeNode[], flowStartingPoints: [] as unknown[] };
const ui: { onmessage?: (m: UiToPlugin) => Promise<void> } = {};
const options: ExportOptions = { scope: 'reachable', scale: 2, format: 'JPG' };

async function send(message: UiToPlugin): Promise<PluginToUi> {
  await ui.onmessage?.(message);
  return posted[posted.length - 1];
}

async function exportAll(): Promise<Extract<PluginToUi, { type: 'exported' }>> {
  const result = await send({ type: 'export', options });
  if (result.type !== 'exported') {
    throw new Error(`書き出せなかった: ${JSON.stringify(result)}`);
  }
  return result;
}

beforeAll(async () => {
  Object.assign(globalThis, {
    __html__: '',
    figma: {
      showUI: () => undefined,
      ui: Object.defineProperty({ postMessage: (m: PluginToUi) => posted.push(m) }, 'onmessage', {
        set: (handler) => (ui.onmessage = handler),
      }),
      notify: () => undefined,
      root: { name: '見本' },
      currentPage: page,
    },
  });
  await import('../src/code');
});

beforeEach(() => {
  posted.length = 0;
  page.children = [];
  page.selection = [];
  page.flowStartingPoints = [];
});

describe('code.ts', () => {
  it('開いたら、ファイルの名前を題として渡す', async () => {
    expect(await send({ type: 'ready' })).toEqual({ type: 'init', title: '見本' });
  });

  it('画面を画像にし、押せる場所を画面の左上からの位置で渡す', async () => {
    const button = node('FRAME', 'ボタン', 1010, 520, 50, 20).on('ON_CLICK', go('確認', 'OVERLAY'));
    const text = node('TEXT', '文字', 1012, 522, 10, 10);
    text.characters = '削除する';
    const home = node('FRAME', '一覧', 1000, 500).add(button.add(text));
    const dialog = node('FRAME', '確認', 1200, 500, 80, 60).on('ON_CLICK', { type: 'CLOSE' });
    dialog.overlayBackground = { type: 'SOLID_COLOR', color: { r: 0, g: 0, b: 0, a: 0.25 } };
    dialog.overlayBackgroundInteraction = 'CLOSE_ON_CLICK_OUTSIDE';
    page.children = [node('SECTION', 'まとまり').add(home), dialog];
    page.flowStartingPoints = [{ nodeId: '一覧', name: '流れ' }];

    const { prototype, images, notes } = await exportAll();
    expect(notes).toEqual([]);
    expect(prototype.screens[0].hotspots).toEqual([
      { x: 10, y: 20, width: 50, height: 20, label: '削除する', actions: [{ type: 'overlay', to: 's2' }] },
    ]);
    expect(prototype.screens[1].overlay).toEqual({ position: 'CENTER', background: 'rgba(0, 0, 0, 0.25)', closeOutside: true });
    // 重ねて開く画面は、JPG を選んでも PNG にする
    expect(images.map((i) => [i.screenId, i.format])).toEqual([['s1', 'JPG'], ['s2', 'PNG']]);
    expect(home.exported).toEqual({ format: 'JPG', constraint: { type: 'SCALE', value: 2 }, useAbsoluteBounds: true });
    expect(posted.filter((m) => m.type === 'progress')).toHaveLength(2);
  });

  it('隠れた部品は省き、切り取られた部品は見えている所だけにする', async () => {
    const hidden = node('FRAME', '隠れた親').add(node('FRAME', '中', 0, 0, 10, 10).on('ON_CLICK', { type: 'BACK' }));
    hidden.visible = false;
    const list = node('FRAME', 'リスト', 0, 0, 100, 50).add(
      node('FRAME', '1 行目', 0, 40, 100, 20).on('ON_CLICK', { type: 'BACK' }),
      node('FRAME', '2 行目', 0, 60, 100, 20).on('ON_CLICK', { type: 'BACK' }),
    );
    list.clipsContent = true;
    const hiddenScreen = node('FRAME', '隠れた画面');
    hiddenScreen.visible = false;
    page.children = [hiddenScreen, node('FRAME', '画面').add(hidden, list)];

    const { prototype } = await exportAll();
    expect(prototype.screens.map((s) => s.name)).toEqual(['画面']);
    expect(prototype.screens[0].hotspots).toMatchObject([{ label: '1 行目', y: 40, height: 10 }]);
  });

  it('開始点がなければ、選んでいる部品の画面から始める', async () => {
    const button = node('FRAME', 'ボタン', 500);
    page.children = [node('FRAME', 'A'), node('FRAME', 'B', 500).add(button)];
    page.selection = [button];
    expect((await exportAll()).prototype.screens.map((s) => s.name)).toEqual(['B']);
  });

  it('画面がない・画像にできないときは、理由を知らせる', async () => {
    expect(await send({ type: 'export', options })).toMatchObject({ type: 'error', message: expect.stringContaining('画面（フレーム）がありません') });
    page.children = [node('FRAME', '壊れた画面')];
    expect(await send({ type: 'export', options })).toMatchObject({ type: 'error', message: expect.stringContaining('「壊れた画面」を画像にできない（大きすぎる）') });
  });
});
