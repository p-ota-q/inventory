// Figma の API の小さな偽物。code.ts を読み込む前に installFakeFigma() を呼ぶ。
// 本物の Figma の動きは確かめられないので、作る → 書き出すで元の流れに戻るかを見るのに使う。

import type { PluginToUi, UiToPlugin } from '../src/messages';

let nextId = 1;

export class FakeNode {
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
export const page = new FakeNode('PAGE') as FakeNode & { flowStartingPoints: { nodeId: string; name: string }[] };
page.flowStartingPoints = [];
const ui: { onmessage?: (m: UiToPlugin) => Promise<void> } = {};

/** Figma の偽物を globalThis に置き、code.ts を読み込む（テストのファイルごとに 1 回） */
export async function installFakeFigma(): Promise<void> {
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
}

/** ページを空にする（別の流れを作り直すとき） */
export function clearPage(): void {
  page.children = [];
  page.flowStartingPoints = [];
}

/** プラグインの本体にメッセージを送り、最後に返ってきたメッセージを返す */
export async function send(message: UiToPlugin): Promise<PluginToUi> {
  posted.length = 0;
  await ui.onmessage?.(message);
  return posted[posted.length - 1];
}
