import type { IncomingMessage, ServerResponse } from 'node:http';
import type { EvenTerminalClient, LiveState, TurnResult } from './claude/even-terminal.ts';
import type { ClaudeSessions, SessionSummary } from './claude/sessions.ts';
import { ApiError, readJsonBody, send, tokenMatches } from './http.ts';

/**
 * G2 のダッシュボードのウィジェットと、作業が終わったときの知らせ（Even Hub の Widget と notify）。
 *
 * スマホの Even アプリが、60 秒おきに取りに来る。Even アプリは HTTPS にしか取りに行かないので、
 * PC の中（127.0.0.1）だけで待ち受け、`tailscale serve` で tailnet の中だけ HTTPS にする。
 * - 読むだけ。承認・指示は送れない（PC 側の API とは別の入り口・別の合言葉）
 * - 合言葉は `?w=`（Even アプリは、ほかのヘッダーを付けられない）
 *
 * | 道 | 中身 |
 * |---|---|
 * | GET /widget?w= | ダッシュボードに出す行（Claude Code の様子） |
 * | POST /notify?w= | まだ知らせていない「作業が終わった」を 1 件（`{"receivedIds":[...]}`） |
 */

/** 決まりの待ち受けの番号（PC 側の API の 8790 の隣） */
export const WIDGET_PORT = 8791;

/** ダッシュボードに出す行の名前（layout.json の containerName と、返す JSON の名前） */
export const WIDGET_FIELDS = ['head', 'counts', 's1', 's2', 's3', 's4', 's5', 's6'] as const;
export type WidgetField = (typeof WIDGET_FIELDS)[number];
export type WidgetData = Record<WidgetField, string>;

/** セッションを出す行の数 */
const SESSION_ROWS = 6;

/** Even Terminal の状態を確かめるのは、新しい方からこの数まで（PC 側の API の一覧と同じ） */
const LIVE_CHECK_COUNT = 10;

/** 知らせるのは、終わってからこの時間までのものだけ（知らせをオンにした直後に、古いものを出さない） */
export const NOTIFY_WINDOW_MS = 15 * 60_000;

/** 知らせの本文に入れる、Claude の返事の長さ（G2 では 1,000 字で切られる） */
const NOTIFY_TEXT_CHARS = 300;

/** 1 行に入れる文字の数の上限（はみ出た分は G2 が切る。返す JSON を小さくするため） */
const ROW_CHARS = 60;

export interface LiveSession {
  session: SessionSummary;
  live: LiveState;
}

export interface WidgetSnapshot {
  /** Even Terminal につながったか */
  connected: boolean;
  /** Even Terminal が持っているセッション（新しい順） */
  sessions: LiveSession[];
}

export interface Notification {
  available: true;
  id: string;
  title: string;
  description: string;
}

type Kind = 'permission' | 'question' | 'busy' | 'idle';

function kindOf(live: LiveState): Kind {
  if (live.pending) return live.pending.kind;
  return live.state === 'idle' ? 'idle' : 'busy';
}

const KIND_ORDER: readonly Kind[] = ['permission', 'question', 'busy', 'idle'];
const KIND_LABEL: Record<Kind, string> = { permission: '承認待ち', question: '質問待ち', busy: '作業中', idle: '指示待ち' };
const KIND_MARK: Record<Kind, string> = { permission: '承認', question: '質問', busy: '作業', idle: '待ち' };

function clip(text: string, max: number): string {
  const chars = [...text.replace(/\s+/g, ' ').trim()];
  return chars.length <= max ? chars.join('') : `${chars.slice(0, max - 1).join('')}…`;
}

/** 時刻（例: 09:05）。PC の時間帯で出す */
export function clockOf(now: number, timeZone?: string): string {
  return new Intl.DateTimeFormat('ja-JP', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone }).format(now);
}

function sessionName(session: SessionSummary): string {
  return session.project ? `${session.project}：${session.title}` : session.title;
}

/** ダッシュボードに出す行を作る */
export function widgetData(snapshot: WidgetSnapshot, now: number, timeZone?: string): WidgetData {
  const data = Object.fromEntries(WIDGET_FIELDS.map((field) => [field, ''])) as WidgetData;
  data.head = `Claude Code　${clockOf(now, timeZone)}`;
  if (!snapshot.connected) {
    data.counts = 'Even Terminal が止まっている';
    return data;
  }
  if (snapshot.sessions.length === 0) {
    data.counts = '動いているセッションなし';
    return data;
  }
  const byKind = new Map<Kind, LiveSession[]>(KIND_ORDER.map((kind) => [kind, []]));
  for (const item of snapshot.sessions) byKind.get(kindOf(item.live))?.push(item);
  data.counts = KIND_ORDER.filter((kind) => (byKind.get(kind)?.length ?? 0) > 0)
    .map((kind) => `${KIND_LABEL[kind]} ${byKind.get(kind)?.length}`)
    .join('・');
  const rows = KIND_ORDER.flatMap((kind) => (byKind.get(kind) ?? []).map((item) => `${KIND_MARK[kind]} ${sessionName(item.session)}`));
  rows.slice(0, SESSION_ROWS).forEach((row, index) => {
    data[`s${index + 1}` as WidgetField] = clip(row, ROW_CHARS);
  });
  return data;
}

export interface FinishedTurn {
  session: SessionSummary;
  result: TurnResult;
}

/** 知らせの番号（同じ作業を 2 回知らせない。Even Terminal を起動し直して番号が戻っても、かかった時間で見分ける） */
export function notificationId(turn: FinishedTurn): string {
  return `${turn.session.id}:${turn.result.messageId}:${turn.result.durationMs}`;
}

/**
 * まだ知らせていない「作業が終わった」を 1 件選ぶ（古いものから順に）。
 * 終わってから NOTIFY_WINDOW_MS より前のものは知らせない
 */
export function pickNotification(turns: readonly FinishedTurn[], receivedIds: readonly string[], now: number): Notification | null {
  const received = new Set(receivedIds);
  const next = turns
    .filter((turn) => now - turn.session.updatedAt <= NOTIFY_WINDOW_MS && !received.has(notificationId(turn)))
    .sort((a, b) => a.session.updatedAt - b.session.updatedAt)[0];
  if (!next) return null;
  const { session, result } = next;
  const status = result.success ? '終わりました' : '止まりました';
  const text = clip(result.text, NOTIFY_TEXT_CHARS);
  return {
    available: true,
    id: notificationId(next),
    title: clip(`Claude Code：${session.project || 'セッション'}`, 100),
    description: text ? `${clip(session.title, 60)} が${status}。${text}` : `${clip(session.title, 60)} が${status}。`,
  };
}

/** Even アプリが送ってくる、もう受け取った知らせの番号（`{"receivedIds":[...]}`。64 件まで） */
export function receivedIdsOf(body: unknown): string[] {
  const ids = (body as Record<string, unknown> | undefined)?.receivedIds;
  if (!Array.isArray(ids)) return [];
  return ids.filter((id): id is string => typeof id === 'string').slice(0, 64);
}

export class WidgetService {
  constructor(
    private readonly sessions: Pick<ClaudeSessions, 'list'>,
    private readonly evenTerminal: Pick<EvenTerminalClient, 'live' | 'lastResult'>,
    private readonly now: () => number = Date.now,
  ) {}

  /** 新しいセッションの、Even Terminal での様子 */
  async snapshot(): Promise<WidgetSnapshot> {
    const list = await this.sessions.list(LIVE_CHECK_COUNT);
    const lives = await Promise.all(list.map((session) => this.evenTerminal.live(session.id)));
    return {
      connected: lives.some((live) => live.connected),
      sessions: list.map((session, index) => ({ session, live: lives[index] })).filter((item) => item.live.managed),
    };
  }

  async data(): Promise<WidgetData> {
    return widgetData(await this.snapshot(), this.now());
  }

  /** まだ知らせていない「作業が終わった」。なければ `available: false` */
  async notification(receivedIds: readonly string[]): Promise<{ notification: Notification | { available: false } }> {
    const now = this.now();
    const { sessions } = await this.snapshot();
    // 次の指示で作業を始めていれば、知らせない（もう見ている）
    const idle = sessions.filter((item) => kindOf(item.live) === 'idle' && now - item.session.updatedAt <= NOTIFY_WINDOW_MS);
    const results = await Promise.all(idle.map((item) => this.evenTerminal.lastResult(item.session.id)));
    const turns = idle.flatMap((item, index) => {
      const result = results[index];
      return result ? [{ session: item.session, result }] : [];
    });
    return { notification: pickNotification(turns, receivedIds, now) ?? { available: false } };
  }
}

export interface WidgetHandlerOptions {
  service: Pick<WidgetService, 'data' | 'notification'>;
  /** ウィジェットの合言葉（~/.g2remote/widget-token） */
  token: () => string;
  log?: (message: string) => void;
}

/** ウィジェットの入り口。合言葉が合わなければ、道によらず 401 */
export function widgetRequestHandler(options: WidgetHandlerOptions) {
  return (req: IncomingMessage, res: ServerResponse): void => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    void (async () => {
      try {
        if (!tokenMatches(options.token(), url.searchParams.get('w'))) throw new ApiError(401, 'token');
        if (url.pathname === '/widget' && req.method === 'GET') {
          send(res, 200, await options.service.data());
          return;
        }
        if (url.pathname === '/notify' && req.method === 'POST') {
          send(res, 200, await options.service.notification(receivedIdsOf(await readJsonBody(req))));
          return;
        }
        throw new ApiError(404, 'not_found');
      } catch (error) {
        const status = error instanceof ApiError ? error.status : 500;
        const message = error instanceof Error ? error.message : String(error);
        if (status >= 500) options.log?.(`[widget] ${req.method} ${url.pathname}: ${message}`);
        send(res, status, { error: message });
      }
    })();
  };
}
