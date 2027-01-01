import { versionNotice, installedVersion } from './claude/even-terminal-check.ts';
import { EvenTerminalClient, withDeadline, type LiveState, type PendingAction } from './claude/even-terminal.ts';
import { win32 } from 'node:path';
import { SessionReopener } from './claude/reopen.ts';
import { checkSessionId, ClaudeSessions, SESSION_PAGE_SIZE } from './claude/sessions.ts';
import { formatToolInput } from './claude/transcript.ts';
import { DocsService } from './docs.ts';
import type { FetchFn } from './fetch-text.ts';
import { GitHubService, type TokenProvider } from './github.ts';
import { ApiError, Router } from './http.ts';
import { NewsService } from './news.ts';

/**
 * PC 側の API の道の一覧。
 *
 * | 道 | 中身 |
 * |---|---|
 * | GET /news/feeds | フィードの一覧 |
 * | GET /news/feeds/:id | フィードの記事の一覧 |
 * | GET /news/article?url= | 記事の本文（フィードに出てきた記事だけ） |
 * | GET /docs/index | 自分のドキュメントサイトの目次（一番上のページの見出しごとのリンクと、サイドバー） |
 * | GET /docs/page?path= | ドキュメントサイトのページの本文（サイトの中だけ） |
 * | GET /github/repos?kind=mine\|starred | リポジトリの一覧 |
 * | GET /github/tree?repo=&path=&ref= | フォルダの中身（ref: ブランチ。なければ既定のブランチ） |
 * | GET /github/file?repo=&path=&ref= | ファイルの中身 |
 * | GET /github/branches?repo= | ブランチの一覧（最後のコミットが新しい順） |
 * | GET /github/pulls?repo= | PR の一覧（更新が新しい順） |
 * | GET /github/pull?repo=&number= | PR の説明・変更されたファイルの差分・CI の結果 |
 * | GET /claude/sessions?offset= | Claude Code のセッションの一覧（30 件ずつ。最初の 10 件は Even Terminal の状態つき。困りごとがあれば evenTerminalNote） |
 * | GET /claude/sessions/:id?after= | 会話の中身（after 番目から後ろ）といまの状態 |
 * | POST /claude/sessions/:id/permission | 承認する・しない（`{"decision":"allow"\|"allowAlways"\|"deny","toolUseId"?:"..."}`。待ちが変わっていたら 409） |
 * | POST /claude/sessions/:id/question | 質問に答える（`{"answer":"...","toolUseId"?:"..."}`） |
 * | POST /claude/sessions/:id/interrupt | 中断する |
 * | POST /claude/sessions/:id/prompt | 指示を送る（`{"text":"..."}`。Even Terminal で動いているセッションだけ。作業中なら順番待ち） |
 * | POST /claude/sessions/:id/reopen | いつものセッションを、PC の新しい窓で Even Terminal の下に開き直す（ほかで開いていたら 409） |
 */

export interface ApiServices {
  news: NewsService;
  docs: DocsService;
  github: GitHubService;
  sessions: ClaudeSessions;
  evenTerminal: EvenTerminalClient;
  reopener: SessionReopener;
  /** Even Terminal につながっているときの知らせ（確かめていない版など）。なければ null */
  evenTerminalNotice?: () => string | null;
}

/** 入れてある Even Terminal の版を読む間隔（上げたら、1 分ほどで一覧の知らせが変わる） */
const VERSION_CHECK_MS = 60_000;

/** 確かめていない版の知らせ（入れてある版を、少しの間だけ覚えておく） */
export function cachedVersionNotice(read: () => string | null = installedVersion, now: () => number = Date.now): () => string | null {
  let cached: { notice: string | null; at: number } | null = null;
  return () => {
    const at = now();
    if (!cached || at - cached.at > VERSION_CHECK_MS) cached = { notice: versionNotice(read()), at };
    return cached.notice;
  };
}

export function createServices(options: { fetchFn?: FetchFn; githubToken?: TokenProvider; projectsDir?: string } = {}): ApiServices {
  return {
    news: new NewsService(options.fetchFn),
    docs: new DocsService(options.fetchFn),
    github: new GitHubService(options.githubToken, options.fetchFn),
    sessions: new ClaudeSessions(options.projectsDir),
    evenTerminal: new EvenTerminalClient(undefined, options.fetchFn),
    reopener: new SessionReopener(),
    evenTerminalNotice: cachedVersionNotice(),
  };
}

/** 一覧で Even Terminal の状態を確かめるのは、新しい方からこの数まで */
const LIVE_CHECK_COUNT = 10;

/**
 * 承認・質問の待ちに、会話の記録から分かることを足す。
 * - 待ち始めた時刻: ツールを呼び出した記録の時刻（PC 側の API が最初に見た時刻より正確）
 * - 承認の中身: ツールに渡す値の全体（Even Terminal は 1 行の説明しか渡さない）
 */
async function withTranscript(sessions: ClaudeSessions, id: string, live: LiveState, detail: boolean): Promise<LiveState> {
  const pending = live.pending;
  if (!pending?.toolUseId) return live;
  const use = await sessions.toolUse(id, pending.toolUseId).catch(() => null);
  if (!use) return live;
  let next = use.at !== null && pending.requestedAt !== null ? withDeadline(pending, Math.min(use.at, pending.requestedAt)) : pending;
  if (detail && next.kind === 'permission') next = { ...next, input: formatToolInput(use.name, use.input) };
  return { ...live, pending: next };
}

/**
 * いま待っている承認・質問を読み、答えようとしているものか確かめる（body の toolUseId があるとき）。
 * G2 で見ていた承認が期限切れになり、次の承認に変わったあとで決定すると、見ていない操作を許可してしまう。それを断る。
 * 返した待ちを答えに添えると、0.20 からは Even Terminal も待ちの番号（requestId）で確かめる
 */
async function currentPending(evenTerminal: EvenTerminalClient, id: string, kind: 'permission' | 'question', body: unknown): Promise<PendingAction | null> {
  const expected = (body as Record<string, unknown> | undefined)?.toolUseId;
  const { pending } = await evenTerminal.live(id);
  const current = pending?.kind === kind ? pending : null;
  if (typeof expected === 'string' && expected !== '' && current?.toolUseId !== expected) {
    throw new ApiError(409, kind === 'permission' ? '承認待ちが変わりました' : '質問が変わりました');
  }
  return current;
}

/** 送れる指示の長さ（音声で話す長さなら十分。間違って長い文を送らないように） */
export const PROMPT_MAX_CHARS = 2_000;

/**
 * 指示を送ってよいセッションかを確かめる。
 * Even Terminal は、知らないセッションでも会話の記録から開き直して指示を渡す。ターミナルのふつうの `claude` で
 * 開いているセッションだと、別のプロセスが同じ会話に書き込んで壊れるので、Even Terminal で動いているものだけにする
 */
async function promptTarget(evenTerminal: EvenTerminalClient, id: string): Promise<LiveState> {
  const live = await evenTerminal.live(id);
  if (!live.connected) throw new ApiError(502, 'Even Terminal につながりません');
  if (!live.managed) throw new ApiError(409, 'Even Terminal で動いているセッションにだけ送れます（even-terminal claude で開く）');
  return live;
}

function bodyField(body: unknown, name: string): string {
  const value = (body as Record<string, unknown> | undefined)?.[name];
  if (typeof value !== 'string') throw new ApiError(400, name);
  return value;
}

export function createRouter(services: ApiServices): Router {
  const { news, docs, github, sessions, evenTerminal, reopener, evenTerminalNotice } = services;
  return new Router()
    .get('/health', async () => ({ ok: true }))
    .get('/news/feeds', async () => news.list())
    .get('/news/feeds/:id', async ({ params }) => news.feed(params.id))
    .get('/news/article', async ({ query }) => news.article(query.get('url') ?? ''))
    .get('/docs/index', async () => docs.index())
    .get('/docs/page', async ({ query }) => docs.page(query.get('path')))
    .get('/github/repos', async ({ query }) => github.repos(query.get('kind') ?? 'mine'))
    .get('/github/tree', async ({ query }) => github.tree(query.get('repo'), query.get('path'), query.get('ref')))
    .get('/github/file', async ({ query }) => github.file(query.get('repo'), query.get('path'), query.get('ref')))
    .get('/github/branches', async ({ query }) => github.branches(query.get('repo')))
    .get('/github/pulls', async ({ query }) => github.pulls(query.get('repo')))
    .get('/github/pull', async ({ query }) => github.pull(query.get('repo'), query.get('number')))
    .get('/claude/sessions', async ({ query }) => {
      const offset = Math.max(0, Math.floor(Number(query.get('offset')) || 0));
      const { sessions: list, total } = await sessions.page(offset, SESSION_PAGE_SIZE);
      // 古い方のページは、Even Terminal に聞かない（承認待ちは新しいセッションにしかない）
      const lives = await Promise.all(
        list.map(async (session, index) => {
          if (offset > 0 || index >= LIVE_CHECK_COUNT) return null;
          return withTranscript(sessions, session.id, await evenTerminal.live(session.id), false);
        }),
      );
      const connected = lives.some((live) => live?.connected);
      // つながらない理由、またはつながっているときの知らせ（G2 の一覧の一番上に出す）
      const note = connected ? (evenTerminalNotice?.() ?? null) : offset === 0 ? evenTerminal.status().problem : null;
      return {
        evenTerminal: connected ? 'connected' : 'disconnected',
        ...(note ? { evenTerminalNote: note } : {}),
        offset,
        total,
        sessions: list.map((session, index) => ({ ...session, live: lives[index] satisfies LiveState | null })),
      };
    })
    .get('/claude/sessions/:id', async ({ params, query }) => {
      const entries = await sessions.entries(params.id);
      const after = Math.max(0, Math.min(entries.length, Number(query.get('after')) || 0));
      return {
        total: entries.length,
        start: after,
        entries: entries.slice(after),
        live: await withTranscript(sessions, params.id, await evenTerminal.live(params.id), true),
      };
    })
    .post('/claude/sessions/:id/permission', async ({ params, body }) => {
      const id = checkSessionId(params.id);
      const pending = await currentPending(evenTerminal, id, 'permission', body);
      return evenTerminal.respondPermission(id, bodyField(body, 'decision'), pending);
    })
    .post('/claude/sessions/:id/question', async ({ params, body }) => {
      const id = checkSessionId(params.id);
      const pending = await currentPending(evenTerminal, id, 'question', body);
      return evenTerminal.respondQuestion(id, bodyField(body, 'answer'), pending);
    })
    .post('/claude/sessions/:id/interrupt', async ({ params }) => evenTerminal.interrupt(checkSessionId(params.id)))
    .post('/claude/sessions/:id/prompt', async ({ params, body }) => {
      const id = checkSessionId(params.id);
      const text = bodyField(body, 'text').trim();
      if (!text) throw new ApiError(400, '指示が空です');
      if (text.length > PROMPT_MAX_CHARS) throw new ApiError(400, `指示が長すぎます（${PROMPT_MAX_CHARS} 字まで）`);
      const live = await promptTarget(evenTerminal, id);
      await evenTerminal.prompt(id, text);
      // 作業中・承認待ちなら、Even Terminal の順番待ちに入る
      return { ok: true as const, queued: live.state !== 'idle' };
    })
    .post('/claude/sessions/:id/reopen', async ({ params }) => {
      const id = checkSessionId(params.id);
      const live = await evenTerminal.live(id);
      if (!live.connected) throw new ApiError(502, 'Even Terminal につながりません');
      // もう Even Terminal で動いている（開き直した直後も含む）
      if (live.managed) return { ok: true as const, launched: false, reason: 'managed' as const };
      const cwd = await sessions.cwdOf(id);
      if (!cwd) throw new ApiError(409, '作業フォルダが分からない');
      const port = evenTerminal.endpointPort();
      return { ok: true as const, ...(await reopener.reopen({ sessionId: id, cwd, title: `${win32.basename(cwd)} (G2)`, port })) };
    });
}
