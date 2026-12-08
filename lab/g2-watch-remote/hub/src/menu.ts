import { isFromGlasses, type ReceivedInput } from './input';
import type { BridgeNote, NotificationStatus } from './notifications';

/**
 * G2 に出すメニューの動き（表示とは分けて、入力 → 次の状態だけを決める）。
 *
 * 操作の意味は、どこから来ても同じ（R1・テンプル・Watch、モードで変えない）。
 * - タップ（Watch のダブルピンチ・真ん中）＝ 決定
 * - ダブルタップ（Watch の手首の回転・左）＝ 戻る
 * - 上下（R1 のスワイプ・Watch のリューズ・上下）＝ 手でカーソルを動かす
 * - 長押し（R1 の長押し・Watch の右）＝ 自動送りのオン・オフ
 *
 * 片手での「次へ」は、カーソルの自動送り（[tick]）が受け持つ。選びたい項目に来たら決定するだけで回れる。
 * - メニューは、末尾の次で先頭に戻る
 * - 下の階層のメニューは、先頭に「← 戻る」を置く（一番上の階層には置かない）
 * - ページ（読むだけの画面）では、決定で次のページ、最後のページで決定するとメニューに戻る
 * - 戻ったときは、前にいた位置にカーソルを戻す
 *
 * 一番上の画面でのダブルタップ（アプリの終了）は、G2 からだけ受け付ける。
 * 終了の確認は Even の画面で出て、Watch からは答えられないため。
 */

/** note: 通知 1 件（param に通知の key）、nav: 道案内 */
export type PageId = 'log' | 'bridge' | 'howto' | 'font' | 'long' | 'note' | 'nav';
export type SettingId = 'auto' | 'speed';

export interface PageRef {
  id: PageId;
  /** 何ページ目か（表示のときにページ数で割った余りを使う） */
  index: number;
  param?: string;
}

export interface MenuNode {
  title: string;
  items: MenuItem[];
  /** 項目を、データから作るメニュー（notifications: ブリッジが受け取った通知の一覧） */
  source?: 'notifications';
}

export type MenuItem =
  | { kind: 'page'; label: string; page: PageId; param?: string }
  | { kind: 'menu'; label: string; menu: MenuNode }
  | { kind: 'setting'; setting: SettingId }
  /** 選べない、案内だけの行（通知がまだないときなど） */
  | { kind: 'label'; label: string };

/** 画面に並ぶ項目（下の階層では、先頭に「← 戻る」が入る） */
export type MenuEntry = MenuItem | { kind: 'back'; label: string };

export const BACK_ENTRY: MenuEntry = { kind: 'back', label: '← 戻る' };

export const NOTIFICATIONS_MENU: MenuNode = { title: '通知', items: [], source: 'notifications' };

export const ROOT_MENU: MenuNode = {
  title: 'G2 リモコン',
  items: [
    { kind: 'menu', label: '通知', menu: NOTIFICATIONS_MENU },
    { kind: 'page', label: '道案内', page: 'nav' },
    {
      kind: 'menu',
      label: '設定',
      menu: {
        title: '設定',
        items: [
          { kind: 'setting', setting: 'auto' },
          { kind: 'setting', setting: 'speed' },
        ],
      },
    },
    { kind: 'page', label: '使い方', page: 'howto' },
    {
      kind: 'menu',
      label: '確認用',
      menu: {
        title: '確認用',
        items: [
          { kind: 'page', label: '入力ログ', page: 'log' },
          { kind: 'page', label: 'ブリッジの状態', page: 'bridge' },
          { kind: 'page', label: '文字の種類', page: 'font' },
          { kind: 'page', label: '長い文（ページ送り）', page: 'long' },
        ],
      },
    },
  ],
};

/** 自動送りの間隔の選択肢（ミリ秒）。設定の「速さ」を決定するたびに、順に切り替わる */
export const AUTO_INTERVALS_MS = [1000, 1500, 2000, 3000] as const;

export interface AutoAdvance {
  enabled: boolean;
  intervalMs: number;
}

export const DEFAULT_AUTO_ADVANCE: AutoAdvance = { enabled: true, intervalMs: 1500 };

/** 手でカーソルを動かしたあと、自動送りを止めておく時間 */
export const MANUAL_PAUSE_MS = 4000;

/**
 * 自動送りの直後にこの時間内で決定が届いたら、動く前の項目を決定する。
 * ジェスチャーの判定と通信に少し時間がかかるので、1 つ先に進みすぎるのを防ぐ
 */
export const SELECT_GRACE_MS = 500;

export interface MenuFrame {
  menu: MenuNode;
  cursor: number;
}

/** ブリッジから読んだ通知 */
export interface NotesState {
  status: NotificationStatus;
  messages: BridgeNote[];
  navigation: BridgeNote | null;
}

export interface AppState {
  /** 開いているメニューの重なり。先頭が一番上の階層 */
  stack: MenuFrame[];
  /** 開いているページ */
  page: PageRef | null;
  /** 新しいものが先頭。最大 [LOG_SIZE] 件 */
  log: ReceivedInput[];
  /** 一時的な案内（次の操作で消える） */
  notice: string | null;
  auto: AutoAdvance;
  /** カーソルや画面が最後に変わった時刻。自動送りの間隔は、ここから数える */
  changedAt: number;
  /** 手でカーソルを動かした時刻。このあと [MANUAL_PAUSE_MS] の間は自動送りを止める */
  manualAt: number;
  /** 直前の自動送り（時刻と、動く前のカーソルの位置） */
  lastAuto: { at: number; previousCursor: number } | null;
  notes: NotesState;
}

export type Effect = 'none' | 'exit';

/** [reduce] に渡す、そのときの情報 */
export interface ReduceEnv {
  now: number;
  /** ページの数（中身は表示の側で決まるので、外から渡す） */
  pageCount: (page: PageRef) => number;
}

export const LOG_SIZE = 5;

export function initialState(now: number, auto: AutoAdvance = DEFAULT_AUTO_ADVANCE, root: MenuNode = ROOT_MENU): AppState {
  return {
    stack: [{ menu: root, cursor: 0 }],
    page: null,
    log: [],
    notice: null,
    auto,
    changedAt: now,
    manualAt: Number.NEGATIVE_INFINITY,
    lastAuto: null,
    notes: { status: 'loading', messages: [], navigation: null },
  };
}

export function currentFrame(state: AppState): MenuFrame {
  return state.stack[state.stack.length - 1];
}

const NOTES_STATUS_LABELS: Record<NotificationStatus, string> = {
  loading: '読み込み中',
  ok: '通知はまだない',
  'no-token': '合言葉が未設定（スマホで入れる）',
  'bad-token': '合言葉が違う（スマホで入れ直す）',
  offline: 'ブリッジにつながらない',
};

function itemsOf(menu: MenuNode, state: AppState): MenuItem[] {
  if (menu.source !== 'notifications') return menu.items;
  const { messages, status } = state.notes;
  if (messages.length === 0) return [{ kind: 'label', label: NOTES_STATUS_LABELS[status] }];
  return messages.map((note) => ({
    kind: 'page' as const,
    label: `${note.title}: ${note.text.split('\n')[0]}`,
    page: 'note' as const,
    param: note.key,
  }));
}

/** いまのメニューに並ぶ項目 */
export function entriesOf(state: AppState): MenuEntry[] {
  const items = itemsOf(currentFrame(state).menu, state);
  return state.stack.length > 1 ? [BACK_ENTRY, ...items] : items;
}

function withCursor(state: AppState, cursor: number): AppState {
  const stack = [...state.stack];
  stack[stack.length - 1] = { ...currentFrame(state), cursor };
  return { ...state, stack };
}

function wrap(index: number, length: number): number {
  return ((index % length) + length) % length;
}

function nextInterval(current: number): number {
  const index = AUTO_INTERVALS_MS.findIndex((ms) => ms === current);
  return AUTO_INTERVALS_MS[(index + 1) % AUTO_INTERVALS_MS.length];
}

function toggleAuto(state: AppState): AppState {
  const enabled = !state.auto.enabled;
  return { ...state, auto: { ...state.auto, enabled }, notice: `自動送り: ${enabled ? 'オン' : 'オフ'}` };
}

/**
 * ブリッジから読んだ通知を入れる。通知の一覧を開いているときは、数が減ってもカーソルがはみ出さないようにする
 */
export function withNotes(state: AppState, notes: NotesState): AppState {
  const next = { ...state, notes };
  const length = entriesOf(next).length;
  const { cursor } = currentFrame(next);
  return cursor < length ? next : withCursor(next, Math.max(0, length - 1));
}

export function reduce(state: AppState, received: ReceivedInput, env: ReduceEnv): { state: AppState; effect: Effect } {
  const { now } = env;
  const log = [received, ...state.log].slice(0, LOG_SIZE);
  const base: AppState = { ...state, log, notice: null };
  const none = (next: AppState) => ({ state: next, effect: 'none' as const });
  // 画面が変わった（自動送りは、ここから間隔を数え直す）
  const changed = (next: AppState) => none({ ...next, changedAt: now, lastAuto: null });

  if (received.input === 'long_press') return changed(toggleAuto(base));

  if (state.page) {
    const count = Math.max(1, env.pageCount(state.page));
    const index = wrap(state.page.index, count);
    switch (received.input) {
      case 'tap':
        // 決定で次のページ。最後のページで決定すると、メニューに戻る
        if (index + 1 < count) return changed({ ...base, page: { ...state.page, index: index + 1 } });
        return changed({ ...base, page: null });
      case 'scroll_down':
        return changed({ ...base, page: { ...state.page, index: index + 1 } });
      case 'scroll_up':
        return changed({ ...base, page: { ...state.page, index: index - 1 } });
      case 'double_tap':
        return changed({ ...base, page: null });
    }
  }

  const entries = entriesOf(state);
  const { cursor } = currentFrame(state);
  switch (received.input) {
    case 'scroll_down':
    case 'scroll_up': {
      const moved = withCursor(base, wrap(cursor + (received.input === 'scroll_down' ? 1 : -1), entries.length));
      return changed({ ...moved, manualAt: now });
    }
    case 'tap': {
      // 自動送りの直後なら、動く前の項目を決定する
      const target =
        state.lastAuto && now - state.lastAuto.at < SELECT_GRACE_MS ? state.lastAuto.previousCursor : cursor;
      const at = withCursor(base, Math.min(target, entries.length - 1));
      const entry = entries[Math.min(target, entries.length - 1)];
      switch (entry.kind) {
        case 'back':
          return changed({ ...at, stack: at.stack.slice(0, -1) });
        case 'page':
          return changed({ ...at, page: { id: entry.page, index: 0, param: entry.param } });
        case 'menu':
          return changed({ ...at, stack: [...at.stack, { menu: entry.menu, cursor: 0 }] });
        case 'setting':
          if (entry.setting === 'auto') return changed(toggleAuto(at));
          return changed({ ...at, auto: { ...at.auto, intervalMs: nextInterval(at.auto.intervalMs) } });
        case 'label':
          return none(at);
      }
      break;
    }
    case 'double_tap':
      if (state.stack.length > 1) return changed({ ...base, stack: base.stack.slice(0, -1) });
      if (isFromGlasses(received.source)) return { state: base, effect: 'exit' };
      return none({ ...base, notice: '終了は R1 のダブルタップで' });
  }
  return none(base);
}

/**
 * 時間の経過で、カーソルを自動で 1 つ進める（自動送り）。変わらなければ同じ state を返す。
 * メニューの画面だけで動く（ページを読んでいる間は動かさない）。
 */
export function tick(state: AppState, now: number): AppState {
  if (!state.auto.enabled || state.page) return state;
  if (now - state.manualAt < MANUAL_PAUSE_MS) return state;
  if (now - state.changedAt < state.auto.intervalMs) return state;
  const entries = entriesOf(state);
  if (entries.length <= 1) return state;
  const { cursor } = currentFrame(state);
  return {
    ...withCursor(state, wrap(cursor + 1, entries.length)),
    changedAt: now,
    lastAuto: { at: now, previousCursor: cursor },
  };
}
