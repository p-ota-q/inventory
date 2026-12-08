import { isFromGlasses, type ReceivedInput } from './input';

/**
 * G2 に出すメニューの動き（表示とは分けて、入力 → 次の状態だけを決める）。
 *
 * R1・テンプル・Watch のどこから来た操作も、同じ [reduce] で扱う。
 * 違いは 1 つだけ: 一番上の画面でのダブルタップ（アプリの終了）は、G2 からだけ受け付ける。
 * 終了の確認は Even の画面で出て、Watch からは答えられないため。
 */

export type MenuItemId = 'log' | 'font' | 'bridge' | 'about';

export interface MenuItem {
  id: MenuItemId;
  label: string;
}

export const MENU_ITEMS: readonly MenuItem[] = [
  { id: 'log', label: 'Input log' },
  { id: 'font', label: 'Font test' },
  { id: 'bridge', label: 'Bridge status' },
  { id: 'about', label: 'How to use' },
];

export type Screen = { kind: 'menu' } | { kind: 'detail'; itemId: MenuItemId };

export interface AppState {
  cursor: number;
  screen: Screen;
  /** 新しいものが先頭。最大 [LOG_SIZE] 件 */
  log: ReceivedInput[];
  /** 一時的な案内（次の操作で消える） */
  notice: string | null;
}

export type Effect = 'none' | 'exit';

export const LOG_SIZE = 5;

export function initialState(): AppState {
  return { cursor: 0, screen: { kind: 'menu' }, log: [], notice: null };
}

export function reduce(state: AppState, received: ReceivedInput): { state: AppState; effect: Effect } {
  const log = [received, ...state.log].slice(0, LOG_SIZE);
  const base: AppState = { ...state, log, notice: null };

  if (state.screen.kind === 'detail') {
    // 詳細の画面では、タップでもダブルタップでもメニューに戻る
    if (received.input === 'tap' || received.input === 'double_tap') {
      return { state: { ...base, screen: { kind: 'menu' } }, effect: 'none' };
    }
    return { state: base, effect: 'none' };
  }

  switch (received.input) {
    case 'scroll_up':
      return { state: { ...base, cursor: Math.max(0, state.cursor - 1) }, effect: 'none' };
    case 'scroll_down':
      return { state: { ...base, cursor: Math.min(MENU_ITEMS.length - 1, state.cursor + 1) }, effect: 'none' };
    case 'tap':
      return { state: { ...base, screen: { kind: 'detail', itemId: MENU_ITEMS[state.cursor].id } }, effect: 'none' };
    case 'double_tap':
      if (isFromGlasses(received.source)) return { state: base, effect: 'exit' };
      return { state: { ...base, notice: 'Exit: double tap on R1' }, effect: 'none' };
    case 'long_press':
      return { state: base, effect: 'none' };
  }
}
