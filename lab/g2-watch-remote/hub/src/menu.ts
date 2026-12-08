import { isFromGlasses, type ReceivedInput } from './input';

/**
 * G2 に出すメニューの動き（表示とは分けて、入力 → 次の状態だけを決める）。
 *
 * R1・テンプル・Watch のどこから来た操作も、同じ [reduce] で扱う。
 * 「次へ（下）」と「決定（タップ）」の 2 つだけでも、すべての画面を回れるようにしている
 * （Watch の片手モードは、ダブルピンチ＝下、手首の回転＝タップ）。
 *
 * - メニューは、末尾の次で先頭に戻る（上も同じく、先頭の前で末尾に行く）
 * - 下の階層のメニューは、先頭に「← 戻る」を置く（一番上の階層には置かない）
 * - ページ（読むだけの画面）は、下で次のページ、タップで戻る
 * - 戻ったときは、前にいた位置にカーソルを戻す
 *
 * ダブルタップ（戻る）は、R1・両手モード用。一番上の画面でのダブルタップ（アプリの終了）は、
 * G2 からだけ受け付ける。終了の確認は Even の画面で出て、Watch からは答えられないため。
 */

export type PageId = 'log' | 'bridge' | 'howto' | 'font' | 'long';

export interface MenuNode {
  title: string;
  items: MenuItem[];
}

export type MenuItem =
  | { kind: 'page'; label: string; page: PageId }
  | { kind: 'menu'; label: string; menu: MenuNode };

/** 画面に並ぶ項目（下の階層では、先頭に「← 戻る」が入る） */
export type MenuEntry = MenuItem | { kind: 'back'; label: string };

export const BACK_ENTRY: MenuEntry = { kind: 'back', label: '← 戻る' };

export const ROOT_MENU: MenuNode = {
  title: 'G2 リモコン',
  items: [
    { kind: 'page', label: '入力ログ', page: 'log' },
    { kind: 'page', label: 'ブリッジの状態', page: 'bridge' },
    {
      kind: 'menu',
      label: '表示のテスト',
      menu: {
        title: '表示のテスト',
        items: [
          { kind: 'page', label: '文字の種類', page: 'font' },
          { kind: 'page', label: '長い文（ページ送り）', page: 'long' },
        ],
      },
    },
    { kind: 'page', label: '使い方', page: 'howto' },
  ],
};

export interface MenuFrame {
  menu: MenuNode;
  cursor: number;
}

export interface AppState {
  /** 開いているメニューの重なり。先頭が一番上の階層 */
  stack: MenuFrame[];
  /** 開いているページ。index は何ページ目か（表示のときにページ数で割った余りを使う） */
  page: { id: PageId; index: number } | null;
  /** 新しいものが先頭。最大 [LOG_SIZE] 件 */
  log: ReceivedInput[];
  /** 一時的な案内（次の操作で消える） */
  notice: string | null;
}

export type Effect = 'none' | 'exit';

export const LOG_SIZE = 5;

export function initialState(root: MenuNode = ROOT_MENU): AppState {
  return { stack: [{ menu: root, cursor: 0 }], page: null, log: [], notice: null };
}

export function currentFrame(state: AppState): MenuFrame {
  return state.stack[state.stack.length - 1];
}

/** いまのメニューに並ぶ項目 */
export function entriesOf(state: AppState): MenuEntry[] {
  const frame = currentFrame(state);
  return state.stack.length > 1 ? [BACK_ENTRY, ...frame.menu.items] : frame.menu.items;
}

function withCursor(state: AppState, cursor: number): AppState {
  const stack = [...state.stack];
  stack[stack.length - 1] = { ...currentFrame(state), cursor };
  return { ...state, stack };
}

function pop(state: AppState): AppState {
  return { ...state, stack: state.stack.slice(0, -1) };
}

function wrap(index: number, length: number): number {
  return ((index % length) + length) % length;
}

export function reduce(state: AppState, received: ReceivedInput): { state: AppState; effect: Effect } {
  const log = [received, ...state.log].slice(0, LOG_SIZE);
  const base: AppState = { ...state, log, notice: null };
  const none = (next: AppState) => ({ state: next, effect: 'none' as const });

  if (state.page) {
    switch (received.input) {
      case 'scroll_down':
        return none({ ...base, page: { ...state.page, index: state.page.index + 1 } });
      case 'scroll_up':
        return none({ ...base, page: { ...state.page, index: state.page.index - 1 } });
      case 'tap':
      case 'double_tap':
        return none({ ...base, page: null });
      case 'long_press':
        return none(base);
    }
  }

  const entries = entriesOf(state);
  const { cursor } = currentFrame(state);
  switch (received.input) {
    case 'scroll_down':
      return none(withCursor(base, wrap(cursor + 1, entries.length)));
    case 'scroll_up':
      return none(withCursor(base, wrap(cursor - 1, entries.length)));
    case 'tap': {
      const entry = entries[cursor];
      if (entry.kind === 'back') return none(pop(base));
      if (entry.kind === 'page') return none({ ...base, page: { id: entry.page, index: 0 } });
      return none({ ...base, stack: [...base.stack, { menu: entry.menu, cursor: 0 }] });
    }
    case 'double_tap':
      if (state.stack.length > 1) return none(pop(base));
      if (isFromGlasses(received.source)) return { state: base, effect: 'exit' };
      return none({ ...base, notice: '終了は R1 のダブルタップで' });
    case 'long_press':
      return none(base);
  }
}
