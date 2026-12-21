// バックエンド（Go）を呼ぶクライアント。型は contracts/openapi.yaml から作った schema.gen.ts。
// リクエストごとに、ユーザーのアクセストークンと、追跡用の ID を付ける。
import createClient from 'openapi-fetch';
import type { components, paths } from './schema.gen.ts';

export type Problem = components['schemas']['Problem'];
export type BackendTask = components['schemas']['Task'];
export type BackendMember = components['schemas']['Member'];
export type BackendProject = components['schemas']['Project'];
export type Permission = components['schemas']['Permission'];

export type FetchLike = (input: Request) => Promise<Response>;

export function createBackend(
  baseUrl: string,
  accessToken: string,
  requestId: string,
  fetchImpl?: FetchLike,
) {
  return createClient<paths>({
    baseUrl,
    headers: { authorization: `Bearer ${accessToken}`, 'x-request-id': requestId },
    ...(fetchImpl ? { fetch: fetchImpl } : {}),
  });
}

export type Backend = ReturnType<typeof createBackend>;

/** バックエンドがエラーを返したとき。BFF の onError が、画面向けのエラーに変える */
export class BackendError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** openapi-fetch の結果から、成功なら中身を、失敗なら BackendError を投げる */
export async function unwrap<T>(
  call: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  const { data, error, response } = await call;
  if (response.ok) return data as T;
  const p = (error ?? {}) as Partial<Problem>;
  throw new BackendError(
    response.status,
    p.code ?? 'backend_error',
    p.detail ?? p.title ?? 'error',
  );
}
