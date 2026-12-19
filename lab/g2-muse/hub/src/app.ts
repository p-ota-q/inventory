import type { ServerMessage } from '../../server/src/protocol.ts';
import { BODY_LINES, lastLines, truncate, wrapText } from './text.ts';

/**
 * G2 のアプリの状態と、操作・サーバーの返事による移り変わり。
 * 副作用（マイク・送信・終了）は Effect として返し、main.ts が行う。テストしやすくするため。
 */

/** R1 リング・テンプルの操作 */
export type Input = 'tap' | 'double_tap' | 'scroll_up' | 'scroll_down' | 'long_press';

/** 中継サーバーとのつながり */
export type Link = 'no-token' | 'connecting' | 'online' | 'offline';

export type Phase = 'idle' | 'listening' | 'thinking' | 'answering';

export interface AppState {
  link: Link;
  phase: Phase;
  /** マイクの音が届き始めたか（開けてから届くまでに間があるため、届くまでは「準備中」と出す） */
  micLive: boolean;
  /** 話している途中の文字 */
  partial: string;
  /** 確定した問いかけ */
  heard: string;
  answer: string;
  /** 答えの何ページ目か（0 から） */
  page: number;
  /** 答えが届くあいだ、最後のページを追うか（スクロールしたら止める） */
  follow: boolean;
  /** 一言の知らせ（下の行に出す。次の操作で消す） */
  notice: string | null;
  turnsLeft: number | null;
}

export type Command = 'start' | 'stop' | 'cancel' | 'reset';

export type Effect = { type: 'mic'; on: boolean } | { type: 'send'; command: Command } | { type: 'exit' };

export interface Step {
  state: AppState;
  effects: Effect[];
}

export function initialState(link: Link): AppState {
  return {
    link,
    phase: 'idle',
    micLive: false,
    partial: '',
    heard: '',
    answer: '',
    page: 0,
    follow: true,
    notice: null,
    turnsLeft: null,
  };
}

function answerPages(state: AppState): number {
  return Math.max(1, Math.ceil(wrapText(state.answer).length / BODY_LINES));
}

/** 進んでいる問いかけを止めて、待ちに戻す */
function stopTurn(state: AppState, notice: string | null, send: Command | null): Step {
  const effects: Effect[] = [];
  if (state.phase === 'listening') effects.push({ type: 'mic', on: false });
  if (send && state.phase !== 'idle') effects.push({ type: 'send', command: send });
  return { state: { ...state, phase: 'idle', partial: '', notice }, effects };
}

/**
 * 操作。
 * - タップ: 話し始める／話し終わる
 * - ダブルタップ: 取りやめる。待っているときは、アプリを閉じる（G2 からの操作だけ）
 * - 長押し: 新しい話題（これまでのやりとりを忘れる）
 * - 上下: 答えのページ送り
 */
export function onInput(current: AppState, input: Input): Step {
  const state = { ...current, notice: null };
  switch (input) {
    case 'tap':
      if (state.link !== 'online') {
        return { state: { ...state, notice: state.link === 'no-token' ? '合言葉を入れてください' : 'つながっていません' }, effects: [] };
      }
      if (state.phase === 'idle') {
        return {
          state: { ...state, phase: 'listening', micLive: false, partial: '', heard: '', answer: '', page: 0, follow: true },
          effects: [
            { type: 'mic', on: true },
            { type: 'send', command: 'start' },
          ],
        };
      }
      if (state.phase === 'listening') {
        return {
          state: { ...state, phase: 'thinking' },
          effects: [
            { type: 'mic', on: false },
            { type: 'send', command: 'stop' },
          ],
        };
      }
      return { state, effects: [] };
    case 'double_tap':
      if (state.phase === 'idle') return { state, effects: [{ type: 'exit' }] };
      return stopTurn(state, '取りやめました', 'cancel');
    case 'long_press':
      if (state.phase !== 'idle' || state.link !== 'online') return { state, effects: [] };
      return {
        state: { ...state, heard: '', answer: '', page: 0 },
        effects: [{ type: 'send', command: 'reset' }],
      };
    case 'scroll_up':
      return { state: { ...state, page: Math.max(0, state.page - 1), follow: false }, effects: [] };
    case 'scroll_down':
      return { state: { ...state, page: Math.min(answerPages(state) - 1, state.page + 1), follow: false }, effects: [] };
  }
}

/** 中継サーバーからの返事 */
export function onServer(state: AppState, message: ServerMessage): Step {
  switch (message.type) {
    case 'ready':
      return { state: { ...state, link: 'online', turnsLeft: message.turnsLeftToday }, effects: [] };
    case 'listening':
      return { state, effects: [] };
    case 'partial':
      return state.phase === 'listening' || state.phase === 'thinking'
        ? { state: { ...state, partial: message.text }, effects: [] }
        : { state, effects: [] };
    case 'heard':
      return { state: { ...state, phase: 'thinking', heard: message.text, partial: '' }, effects: [] };
    case 'answer.delta': {
      if (state.phase !== 'thinking' && state.phase !== 'answering') return { state, effects: [] };
      const next = { ...state, phase: 'answering' as const, answer: state.answer + message.text };
      return { state: next.follow ? { ...next, page: answerPages(next) - 1 } : next, effects: [] };
    }
    case 'answer.done':
      return {
        state: { ...state, phase: 'idle', turnsLeft: state.turnsLeft === null ? null : Math.max(0, state.turnsLeft - 1) },
        effects: [],
      };
    case 'cancelled':
      return { state: { ...state, phase: 'idle', partial: '' }, effects: [] };
    case 'reset.done':
      return { state: { ...state, notice: '新しい話題にしました' }, effects: [] };
    case 'error': {
      const step = stopTurn(state, message.message, null);
      if (message.code === 'auth') step.state.link = 'no-token';
      return step;
    }
  }
}

/** マイクの音が届いた（聞いている間の最初の 1 つで、表示を「聞いています」にする） */
export function onAudio(state: AppState): Step {
  if (state.phase !== 'listening' || state.micLive) return { state, effects: [] };
  return { state: { ...state, micLive: true }, effects: [] };
}

/** つながりが変わった。切れたら、話している途中でもマイクを止める */
export function onLink(state: AppState, link: Link): Step {
  if (link === 'online' || state.phase === 'idle') return { state: { ...state, link }, effects: [] };
  const step = stopTurn({ ...state, link }, '接続が切れました', null);
  return step;
}

function header(state: AppState): string {
  switch (state.link) {
    case 'no-token':
      return 'Muse  合言葉を入れてください';
    case 'connecting':
      return 'Muse  つないでいます…';
    case 'offline':
      return 'Muse  つながりません（再接続中）';
    case 'online':
      break;
  }
  switch (state.phase) {
    case 'listening':
      return state.micLive ? '● 聞いています' : '○ マイクを準備しています';
    case 'thinking':
      return '… 考えています';
    default:
      return state.heard ? truncate(`「${state.heard}」`) : 'Muse';
  }
}

function body(state: AppState): string[] {
  switch (state.phase) {
    case 'listening':
      if (!state.micLive) return ['少し待ってから', '話してください。'];
      return state.partial ? lastLines(state.partial) : ['話してください。', '終わったらタップします。'];
    case 'thinking':
      return state.heard ? wrapText(`「${state.heard}」`).slice(0, BODY_LINES) : lastLines(state.partial || '文字にしています…');
    default:
      break;
  }
  if (state.answer) {
    const lines = wrapText(state.answer);
    return lines.slice(state.page * BODY_LINES, (state.page + 1) * BODY_LINES);
  }
  return ['タップして話しかけると、', 'Muse が文字で答えます。'];
}

function footer(state: AppState): string {
  if (state.notice) return truncate(state.notice);
  const pages = state.answer ? answerPages(state) : 1;
  const pageMark = pages > 1 ? ` ${state.page + 1}/${pages}` : '';
  switch (state.phase) {
    case 'listening':
      return 'タップ:送る 2回:やめる';
    case 'thinking':
    case 'answering':
      return `2回:やめる${pageMark}`;
    case 'idle':
      return `タップ:話す 長押し:新しい話題${pageMark}`;
  }
}

/** G2 の画面に出す文（7 行まで） */
export function render(state: AppState): string {
  const lines = body(state);
  while (lines.length < BODY_LINES) lines.push('');
  return [header(state), ...lines.slice(0, BODY_LINES), footer(state)].join('\n');
}
