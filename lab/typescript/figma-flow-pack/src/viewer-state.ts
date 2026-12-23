// 書き出した HTML の中で、どの画面が出ているかを決める部分。DOM に依存しない。

import type { Point, Prototype, Screen, StepAction } from './prototype';

/** 重ねて開いている画面と、その位置（土台の画面の左上から） */
export interface Layer extends Point {
  id: string;
}

export interface View {
  base: string;
  overlays: Layer[];
}

/** 末尾が今の様子。「戻る」で 1 つ前に戻る */
export type History = View[];

export function startAt(screenId: string): History {
  return [{ base: screenId, overlays: [] }];
}

export function currentView(history: History): View {
  return history[history.length - 1];
}

export function overlayPosition(base: Screen, overlay: Screen, source: Point, offset?: Point): Point {
  const position = overlay.overlay?.position ?? 'CENTER';
  if (position === 'MANUAL' && offset !== undefined) {
    return { x: Math.max(0, source.x + offset.x), y: Math.max(0, source.y + offset.y) };
  }
  const right = base.width - overlay.width;
  const bottom = base.height - overlay.height;
  const x = position.endsWith('LEFT') ? 0 : position.endsWith('RIGHT') ? right : right / 2;
  const y = position.startsWith('TOP') ? 0 : position.startsWith('BOTTOM') ? bottom : bottom / 2;
  return { x: Math.max(0, x), y: Math.max(0, y) };
}

function replaceTop(history: History, view: View): History {
  return [...history.slice(0, -1), view];
}

/** 重ねた画面を開いたままの様子を捨て、土台の画面だけにする */
function withoutOverlays(history: History): History {
  const view = currentView(history);
  if (view.overlays.length === 0) {
    return history;
  }
  const kept = history.slice(0, -1);
  while (kept.length > 0 && currentView(kept).overlays.length > 0) {
    kept.pop();
  }
  const last = kept[kept.length - 1];
  return last !== undefined && last.base === view.base ? kept : [...kept, { base: view.base, overlays: [] }];
}

function closeTop(history: History): History {
  const view = currentView(history);
  if (view.overlays.length === 0) {
    return history;
  }
  const overlays = view.overlays.slice(0, -1);
  const previous = history[history.length - 2];
  // 開く前の様子が残っていれば、そこに戻る（閉じたあとの「戻る」で、また開かないように）
  if (previous !== undefined && previous.base === view.base && previous.overlays.length === overlays.length) {
    return history.slice(0, -1);
  }
  return replaceTop(history, { base: view.base, overlays });
}

/** source は、押した場所の左上（土台の画面の左上から） */
export function applyAction(prototype: Prototype, history: History, action: StepAction, source: Point): History {
  const view = currentView(history);
  if (action.type === 'back') {
    return history.length > 1 ? history.slice(0, -1) : history;
  }
  if (action.type === 'close') {
    return closeTop(history);
  }
  const target = prototype.screens.find((s) => s.id === action.to);
  const base = prototype.screens.find((s) => s.id === view.base);
  if (target === undefined || base === undefined) {
    return history;
  }
  if (action.type === 'navigate') {
    return [...withoutOverlays(history), { base: target.id, overlays: [] }];
  }
  if (action.type === 'swap') {
    if (view.overlays.length === 0) {
      return replaceTop(history, { base: target.id, overlays: [] });
    }
    const swapped = { id: target.id, ...overlayPosition(base, target, source) };
    return replaceTop(history, { base: view.base, overlays: [...view.overlays.slice(0, -1), swapped] });
  }
  const layer = { id: target.id, ...overlayPosition(base, target, source, action.offset) };
  return [...history, { base: view.base, overlays: [...view.overlays, layer] }];
}
