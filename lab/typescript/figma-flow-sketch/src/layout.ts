// 画面を並べる位置を決める。Figma の API に依存しない。

import type { Flow } from './flow';

export interface ScreenSize {
  width: number;
  height: number;
}

export const SCREEN_PRESETS = {
  mobile: { width: 375, height: 812 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1440, height: 900 },
} as const satisfies Record<string, ScreenSize>;

export type PresetName = keyof typeof SCREEN_PRESETS;

export function isPresetName(value: unknown): value is PresetName {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(SCREEN_PRESETS, value);
}

export interface LayoutOptions {
  size: ScreenSize;
  gapX?: number;
  gapY?: number;
}

export interface Position {
  x: number;
  y: number;
  /** 何列目か（開始の画面が 0） */
  column: number;
}

/**
 * 開始の画面から近い順に、左から右へ列を作って並べる。
 * 同じ列の画面は、見つけた順に上から下へ並べる。
 * 開始がなければ、入ってくるつながりのない画面（それもなければ最初の画面）から始める。
 */
export function layoutFlow(flow: Flow, options: LayoutOptions): Map<string, Position> {
  const gapX = options.gapX ?? 200;
  const gapY = options.gapY ?? 160;
  const { width, height } = options.size;

  const next = new Map<string, string[]>();
  const incoming = new Set<string>();
  for (const link of flow.links) {
    if (link.to === null || link.to === link.from) {
      continue;
    }
    const list = next.get(link.from) ?? [];
    list.push(link.to);
    next.set(link.from, list);
    incoming.add(link.to);
  }

  const roots: string[] = [...flow.starts];
  for (const screen of flow.screens) {
    if (!incoming.has(screen.key) && !roots.includes(screen.key)) {
      roots.push(screen.key);
    }
  }

  const column = new Map<string, number>();
  const visit = (rootKeys: string[]): void => {
    const queue: string[] = [];
    for (const key of rootKeys) {
      if (!column.has(key)) {
        column.set(key, 0);
        queue.push(key);
      }
    }
    while (queue.length > 0) {
      const key = queue.shift() as string;
      const depth = column.get(key) as number;
      for (const to of next.get(key) ?? []) {
        if (!column.has(to)) {
          column.set(to, depth + 1);
          queue.push(to);
        }
      }
    }
  };
  visit(roots);
  // 輪になっていて根のない画面も、残らず並べる
  for (const screen of flow.screens) {
    if (!column.has(screen.key)) {
      visit([screen.key]);
    }
  }

  // 同じ列の中の順番は、見つけた順（column に入れた順）
  const rowCount = new Map<number, number>();
  const result = new Map<string, Position>();
  for (const [key, col] of column) {
    const row = rowCount.get(col) ?? 0;
    rowCount.set(col, row + 1);
    result.set(key, { x: col * (width + gapX), y: row * (height + gapY), column: col });
  }
  return result;
}
