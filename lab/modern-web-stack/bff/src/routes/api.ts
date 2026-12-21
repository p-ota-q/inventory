// 画面（SPA）向けの API。ここの型（ApiType）を、フロントが Hono RPC でそのまま使う。
// コード生成は要らない。BFF のルートを変えると、フロントの型チェックがすぐに気づく。
import {
  addMemberSchema,
  createProjectSchema,
  createTaskSchema,
  updateTaskSchema,
} from '@taskboard/shared';
import { Hono } from 'hono';
import { z } from 'zod';
import { sessionMiddleware } from '../auth/middleware.ts';
import { unwrap } from '../backend/client.ts';
import type { Deps, Env } from '../context.ts';
import { validate } from '../validate.ts';
import type { authRoutes } from './auth.ts';
import { toProjectPage } from './views.ts';

const projectParam = z.object({ projectId: z.uuid() });
const taskParam = projectParam.extend({ taskId: z.uuid() });
const memberParam = projectParam.extend({ userId: z.uuid() });

/** null は「送らない」にする（契約では、無い項目は空の意味） */
const orUndefined = <T>(v: T | null | undefined): T | undefined => v ?? undefined;

export function apiRoutes(deps: Deps) {
  const auth = sessionMiddleware(deps);
  const adminRole = deps.config.ADMIN_ROLE ?? 'taskboard-admin';

  return (
    new Hono<Env>()
      // ログインしているかどうか。していなくても 401 にはしない（画面がログインのボタンを出すため）
      .get('/session', async (c) => {
        const s = await auth.current(c);
        if (!s) return c.json({ authenticated: false as const }, 200);
        return c.json(
          {
            authenticated: true as const,
            user: {
              displayName: s.data.displayName,
              email: s.data.email ?? null,
              isAdmin: s.data.roles.includes(adminRole),
            },
          },
          200,
        );
      })

      // ここから下は、ログインが要る
      .use('*', auth.require)

      .get('/projects', async (c) => {
        const r = await unwrap(c.var.backend.GET('/v1/projects'));
        const projects = r.items.map((p) => ({
          id: p.id,
          name: p.name,
          myRole: p.myRole ?? null,
          createdAt: p.createdAt,
        }));
        return c.json({ projects }, 200);
      })

      .post('/projects', validate('json', createProjectSchema), async (c) => {
        const p = await unwrap(c.var.backend.POST('/v1/projects', { body: c.req.valid('json') }));
        return c.json({ id: p.id }, 201);
      })

      // 1 画面に要るもの（プロジェクト・メンバー・タスク）を、並べて取ってまとめる
      .get('/projects/:projectId', validate('param', projectParam), async (c) => {
        const path = { params: { path: c.req.valid('param') } };
        const [project, members, tasks] = await Promise.all([
          unwrap(c.var.backend.GET('/v1/projects/{projectId}', path)),
          unwrap(c.var.backend.GET('/v1/projects/{projectId}/members', path)),
          unwrap(c.var.backend.GET('/v1/projects/{projectId}/tasks', path)),
        ]);
        return c.json(toProjectPage(project, members.items, tasks.items), 200);
      })

      .delete('/projects/:projectId', validate('param', projectParam), async (c) => {
        await unwrap(
          c.var.backend.DELETE('/v1/projects/{projectId}', {
            params: { path: c.req.valid('param') },
          }),
        );
        return c.body(null, 204);
      })

      .post(
        '/projects/:projectId/tasks',
        validate('param', projectParam),
        validate('json', createTaskSchema),
        async (c) => {
          const b = c.req.valid('json');
          const t = await unwrap(
            c.var.backend.POST('/v1/projects/{projectId}/tasks', {
              params: { path: c.req.valid('param') },
              body: {
                title: b.title,
                description: b.description,
                assigneeId: orUndefined(b.assigneeId),
                dueDate: orUndefined(b.dueDate),
              },
            }),
          );
          return c.json({ id: t.id }, 201);
        },
      )

      .put(
        '/projects/:projectId/tasks/:taskId',
        validate('param', taskParam),
        validate('json', updateTaskSchema),
        async (c) => {
          const b = c.req.valid('json');
          const t = await unwrap(
            c.var.backend.PUT('/v1/projects/{projectId}/tasks/{taskId}', {
              params: { path: c.req.valid('param') },
              body: {
                title: b.title,
                description: b.description,
                status: b.status,
                version: b.version,
                assigneeId: orUndefined(b.assigneeId),
                dueDate: orUndefined(b.dueDate),
              },
            }),
          );
          return c.json({ id: t.id, version: t.version }, 200);
        },
      )

      .delete('/projects/:projectId/tasks/:taskId', validate('param', taskParam), async (c) => {
        await unwrap(
          c.var.backend.DELETE('/v1/projects/{projectId}/tasks/{taskId}', {
            params: { path: c.req.valid('param') },
          }),
        );
        return c.body(null, 204);
      })

      .post(
        '/projects/:projectId/members',
        validate('param', projectParam),
        validate('json', addMemberSchema),
        async (c) => {
          const m = await unwrap(
            c.var.backend.POST('/v1/projects/{projectId}/members', {
              params: { path: c.req.valid('param') },
              body: c.req.valid('json'),
            }),
          );
          return c.json({ userId: m.userId }, 201);
        },
      )

      .delete('/projects/:projectId/members/:userId', validate('param', memberParam), async (c) => {
        await unwrap(
          c.var.backend.DELETE('/v1/projects/{projectId}/members/{userId}', {
            params: { path: c.req.valid('param') },
          }),
        );
        return c.body(null, 204);
      })
  );
}

/** フロントが hc<ApiType>() で使う型 */
export type ApiType = ReturnType<typeof apiRoutes>;
export type AuthType = ReturnType<typeof authRoutes>;
export type { MemberView, ProjectPage, TaskView } from './views.ts';
