// code.ts（Figma とのやりとり）を、Figma の API の小さな偽物の上で動かす。
// 本物の Figma の動きは確かめられないので、作る → 書き出すで元の流れに戻るかだけを見る。

import { beforeAll, describe, expect, it } from 'vitest';
import { parseFlow } from '../src/flow';
import type { PluginToUi, UiToPlugin } from '../src/messages';

let nextId = 1;

class FakeNode {
  id = `${nextId++}:1`;
  name = '';
  x = 0;
  y = 0;
  width = 100;
  height = 100;
  parent: FakeNode | null = null;
  children: FakeNode[] = [];
  reactions: unknown[] = [];
  layoutMode = 'NONE';
  characters = '';
  [key: string]: unknown;

  constructor(public type: string) {}

  appendChild(child: FakeNode): void {
    if (child.parent !== null) {
      child.parent.children = child.parent.children.filter((c) => c !== child);
    }
    child.parent = this;
    this.children.push(child);
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }

  set layoutSizingHorizontal(value: string) {
    // 本物と同じく、オートレイアウトの子でないと FILL にできない
    if (value === 'FILL' && (this.parent === null || this.parent.layoutMode === 'NONE')) {
      throw new Error('FILL はオートレイアウトの子だけ');
    }
  }

  set layoutSizingVertical(value: string) {
    if (value === 'FILL' && (this.parent === null || this.parent.layoutMode === 'NONE')) {
      throw new Error('FILL はオートレイアウトの子だけ');
    }
  }

  async setReactionsAsync(reactions: unknown[]): Promise<void> {
    this.reactions = reactions;
  }

  findAll(match: (n: FakeNode) => boolean): FakeNode[] {
    const out: FakeNode[] = [];
    for (const child of this.children) {
      if (match(child)) {
        out.push(child);
      }
      out.push(...child.findAll(match));
    }
    return out;
  }

  findOne(match: (n: FakeNode) => boolean): FakeNode | null {
    return this.findAll(match)[0] ?? null;
  }
}

const posted: PluginToUi[] = [];
const page = new FakeNode('PAGE') as FakeNode & { flowStartingPoints: { nodeId: string; name: string }[] };
page.flowStartingPoints = [];
const ui: { onmessage?: (m: UiToPlugin) => Promise<void> } = {};

beforeAll(async () => {
  Object.assign(globalThis, {
    __html__: '<html></html>',
    figma: {
      showUI: () => undefined,
      ui: {
        postMessage: (m: PluginToUi) => posted.push(m),
        set onmessage(handler: (m: UiToPlugin) => Promise<void>) {
          ui.onmessage = handler;
        },
      },
      notify: () => undefined,
      loadFontAsync: async (font: { family: string }) => {
        if (font.family !== 'Inter') {
          throw new Error('このフォントはない');
        }
      },
      createFrame: () => new FakeNode('FRAME'),
      createText: () => new FakeNode('TEXT'),
      currentPage: page,
      viewport: { scrollAndZoomIntoView: () => undefined },
      commitUndo: () => undefined,
    },
  });
  await import('../src/code');
});

async function send(message: UiToPlugin): Promise<PluginToUi> {
  posted.length = 0;
  await ui.onmessage?.(message);
  return posted[posted.length - 1];
}

describe('code.ts', () => {
  const source = `
[*] --> 一覧
一覧 --> 詳細: 行をタップ
詳細 -.-> 確認: 削除
確認 --> 一覧: 削除する
確認 --> [back]
`;

  it('画面とつながりを作り、書き出すと同じ流れに戻る', async () => {
    const generated = await send({ type: 'generate', text: source, preset: 'mobile' });
    expect(generated).toMatchObject({ type: 'generated', screens: 3, links: 4, issues: [] });

    const frames = page.children;
    expect(frames.map((f) => f.name)).toEqual(['一覧', '詳細', '確認']);
    expect(frames[0]).toMatchObject({ width: 375, height: 812 });
    // 重ねて開くだけの画面は小さめ
    expect(frames[2].height).toBeLessThan(812);
    expect(page.flowStartingPoints).toEqual([{ nodeId: frames[0].id, name: '一覧から' }]);

    const exported = await send({ type: 'export' });
    if (exported.type !== 'exported') {
      throw new Error(`書き出せなかった: ${JSON.stringify(exported)}`);
    }
    const back = parseFlow(exported.text).flow;
    const original = parseFlow(source).flow;
    expect(back.starts).toEqual(original.starts);
    expect(back.screens.map((s) => s.name)).toEqual(original.screens.map((s) => s.name));
    // 文言が空だったつながりは、作るときに決めた文言（「戻る」）になる
    expect(back.links).toEqual(original.links.map((l) => (l.label === '' ? { ...l, label: '戻る' } : l)));
    expect(exported.notes).toEqual([]);
  });

  it('2 回目は、今の中身の右に作り、開始点を足す', async () => {
    const before = page.children.length;
    const right = Math.max(...page.children.map((n) => n.x + n.width));
    await send({ type: 'generate', text: 'A --> B', preset: 'desktop' });
    const added = page.children.slice(before);
    expect(added.map((f) => f.name)).toEqual(['A', 'B']);
    expect(Math.min(...added.map((f) => f.x))).toBeGreaterThan(right);
    expect(page.flowStartingPoints).toHaveLength(2);
  });

  it('画面が読めなければ作らずに知らせる', async () => {
    const before = page.children.length;
    const result = await send({ type: 'generate', text: '[*] -->', preset: 'mobile' });
    expect(result.type).toBe('error');
    expect(page.children.length).toBe(before);
  });
});
