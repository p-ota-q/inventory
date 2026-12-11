import { EvenTerminalClient, type LiveState } from './claude/even-terminal.ts';
import { checkSessionId, ClaudeSessions } from './claude/sessions.ts';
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
 * | GET /github/repos?kind=mine\|starred | リポジトリの一覧 |
 * | GET /github/tree?repo=&path= | フォルダの中身 |
 * | GET /github/file?repo=&path= | ファイルの中身 |
 * | GET /claude/sessions | Claude Code のセッションの一覧（Even Terminal の状態つき） |
 * | GET /claude/sessions/:id?after= | 会話の中身（after 番目から後ろ）といまの状態 |
 * | POST /claude/sessions/:id/permission | 承認する・しない（`{"decision":"allow"\|"allowAlways"\|"deny"}`） |
 * | POST /claude/sessions/:id/question | 質問に答える（`{"answer":"..."}`） |
 * | POST /claude/sessions/:id/interrupt | 中断する |
 */

export interface ApiServices {
  news: NewsService;
  github: GitHubService;
  sessions: ClaudeSessions;
  evenTerminal: EvenTerminalClient;
}

export function createServices(options: { fetchFn?: FetchFn; githubToken?: TokenProvider; projectsDir?: string } = {}): ApiServices {
  return {
    news: new NewsService(options.fetchFn),
    github: new GitHubService(options.githubToken, options.fetchFn),
    sessions: new ClaudeSessions(options.projectsDir),
    evenTerminal: new EvenTerminalClient(undefined, options.fetchFn),
  };
}

/** 一覧で Even Terminal の状態を確かめるのは、新しい方からこの数まで */
const LIVE_CHECK_COUNT = 10;

function bodyField(body: unknown, name: string): string {
  const value = (body as Record<string, unknown> | undefined)?.[name];
  if (typeof value !== 'string') throw new ApiError(400, name);
  return value;
}

export function createRouter(services: ApiServices): Router {
  const { news, github, sessions, evenTerminal } = services;
  return new Router()
    .get('/health', async () => ({ ok: true }))
    .get('/news/feeds', async () => news.list())
    .get('/news/feeds/:id', async ({ params }) => news.feed(params.id))
    .get('/news/article', async ({ query }) => news.article(query.get('url') ?? ''))
    .get('/github/repos', async ({ query }) => github.repos(query.get('kind') ?? 'mine'))
    .get('/github/tree', async ({ query }) => github.tree(query.get('repo'), query.get('path')))
    .get('/github/file', async ({ query }) => github.file(query.get('repo'), query.get('path')))
    .get('/claude/sessions', async () => {
      const list = await sessions.list();
      const lives = await Promise.all(
        list.map((session, index) => (index < LIVE_CHECK_COUNT ? evenTerminal.live(session.id) : null)),
      );
      return {
        evenTerminal: lives.some((live) => live?.connected) ? 'connected' : 'disconnected',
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
        live: await evenTerminal.live(params.id),
      };
    })
    .post('/claude/sessions/:id/permission', async ({ params, body }) =>
      evenTerminal.respondPermission(checkSessionId(params.id), bodyField(body, 'decision')),
    )
    .post('/claude/sessions/:id/question', async ({ params, body }) =>
      evenTerminal.respondQuestion(checkSessionId(params.id), bodyField(body, 'answer')),
    )
    .post('/claude/sessions/:id/interrupt', async ({ params }) => evenTerminal.interrupt(checkSessionId(params.id)));
}
