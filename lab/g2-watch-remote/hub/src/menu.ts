import { SESSIONS_KEY, type Loadable } from './data';
import { isFromGlasses, type ReceivedInput } from './input';
import type { BridgeNote, NotificationStatus } from './notifications';
import { attentionItems, sourceItems, viewedSessionId, VOICE_SOURCE } from './sources';
import { LAYOUT_NAMES, type LayoutName, maxTop, pageStep } from './text';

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
 * - 記事・コード・会話（doc）のページは長いので、端で折り返さない（最初の前・最後の次には行かない）。
 *   位置は行で持つ（指示から選んだとき、その指示を画面の一番上から出せるように）
 * - 戻ったときは、前にいた位置にカーソルを戻す
 *
 * 一番上の画面でのダブルタップ（アプリの終了）は、G2 からだけ受け付ける。
 * 終了の確認は Even の画面で出て、Watch からは答えられないため。
 */

/**
 * note: 通知 1 件（param に通知の key）、nav: 道案内、
 * doc: PC から読んだ長い文（param に中身のキー。記事・コード・Claude の会話）
 */
export type PageId = 'log' | 'bridge' | 'howto' | 'font' | 'edge' | 'long' | 'note' | 'nav' | 'doc';
export type SettingId = 'auto' | 'speed' | 'spacing' | 'amount' | 'split';

export interface PageRef {
  id: PageId;
  /**
   * doc 以外: 何ページ目か（表示のときにページ数で割った余りを使う）。
   * doc: 画面の一番上に出す行
   */
  index: number;
  param?: string;
  /** 中身が増えたら、最後のページについていく（Claude の会話の「最新を読む」） */
  follow?: boolean;
  /** 中身が読めたら、この項目（Claude の会話の何件目か）のあるページへ動く */
  anchor?: number;
}

export interface MenuNode {
  title: string;
  items: MenuItem[];
  /**
   * 項目を、データから作るメニュー。
   * notifications: ブリッジが受け取った通知、それ以外: PC から読んだデータ（sources.ts）
   */
  source?: string;
  /** 先頭に、Claude Code の承認・質問への近道を出す（一番上のメニュー） */
  attention?: boolean;
}

/** PC に頼む操作（Claude Code の承認・質問への答え・中断・指示） */
export type Action =
  /** toolUseId: 答える承認・質問。待ちが別のものに変わっていたら、PC 側の API が断る */
  | { type: 'permission'; sessionId: string; decision: string; toolUseId?: string }
  | { type: 'question'; sessionId: string; answer: string; toolUseId?: string }
  | { type: 'interrupt'; sessionId: string }
  /** Watch で話した指示を送る */
  | { type: 'prompt'; sessionId: string; text: string }
  /** いつものセッションを、PC で Even Terminal の下に開き直す（指示を送れるようにする） */
  | { type: 'reopen'; sessionId: string };

/** Watch で話した、Claude Code への指示（G2 で確かめてから送る） */
export interface VoiceDraft {
  text: string;
  /** 話したときに見ていた Claude Code のセッション（送り先の候補） */
  sessionId: string | null;
  /** 受け取った時刻 */
  at: number;
}

export type MenuItem =
  | { kind: 'page'; label: string; page: PageId; param?: string; follow?: boolean; anchor?: number }
  | { kind: 'menu'; label: string; menu: MenuNode }
  | { kind: 'setting'; setting: SettingId }
  /** 決定すると PC に頼む。popAfter: そのあと戻る階層の数 */
  | { kind: 'action'; label: string; action: Action; popAfter?: number }
  /** 選べない、案内だけの行（通知がまだないときなど） */
  | { kind: 'label'; label: string };

/** 画面に並ぶ項目（下の階層では、先頭に「← 戻る」が入る） */
export type MenuEntry = MenuItem | { kind: 'back'; label: string };

export const BACK_ENTRY: MenuEntry = { kind: 'back', label: '← 戻る' };

export const NOTIFICATIONS_MENU: MenuNode = { title: '通知', items: [], source: 'notifications' };

export const CLAUDE_MENU: MenuNode = { title: 'Claude Code', items: [], source: 'cc:sessions' };

/** 話した指示を確かめる画面（中身は sources.ts の voiceItems） */
export const VOICE_MENU: MenuNode = { title: '話した指示', items: [], source: VOICE_SOURCE };

export const ROOT_MENU: MenuNode = {
  title: 'G2 リモコン',
  attention: true,
  items: [
    { kind: 'menu', label: 'Claude Code', menu: CLAUDE_MENU },
    { kind: 'menu', label: 'ニュース', menu: { title: 'ニュース', items: [], source: 'news' } },
    {
      kind: 'menu',
      label: 'GitHub',
      menu: {
        title: 'GitHub',
        items: [
          { kind: 'menu', label: '自分のリポジトリ', menu: { title: '自分のリポジトリ', items: [], source: 'gh:repos:mine' } },
          { kind: 'menu', label: 'スター付き', menu: { title: 'スター付き', items: [], source: 'gh:repos:starred' } },
        ],
      },
    },
    {
      kind: 'menu',
      label: '設定',
      menu: {
        title: '設定',
        items: [
          { kind: 'setting', setting: 'auto' },
          { kind: 'setting', setting: 'speed' },
          { kind: 'setting', setting: 'spacing' },
          { kind: 'setting', setting: 'amount' },
          { kind: 'setting', setting: 'split' },
        ],
      },
    },
    { kind: 'page', label: '使い方', page: 'howto' },
    // 通知（LINE・道案内）は、いまは使わないが残しておく（本人の希望、2026-12-11）
    { kind: 'menu', label: '通知', menu: NOTIFICATIONS_MENU },
    { kind: 'page', label: '道案内', page: 'nav' },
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
          { kind: 'page', label: '画面の端', page: 'edge' },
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

/** 表示の設定 */
export interface DisplaySettings {
  /** 会話で、指示と返事の間・段落の間に空行を入れる（詰めたい人は切る） */
  spacing: boolean;
  /** 1 画面の量（text.ts の LAYOUTS） */
  amount: LayoutName;
  /** 画面を 2 つに分ける（大きい窓で操作し、小さい窓で見る。長押しで入れ替える） */
  split: boolean;
}

/** 決まりは「最大」（一度に読める量を増やしたい、本人の希望、2026-12-20） */
export const DEFAULT_DISPLAY: DisplaySettings = { spacing: true, amount: 'max', split: false };

/**
 * スマホに覚えた表示の設定を読む。0.1.2 までは「1 画面の量」を「多め」かどうか（dense）で覚えていた。
 * 多めを選んでいた人は多めのまま、そうでなければ決まり（最大）にする
 */
export function displayFromSaved(saved: unknown): DisplaySettings {
  const value = (typeof saved === 'object' && saved !== null ? saved : {}) as { spacing?: unknown; amount?: unknown; dense?: unknown };
  const amount = LAYOUT_NAMES.includes(value.amount as LayoutName)
    ? (value.amount as LayoutName)
    : value.dense === true
      ? 'dense'
      : DEFAULT_DISPLAY.amount;
  return {
    spacing: typeof value.spacing === 'boolean' ? value.spacing : DEFAULT_DISPLAY.spacing,
    amount,
    split: typeof (value as { split?: unknown }).split === 'boolean' ? (value as { split: boolean }).split : DEFAULT_DISPLAY.split,
  };
}

/** 1 画面の量を次へ回す（ふつう → 多め → 最大 → ふつう） */
export function nextAmount(amount: LayoutName): LayoutName {
  return LAYOUT_NAMES[(LAYOUT_NAMES.indexOf(amount) + 1) % LAYOUT_NAMES.length];
}

/** 手でカーソルを動かしたあと、自動送りを止めておく時間 */
export const MANUAL_PAUSE_MS = 4000;

/**
 * 自動送りの直後にこの時間内で決定が届いたら、動く前の項目を決定する。
 * ジェスチャーの判定と通信に少し時間がかかるので、1 つ先に進みすぎるのを防ぐ
 */
export const SELECT_GRACE_MS = 500;

/**
 * 話した指示の確かめる画面が出て（中身が置き換わって）から、この時間は決定でも送らない。
 * 画面が出る前の画面に向けた決定や、文が言い直された直後の決定で、読まないまま送らないため
 */
export const VOICE_SEND_GUARD_MS = 1500;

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
  display: DisplaySettings;
  /** カーソルや画面が最後に変わった時刻。自動送りの間隔は、ここから数える */
  changedAt: number;
  /** 手でカーソルを動かした時刻。このあと [MANUAL_PAUSE_MS] の間は自動送りを止める */
  manualAt: number;
  /** 直前の自動送り（時刻と、動く前のカーソルの位置） */
  lastAuto: { at: number; previousCursor: number } | null;
  notes: NotesState;
  /** PC から読んだデータ（キーごと。data.ts） */
  data: Record<string, Loadable>;
  /** Watch で話した指示（送るか、やめるまで持つ） */
  voice: VoiceDraft | null;
  /**
   * 画面を 2 つに分けているときの、小さい窓の位置（メニューと開いているページ）。
   * 操作するのは、いつも大きい窓（stack と page）。長押しで、2 つの窓の位置を入れ替える
   */
  other: PaneView | null;
}

/** 窓ごとに覚えている位置 */
export interface PaneView {
  stack: MenuFrame[];
  page: PageRef | null;
}

/** exit: アプリを閉じる、action: PC に頼む（[ReduceResult.action]） */
export type Effect = 'none' | 'exit' | 'action';

export interface ReduceResult {
  state: AppState;
  effect: Effect;
  action?: Action;
}

/** [reduce] に渡す、そのときの情報 */
export interface ReduceEnv {
  now: number;
  /** ページの数（中身は表示の側で決まるので、外から渡す） */
  pageCount: (page: PageRef) => number;
  /** 長い文（doc）の行の数 */
  lineCount?: (page: PageRef) => number;
}

export const LOG_SIZE = 5;

export function initialState(now: number, auto: AutoAdvance = DEFAULT_AUTO_ADVANCE, root: MenuNode = ROOT_MENU): AppState {
  return {
    stack: [{ menu: root, cursor: 0 }],
    page: null,
    log: [],
    notice: null,
    auto,
    display: DEFAULT_DISPLAY,
    changedAt: now,
    manualAt: Number.NEGATIVE_INFINITY,
    lastAuto: null,
    notes: { status: 'loading', messages: [], navigation: null },
    data: {},
    voice: null,
    other: null,
  };
}

/**
 * 画面を 2 つに分ける・やめる。分けたときの小さい窓は、一番上のメニューから始める。
 * 分けている間に設定を読み直しても、小さい窓の位置は残す
 */
export function withSplit(state: AppState, split: boolean): AppState {
  if (!split) return { ...state, display: { ...state.display, split }, other: null };
  return { ...state, display: { ...state.display, split }, other: state.other ?? { stack: [{ ...state.stack[0], cursor: 0 }], page: null } };
}

/** 大きい窓と小さい窓の位置を入れ替える */
export function swapPanes(state: AppState, now: number): AppState {
  if (!state.other) return state;
  return {
    ...state,
    stack: state.other.stack,
    page: state.other.page,
    other: { stack: state.stack, page: state.page },
    changedAt: now,
    manualAt: now,
    lastAuto: null,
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

/** エラーの文（Error 以外が投げられても文にする） */
export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * メニューに並ぶ項目。データから作る項目は、作る途中でエラーになっても止めずに 1 行で出す。
 * 前は、データの形が思っていたのと違うと、どの操作でもエラーになり、G2 が止まって見えた（2026-12-20）
 */
function itemsOf(menu: MenuNode, state: AppState): MenuItem[] {
  if (menu.attention) {
    // 一番上の画面は、近道が作れなくても、いつもの項目は出す（戻れる場所をなくさない）
    let attention: MenuItem[] = [];
    try {
      attention = attentionItems(state);
    } catch {
      attention = [];
    }
    return [...attention, ...menu.items];
  }
  if (!menu.source) return menu.items;
  try {
    return dataItemsOf(menu.source, state);
  } catch (error) {
    return [{ kind: 'label', label: `表示できない: ${errorText(error)}` }];
  }
}

function dataItemsOf(source: string, state: AppState): MenuItem[] {
  if (source !== 'notifications') return sourceItems(source, state);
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

/** 項目が減っても、カーソルがはみ出さないようにする */
function clampCursor(state: AppState): AppState {
  const length = entriesOf(state).length;
  const { cursor } = currentFrame(state);
  return cursor < length ? state : withCursor(state, Math.max(0, length - 1));
}

/**
 * 思わぬエラーのあと、一番上の画面に戻す。読んだデータも捨てて読み直す。
 * 同じ画面・同じデータで何度もエラーになり、操作できなくなるのを防ぐ（2026-12-20）
 */
export function recover(state: AppState, error: unknown): AppState {
  return {
    ...state,
    stack: [{ ...state.stack[0], cursor: 0 }],
    page: null,
    voice: null,
    other: state.other ? { stack: [{ ...state.stack[0], cursor: 0 }], page: null } : null,
    data: {},
    notice: `エラーのため最初に戻った: ${errorText(error)}`,
  };
}

/**
 * ブリッジから読んだ通知を入れる。通知の一覧を開いているときは、数が減ってもカーソルがはみ出さないようにする
 */
export function withNotes(state: AppState, notes: NotesState): AppState {
  return clampCursor({ ...state, notes });
}

/** PC から読んだデータを入れる */
export function withData(state: AppState, key: string, value: Loadable): AppState {
  const next = { ...state, data: { ...state.data, [key]: value } };
  return clampCursor(key === SESSIONS_KEY ? followAttention(state, next, value.at) : next);
}

/**
 * 戻る。一番上まで戻ったとき、Claude Code の承認・質問を待っていれば、カーソルをその近道に置く
 * （ほかの画面で一番下の行の「承認待ち」に気づいて戻ったら、すぐ決定できるように）
 */
function backTo(state: AppState, stack: MenuFrame[]): AppState {
  if (stack.length === 1 && stack[0].menu.attention && attentionItems(state).length > 0) {
    return { ...state, stack: [{ ...stack[0], cursor: 0 }] };
  }
  return { ...state, stack };
}

/**
 * 一番上のメニューの近道（承認・質問）が増減しても、カーソルが同じ項目を指すようにする。
 * 新しい近道が出たとき、一番上の画面にいれば、カーソルを近道に移す（60 秒以内に答えられるように）
 */
function followAttention(before: AppState, next: AppState, now: number): AppState {
  const root = next.stack[0];
  if (!root.menu.attention) return next;
  const delta = attentionItems(next).length - attentionItems(before).length;
  if (delta === 0) return next;
  const stack = [...next.stack];
  if (delta > 0 && stack.length === 1 && !next.page) {
    stack[0] = { ...root, cursor: 0 };
    return { ...next, stack, changedAt: now, lastAuto: null };
  }
  stack[0] = { ...root, cursor: Math.max(0, root.cursor + delta) };
  return { ...next, stack };
}

/**
 * Watch で話した指示を受け取り、確かめる画面を一番上に重ねる（読んでいたページは閉じる）。
 *
 * - 送り先の候補は、いま見ている Claude Code のセッション
 * - 確かめる画面を開いている間に次の指示が来たら、中身を置き換える（送り先の候補はそのまま）
 * - カーソルは「送る」に置き、自動送りを少し止める（文を読んでから、ピンチで送れるように）
 * - 出てから [VOICE_SEND_GUARD_MS] の間は、決定でも送らない（[reduce]）
 */
export function withVoice(state: AppState, text: string, now: number): AppState {
  const reopening = currentFrame(state).menu.source === VOICE_MENU.source;
  const stack = reopening ? state.stack.slice(0, -1) : state.stack;
  const sessionId = reopening && state.voice ? state.voice.sessionId : viewedSessionId(state);
  const next: AppState = {
    ...state,
    voice: { text, sessionId, at: now },
    page: null,
    stack: [...stack, { menu: VOICE_MENU, cursor: 0 }],
    changedAt: now,
    manualAt: now,
    lastAuto: null,
  };
  const send = entriesOf(next).findIndex((entry) => entry.kind === 'action');
  return send >= 0 ? withCursor(next, send) : next;
}

export function reduce(state: AppState, received: ReceivedInput, env: ReduceEnv): ReduceResult {
  const { now } = env;
  const log = [received, ...state.log].slice(0, LOG_SIZE);
  const base: AppState = { ...state, log, notice: null };
  const none = (next: AppState) => ({ state: next, effect: 'none' as const });
  // 画面が変わった（自動送りは、ここから間隔を数え直す）
  const changed = (next: AppState) => none({ ...next, changedAt: now, lastAuto: null });

  // 長押し: 画面を分けているときは窓の入れ替え、分けていないときは自動送りのオン・オフ
  if (received.input === 'long_press') return changed(base.other ? swapPanes(base, now) : toggleAuto(base));

  if (state.page?.id === 'doc') {
    // 長い文: 1 画面分ずつ進む（前の画面の最後の 1 行は、次の画面の一番上にも出す）。端で折り返さない。
    // 最後まで来ているときは、中身が増えたらついていく
    const page = state.page;
    const lastTop = maxTop(env.lineCount?.(page) ?? 0);
    const top = Math.max(0, Math.min(lastTop, page.index));
    const step = pageStep();
    const goTo = (next: number) => changed({ ...base, page: { ...page, index: next, follow: next >= lastTop, anchor: undefined } });
    switch (received.input) {
      case 'tap':
        if (top < lastTop) return goTo(Math.min(lastTop, top + step));
        return changed({ ...base, page: null });
      case 'scroll_down':
        return goTo(Math.min(lastTop, top + step));
      case 'scroll_up':
        return goTo(Math.max(0, top - step));
      case 'double_tap':
        return changed({ ...base, page: null });
    }
  }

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
          return changed(backTo(at, at.stack.slice(0, -1)));
        case 'page': {
          const page: PageRef = { id: entry.page, index: 0, param: entry.param };
          if (entry.follow) page.follow = true;
          if (entry.anchor !== undefined) page.anchor = entry.anchor;
          return changed({ ...at, page });
        }
        case 'action': {
          if (entry.action.type === 'prompt' && state.voice && now - state.voice.at < VOICE_SEND_GUARD_MS) {
            return none({ ...at, notice: '文を確かめてから、もう一度決定' });
          }
          const popped = entry.popAfter ? at.stack.slice(0, Math.max(1, at.stack.length - entry.popAfter)) : at.stack;
          return { state: { ...backTo(at, popped), changedAt: now, lastAuto: null }, effect: 'action', action: entry.action };
        }
        case 'menu':
          return changed({ ...at, stack: [...at.stack, { menu: entry.menu, cursor: 0 }] });
        case 'setting':
          if (entry.setting === 'auto') return changed(toggleAuto(at));
          if (entry.setting === 'spacing') return changed({ ...at, display: { ...at.display, spacing: !at.display.spacing } });
          if (entry.setting === 'amount') return changed({ ...at, display: { ...at.display, amount: nextAmount(at.display.amount) } });
          if (entry.setting === 'split') return changed(withSplit(at, !at.display.split));
          return changed({ ...at, auto: { ...at.auto, intervalMs: nextInterval(at.auto.intervalMs) } });
        case 'label':
          return none(at);
      }
      break;
    }
    case 'double_tap':
      if (state.stack.length > 1) return changed(backTo(base, base.stack.slice(0, -1)));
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
