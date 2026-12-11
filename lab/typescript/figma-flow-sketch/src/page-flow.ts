// Figma のページから集めたつながりを、流れ（Flow）にまとめる。
// Figma の API に依存しない形の入力を受け取る（集める部分は code.ts）。

import type { Flow, FlowLink, FlowScreen } from './flow';

export interface PageScreen {
  id: string;
  name: string;
}

/** Figma の Action のうち、ここで使う形だけ */
export type PageAction =
  | { type: 'NODE'; destinationId: string | null; navigation: string }
  | { type: string };

export interface PageLink {
  /** つながりを持つノードがある画面の ID */
  screenId: string;
  /** ボタンの文言（中の文字、なければノードの名前） */
  sourceLabel: string;
  /** 画面そのものにつながりがある（時間で移るなど） */
  sourceIsScreen: boolean;
  trigger: { type: string } | null;
  action: PageAction;
}

export interface PageStart {
  nodeId: string;
  name: string;
}

export interface PageFlowResult {
  flow: Flow;
  /** 書き出しで省いたものや、気をつけること */
  notes: string[];
}

const TRIGGER_WORDS: Record<string, string> = {
  ON_CLICK: 'クリック',
  ON_HOVER: 'ホバー',
  ON_PRESS: '押している間',
  ON_DRAG: 'ドラッグ',
  AFTER_TIMEOUT: '時間で',
  MOUSE_ENTER: 'マウスが入る',
  MOUSE_LEAVE: 'マウスが出る',
  MOUSE_UP: 'マウスを離す',
  MOUSE_DOWN: 'マウスを押す',
  ON_KEY_DOWN: 'キー入力',
  ON_MEDIA_HIT: '動画の位置',
  ON_MEDIA_END: '動画の終わり',
};

function triggerWord(trigger: PageLink['trigger']): string {
  if (trigger === null) {
    return 'きっかけなし';
  }
  return TRIGGER_WORDS[trigger.type] ?? trigger.type;
}

function isNodeAction(action: PageAction): action is { type: 'NODE'; destinationId: string | null; navigation: string } {
  return action.type === 'NODE';
}

export function buildFlowFromPage(
  pageScreens: PageScreen[],
  pageLinks: PageLink[],
  pageStarts: PageStart[],
): PageFlowResult {
  const notes: string[] = [];

  // 同じ名前の画面は、2 つ目から「名前 (2)」にして区別する
  const keyById = new Map<string, string>();
  const used = new Map<string, number>();
  const screens: FlowScreen[] = [];
  const duplicated = new Set<string>();
  for (const s of pageScreens) {
    const base = s.name.trim() === '' ? '（名前なし）' : s.name.trim();
    const count = (used.get(base) ?? 0) + 1;
    used.set(base, count);
    let key = base;
    if (count > 1) {
      duplicated.add(base);
      key = `${base} (${count})`;
      while (used.has(key)) {
        key = `${key}'`;
      }
      used.set(key, 1);
    }
    keyById.set(s.id, key);
    screens.push({ key, name: key, figmaId: s.id });
  }
  for (const name of duplicated) {
    notes.push(`同じ名前の画面「${name}」が複数あるので、2 つ目から番号を付けた`);
  }

  const links: FlowLink[] = [];
  const seen = new Set<string>();
  let missing = 0;
  let inScreen = 0;
  const skippedTypes = new Map<string, number>();

  for (const pl of pageLinks) {
    const from = keyById.get(pl.screenId);
    if (from === undefined) {
      continue;
    }
    const label = pl.sourceIsScreen ? triggerWord(pl.trigger) : pl.sourceLabel.trim();
    const trigger = pl.trigger?.type;
    let link: FlowLink | null = null;
    const action = pl.action;
    if (isNodeAction(action)) {
      if (action.navigation === 'NAVIGATE' || action.navigation === 'OVERLAY' || action.navigation === 'SWAP') {
        const to = action.destinationId === null ? undefined : keyById.get(action.destinationId);
        if (to === undefined) {
          missing++;
          continue;
        }
        link = { from, to, label, kind: action.navigation === 'NAVIGATE' ? 'navigate' : 'overlay', trigger };
      } else {
        // SCROLL_TO・CHANGE_TO は画面の中の動きなので流れには入れない
        inScreen++;
        continue;
      }
    } else if (action.type === 'BACK' || action.type === 'CLOSE') {
      link = { from, to: null, label, kind: 'back', trigger };
    } else {
      skippedTypes.set(action.type, (skippedTypes.get(action.type) ?? 0) + 1);
      continue;
    }
    const id = `${link.from}\u0000${link.to ?? ''}\u0000${link.label}\u0000${link.kind}`;
    if (seen.has(id)) {
      continue;
    }
    seen.add(id);
    links.push(link);
  }

  if (missing > 0) {
    notes.push(`行き先の画面が見つからないつながりを ${missing} 個省いた（消えた画面や、ほかのページの画面）`);
  }
  if (inScreen > 0) {
    notes.push(`画面の中の動き（スクロール・部品の切り替え）を ${inScreen} 個省いた`);
  }
  for (const [type, count] of skippedTypes) {
    notes.push(`流れにならない動作（${type}）を ${count} 個省いた`);
  }

  const starts: string[] = [];
  for (const start of pageStarts) {
    const key = keyById.get(start.nodeId);
    if (key !== undefined && !starts.includes(key)) {
      starts.push(key);
    }
  }

  return { flow: { screens, links, starts }, notes };
}
