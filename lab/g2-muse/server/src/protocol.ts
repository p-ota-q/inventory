/**
 * G2 のアプリ（Even Hub のプラグイン）と中継サーバーの間でやりとりする文。
 *
 * - 文字のフレーム: JSON（下の型）
 * - バイナリのフレーム: マイクの音（16 kHz・16 bit・モノラルの PCM、リトルエンディアン）
 *
 * 端末から送れるのは、この 5 種類と音だけ。
 * Meta 側の設定（モデル・指示・上限）は、すべてサーバーが決める。
 */

/** プロトコルの版。合わない端末には、更新を促す */
export const PROTOCOL_VERSION = 1;

export type ClientMessage =
  | { type: 'hello'; token: string; version: number }
  | { type: 'start' }
  | { type: 'stop' }
  | { type: 'cancel' }
  | { type: 'reset' };

/** 端末に返す失敗の種類。中身（Meta のエラー文など）は返さない */
export type ErrorCode =
  | 'protocol' // 送り方が違う
  | 'version' // アプリが古い
  | 'auth' // 合言葉が違う
  | 'limit' // 1 日の回数を超えた
  | 'busy' // 前の問いかけを処理中
  | 'empty' // 聞き取れなかった
  | 'asr' // 文字起こしに失敗
  | 'chat' // 答えを作れなかった
  | 'timeout'; // 時間切れ

export type ServerMessage =
  | { type: 'ready'; maxTurnSeconds: number; turnsLeftToday: number }
  | { type: 'listening' }
  | { type: 'partial'; text: string }
  | { type: 'heard'; text: string }
  | { type: 'answer.delta'; text: string }
  | { type: 'answer.done' }
  | { type: 'cancelled' }
  | { type: 'reset.done' }
  | { type: 'error'; code: ErrorCode; message: string };

/** 端末に出す文（日本語）。理由の細部は出さない */
export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  protocol: '送り方が違います',
  version: 'アプリを新しくしてください',
  auth: '合言葉が違います',
  limit: '今日の回数を使い切りました',
  busy: '前の問いかけを処理しています',
  empty: '聞き取れませんでした',
  asr: '文字にできませんでした',
  chat: '答えを作れませんでした',
  timeout: '時間切れです',
};

/** 文字のフレームを読む。形が合わなければ null */
export function parseClientMessage(raw: string): ClientMessage | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const record = value as Record<string, unknown>;
  switch (record.type) {
    case 'hello':
      if (typeof record.token !== 'string' || record.token.length === 0 || record.token.length > 200) return null;
      if (typeof record.version !== 'number') return null;
      return { type: 'hello', token: record.token, version: record.version };
    case 'start':
    case 'stop':
    case 'cancel':
    case 'reset':
      return { type: record.type };
    default:
      return null;
  }
}
