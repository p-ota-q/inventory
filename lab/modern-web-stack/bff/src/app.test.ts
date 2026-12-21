import { describe, expect, it, vi } from 'vitest';
import { createApp } from './app.ts';
import type { OidcClient } from './auth/oidc.ts';
import { MemoryStore, SessionManager } from './auth/session.ts';
import type { Logger } from './context.ts';
import { safeReturnTo } from './routes/auth.ts';

const ORIGIN = 'http://app.test';
const PROJECT = '0193e5a0-0000-7000-8000-000000000001';
const ALICE = '0193e5a0-0000-7000-8000-0000000000a1';
const BOB = '0193e5a0-0000-7000-8000-0000000000b0';

const silent: Logger = { info: () => {}, error: () => {} };

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

/** バックエンド（Go）の代わり。届いたリクエストを記録して、決まった値を返す */
function fakeBackend() {
  const calls: Request[] = [];
  const fetch = vi.fn(async (req: Request) => {
    calls.push(req);
    const path = new URL(req.url).pathname;
    if (path === '/v1/me')
      return json({ id: ALICE, displayName: 'Alice', email: 'alice@example.com', roles: [] });
    if (path === `/v1/projects/${PROJECT}`) {
      return json({
        id: PROJECT,
        name: 'リリース準備',
        myRole: 'editor',
        createdAt: '2026-12-01T00:00:00Z',
        permissions: ['task:create', 'task:update', 'task:delete'],
      });
    }
    if (path === `/v1/projects/${PROJECT}/members`) {
      return json({
        items: [
          { userId: ALICE, displayName: 'Alice', role: 'owner' },
          { userId: BOB, displayName: 'Bob', role: 'editor' },
        ],
      });
    }
    if (path === `/v1/projects/${PROJECT}/tasks`) {
      const task = (id: string, status: string, assigneeId?: string) => ({
        id,
        projectId: PROJECT,
        title: id,
        description: '',
        status,
        assigneeId,
        version: 1,
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      });
      return json({ items: [task('a', 'todo', BOB), task('b', 'done')] });
    }
    return json(
      {
        type: 'about:blank',
        title: 'Not Found',
        status: 404,
        code: 'project_not_found',
        detail: 'ない',
      },
      404,
    );
  });
  return { fetch, calls };
}

function fakeOidc(): OidcClient & { refreshCount: () => number } {
  let refreshes = 0;
  return {
    authorizationUrl: ({ state }) => new URL(`http://idp.test/auth?state=${state}`),
    async exchangeCode(callbackUrl, checks) {
      if (callbackUrl.searchParams.get('state') !== checks.state) throw new Error('state mismatch');
      expect(callbackUrl.origin).toBe(ORIGIN);
      return {
        tokens: {
          accessToken: 'at-1',
          accessTokenExpiresAt: Date.now() + 300_000,
          refreshToken: 'rt-1',
          idToken: 'id-1',
        },
        claims: { sub: 'alice' },
      };
    },
    async refresh() {
      refreshes++;
      await new Promise((r) => setTimeout(r, 10));
      return {
        accessToken: `at-r${refreshes}`,
        accessTokenExpiresAt: Date.now() + 300_000,
        refreshToken: `rt-r${refreshes}`,
      };
    },
    async revoke() {},
    endSessionUrl: () => new URL('http://idp.test/logout'),
    refreshCount: () => refreshes,
  };
}

/** SPA が付ける、CSRF の対策の固定のヘッダー */
const CSRF = { 'x-taskboard-csrf': '1' };

function setup() {
  const sessions = new SessionManager(new MemoryStore(), 'test-secret-test-secret', 1800, 8 * 3600);
  const backend = fakeBackend();
  const oidc = fakeOidc();
  const app = createApp({
    config: { PUBLIC_ORIGIN: ORIGIN, BACKEND_URL: 'http://api.test', COOKIE_SECURE: true },
    sessions,
    oidc,
    log: silent,
    fetchBackend: backend.fetch,
  });
  return { app, sessions, backend, oidc };
}

/** Set-Cookie から「名前=値」だけを取り出す */
function cookieFrom(res: Response, name: string): string {
  const line = res.headers.getSetCookie().find((c) => c.startsWith(`${name}=`));
  if (!line) throw new Error(`${name} が無い`);
  return line.split(';')[0] as string;
}

async function login(app: ReturnType<typeof setup>['app']) {
  const start = await app.request('/auth/login?returnTo=/projects/x');
  expect(start.status).toBe(302);
  const state = new URL(start.headers.get('location') as string).searchParams.get('state');
  const loginCookie = cookieFrom(start, '__Host-Http-tb_login');
  const cb = await app.request(`/auth/callback?code=c&state=${state}`, {
    headers: { cookie: loginCookie },
  });
  expect(cb.status).toBe(302);
  expect(cb.headers.get('location')).toBe('/projects/x');
  const set = cb.headers.getSetCookie().join('\n');
  expect(set).toContain('HttpOnly');
  expect(set).toContain('SameSite=Strict');
  return cookieFrom(cb, '__Host-Http-tb_session');
}

describe('ログイン', () => {
  it('認可コードを受け取り、セッションのクッキーだけを渡す（トークンは渡さない）', async () => {
    const { app } = setup();
    const cookie = await login(app);
    const res = await app.request('/api/session', { headers: { cookie, ...CSRF } });
    const body = await res.json();
    expect(body).toEqual({
      authenticated: true,
      user: { displayName: 'Alice', email: 'alice@example.com', isAdmin: false },
    });
    expect(JSON.stringify(body)).not.toContain('at-1');
  });

  it('ログインの途中の情報は 1 回しか使えない', async () => {
    const { app } = setup();
    const start = await app.request('/auth/login');
    const state = new URL(start.headers.get('location') as string).searchParams.get('state');
    const headers = { cookie: cookieFrom(start, '__Host-Http-tb_login') };
    await app.request(`/auth/callback?code=c&state=${state}`, { headers });
    const again = await app.request(`/auth/callback?code=c&state=${state}`, { headers });
    expect(again.headers.get('location')).toBe('/?login_error=expired');
  });

  it('戻り先はアプリの中のパスだけ', () => {
    expect(safeReturnTo('/projects/1')).toBe('/projects/1');
    expect(safeReturnTo('https://evil.test')).toBe('/');
    expect(safeReturnTo('//evil.test')).toBe('/');
    expect(safeReturnTo('/\\evil.test')).toBe('/');
  });
});

describe('API の守り', () => {
  it('ログインしていなければ 401', async () => {
    const { app } = setup();
    expect((await app.request('/api/projects', { headers: CSRF })).status).toBe(401);
    const session = await app.request('/api/session', { headers: CSRF });
    expect(await session.json()).toEqual({ authenticated: false });
  });

  it('固定のヘッダーが無ければ、読むだけでも 403（CSRF）', async () => {
    const { app } = setup();
    const cookie = await login(app);
    const res = await app.request('/api/projects', { headers: { cookie } });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: { code: 'csrf_header_missing' } });
    const logout = await app.request('/auth/logout', {
      method: 'POST',
      headers: { cookie, origin: ORIGIN },
    });
    expect(logout.status).toBe(403);
  });

  it('ほかのサイトからの書き換えは 403（CSRF）', async () => {
    const { app } = setup();
    const cookie = await login(app);
    const res = await app.request('/api/projects', {
      method: 'POST',
      headers: { cookie, ...CSRF, origin: 'http://evil.test', 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'x' }),
    });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: { code: 'forbidden_origin' } });
  });

  it('入力の検証に失敗したら、項目ごとのメッセージを返す', async () => {
    const { app } = setup();
    const cookie = await login(app);
    const res = await app.request(`/api/projects/${PROJECT}/tasks`, {
      method: 'POST',
      headers: { cookie, ...CSRF, origin: ORIGIN, 'content-type': 'application/json' },
      body: JSON.stringify({ title: '   ' }),
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: { fields: Record<string, string> } };
    expect(body.error.fields.title).toBeDefined();
  });
});

describe('画面向けの形にまとめる', () => {
  it('3 つの API を並べて呼び、担当者の名前を引いて列に分ける', async () => {
    const { app, backend } = setup();
    const cookie = await login(app);
    const res = await app.request(`/api/projects/${PROJECT}`, {
      headers: { cookie, ...CSRF, 'x-request-id': 'req-1' },
    });
    expect(res.status).toBe(200);
    const page = (await res.json()) as {
      can: Record<string, boolean>;
      columns: Record<string, { id: string; assignee: { name: string } | null }[]>;
    };
    expect(page.can).toMatchObject({ createTask: true, manageMembers: false });
    expect(page.columns.todo?.[0]?.assignee?.name).toBe('Bob');
    expect(page.columns.done).toHaveLength(1);
    // バックエンドには、ユーザーのアクセストークンと追跡用の ID を付けて呼ぶ
    const last = backend.calls.at(-1) as Request;
    expect(last.headers.get('authorization')).toBe('Bearer at-1');
    expect(last.headers.get('x-request-id')).toBe('req-1');
  });

  it('バックエンドの 404 は、そのまま画面向けのエラーにする', async () => {
    const { app } = setup();
    const cookie = await login(app);
    const res = await app.request('/api/projects/0193e5a0-0000-7000-8000-00000000ffff', {
      headers: { cookie, ...CSRF },
    });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: { code: 'project_not_found', message: 'ない' } });
  });
});

describe('トークンの更新', () => {
  it('期限の近いトークンは、同時に何本来ても 1 回だけ更新する', async () => {
    const { app, sessions, oidc } = setup();
    const id = await sessions.create({
      sub: 'alice',
      displayName: 'Alice',
      roles: [],
      accessToken: 'old',
      accessTokenExpiresAt: Date.now() + 1000,
      refreshToken: 'rt-0',
      ...sessions.newSessionTimes(),
    });
    const cookie = `__Host-Http-tb_session=${id}`;
    const results = await Promise.all(
      [1, 2, 3].map(() => app.request('/api/projects', { headers: { cookie, ...CSRF } })),
    );
    expect(results.map((r) => r.status)).toEqual([404, 404, 404]); // 偽のバックエンドに一覧が無いだけ
    expect(oidc.refreshCount()).toBe(1);
    expect((await sessions.load(id))?.accessToken).toBe('at-r1');
  });
});
