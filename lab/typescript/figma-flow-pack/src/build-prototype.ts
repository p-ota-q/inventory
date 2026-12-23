// Figma のページから集めた画面とつながりを、書き出すデータ（Prototype）にまとめる。
// Figma の API に依存しない形の入力を受け取る（集める部分は code.ts）。

import type { Hotspot, OverlaySettings, Point, Prototype, Rect, Screen, StepAction } from './prototype';

/** Figma の Action のうち、ここで使う形だけ */
export interface RawAction {
  type: string;
  destinationId?: string | null;
  navigation?: string;
  overlayRelativePosition?: Point;
}

export interface RawReaction {
  /** 押せる場所（画面の左上から）。画面そのものにあるつながりは null */
  rect: Rect | null;
  label: string;
  trigger: { type: string; timeout?: number } | null;
  actions: RawAction[];
}

export interface RawScreen extends Rect {
  id: string;
  name: string;
  overlay: OverlaySettings;
  reactions: RawReaction[];
}

/** reachable: 開始点からたどれる画面だけ / all: ページの画面すべて */
export type Scope = 'reachable' | 'all';

export interface BuildInput {
  screens: RawScreen[];
  starts: { nodeId: string; name: string }[];
  /** 選んでいる画面。開始点がないときに、最初の画面として使う */
  selectedId: string | null;
  scope: Scope;
}

export interface BuildResult {
  prototype: Prototype;
  /** 書き出す画面の ID（Prototype の中の ID → Figma の ID） */
  figmaIds: Map<string, string>;
  /** 省いたものや、気をつけること */
  notes: string[];
}

/** 押す動きとして扱うきっかけ */
const CLICK_TRIGGERS = new Set(['ON_CLICK', 'ON_PRESS', 'ON_DRAG', 'MOUSE_UP', 'MOUSE_DOWN']);

/**
 * 時間のきっかけを秒にそろえる。
 * 公式の説明には単位がなく、実際には秒で返るという報告がある。
 * Figma で選べるのは 20 秒までなので、20 を超えていればミリ秒とみなす。
 */
export function toSeconds(timeout: number): number {
  return timeout > 20 ? timeout / 1000 : Math.max(0, timeout);
}

function clip(rect: Rect, screen: Rect): Rect | null {
  const left = Math.max(0, rect.x);
  const top = Math.max(0, rect.y);
  const right = Math.min(screen.width, rect.x + rect.width);
  const bottom = Math.min(screen.height, rect.y + rect.height);
  return right > left && bottom > top ? { x: left, y: top, width: right - left, height: bottom - top } : null;
}

function byPosition(a: RawScreen, b: RawScreen): number {
  return a.x - b.x || a.y - b.y;
}

export function buildPrototype(input: BuildInput): BuildResult {
  const notes: string[] = [];
  const rawById = new Map(input.screens.map((s) => [s.id, s]));

  let starts = input.starts.filter((s) => rawById.has(s.nodeId));
  if (starts.length === 0 && input.screens.length > 0) {
    const selected = input.selectedId === null ? undefined : rawById.get(input.selectedId);
    const first = selected ?? [...input.screens].sort(byPosition)[0];
    starts = [{ nodeId: first.id, name: first.name }];
    notes.push(`開始点がないので、「${first.name}」から始める`);
  }

  // 開始点に近い順にたどる。すべて書き出すときは、たどれない画面を後ろに足す
  const order: string[] = [];
  const queued = new Set<string>();
  const enqueue = (id: string): void => {
    if (rawById.has(id) && !queued.has(id)) {
      queued.add(id);
      order.push(id);
    }
  };
  starts.forEach((s) => enqueue(s.nodeId));
  const visitFrom = (index: number): void => {
    for (let i = index; i < order.length; i++) {
      for (const reaction of rawById.get(order[i])?.reactions ?? []) {
        if (isSupportedTrigger(reaction)) {
          reaction.actions.filter(movesScreen).forEach((a) => enqueue(a.destinationId ?? ''));
        }
      }
    }
  };
  visitFrom(0);
  if (input.scope === 'all') {
    [...input.screens].sort(byPosition).forEach((s) => enqueue(s.id));
  } else if (order.length < input.screens.length) {
    notes.push(`開始点からたどれない画面を ${input.screens.length - order.length} 個省いた`);
  }

  // Figma の ID は書き出す HTML に残さず、短い ID に置き換える
  const newIds = new Map(order.map((id, i) => [id, `s${i + 1}`]));
  const skipped = new Map<string, number>();
  const skip = (reason: string): void => {
    skipped.set(reason, (skipped.get(reason) ?? 0) + 1);
  };
  const overlayTargets = new Set<string>();

  const convert = (raw: RawAction): StepAction | null => {
    if (raw.type === 'BACK') {
      return { type: 'back' };
    }
    if (raw.type === 'CLOSE') {
      return { type: 'close' };
    }
    if (!movesScreen(raw)) {
      skip(raw.type === 'NODE' ? '画面の中の動き（スクロール・部品の切り替え）' : `対応していない動作（${raw.type}）`);
      return null;
    }
    const to = newIds.get(raw.destinationId ?? '');
    if (to === undefined) {
      skip('行き先の画面が見つからないつながり');
      return null;
    }
    if (raw.navigation === 'NAVIGATE') {
      return { type: 'navigate', to };
    }
    // 入れ替え（SWAP）は、重ねた画面どうしでも使う
    overlayTargets.add(to);
    if (raw.navigation === 'SWAP') {
      return { type: 'swap', to };
    }
    const offset = raw.overlayRelativePosition;
    return offset === undefined
      ? { type: 'overlay', to }
      : { type: 'overlay', to, offset: { x: offset.x, y: offset.y } };
  };

  const screens: Screen[] = [];
  for (const figmaId of order) {
    const raw = rawById.get(figmaId) as RawScreen;
    const hotspots: Hotspot[] = [];
    let timer: Screen['timer'] = null;
    for (const reaction of raw.reactions) {
      if (!isSupportedTrigger(reaction)) {
        skip(`対応していないきっかけ（${reaction.trigger?.type ?? 'なし'}）`);
        continue;
      }
      const actions = reaction.actions.map(convert).filter((a): a is StepAction => a !== null);
      if (actions.length === 0) {
        continue;
      }
      if (reaction.trigger?.type === 'AFTER_TIMEOUT') {
        timer = timer ?? { seconds: toSeconds(reaction.trigger.timeout ?? 0), actions };
        continue;
      }
      const rect = clip(reaction.rect ?? { x: 0, y: 0, width: raw.width, height: raw.height }, raw);
      if (rect === null) {
        skip('画面の外にはみ出していて押せない場所');
        continue;
      }
      const hotspot = { ...rect, label: reaction.label.replace(/\s+/g, ' ').trim().slice(0, 80), actions };
      // 画面全体のつながりは、ほかのボタンを隠さないように一番下に敷く
      if (reaction.rect === null) {
        hotspots.unshift(hotspot);
      } else {
        hotspots.push(hotspot);
      }
    }
    screens.push({
      id: newIds.get(figmaId) as string,
      name: raw.name,
      width: raw.width,
      height: raw.height,
      hotspots,
      timer,
      overlay: raw.overlay,
    });
  }
  for (const screen of screens) {
    if (!overlayTargets.has(screen.id)) {
      screen.overlay = null;
    }
  }
  for (const [reason, count] of skipped) {
    notes.push(`${reason}を ${count} 個省いた`);
  }

  return {
    prototype: {
      starts: starts.map((s) => ({ name: s.name, screenId: newIds.get(s.nodeId) as string })),
      screens,
    },
    figmaIds: new Map([...newIds].map(([figmaId, id]) => [id, figmaId])),
    notes,
  };
}

function movesScreen(action: RawAction): boolean {
  return (
    action.type === 'NODE' &&
    (action.navigation === 'NAVIGATE' || action.navigation === 'OVERLAY' || action.navigation === 'SWAP')
  );
}

/** 時間のきっかけは、画面そのものにあるときだけ扱う */
function isSupportedTrigger(reaction: RawReaction): boolean {
  const type = reaction.trigger?.type ?? '';
  return CLICK_TRIGGERS.has(type) || (type === 'AFTER_TIMEOUT' && reaction.rect === null);
}
