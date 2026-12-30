// BFF を呼ぶクライアント。型は BFF のルートの定義から来る（Hono RPC）。
// URL・引数・戻り値が BFF とずれると、ここを使う画面の型チェックで気づく。
import type { ApiType, AuthType } from '@taskboard/bff/api';
import { hc } from 'hono/client';

// クッキーは同じオリジンなので、ブラウザが自動で付ける。トークンは JavaScript から触れない。
// 固定のヘッダーは CSRF の対策。別のオリジンからは付けられない（付けるとプリフライトで止まる）
const headers = { 'X-Taskboard-Csrf': '1' };
export const api = hc<ApiType>('/api', { headers });
const auth = hc<AuthType>('/auth', { headers });

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: Record<string, string>;
  constructor(status: number, code: string, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

type ErrorBody = { error?: { code?: string; message?: string; fields?: Record<string, string> } };
type Ok<R> = R extends { ok: true; json(): Promise<infer T> } ? T : never;

/** 成功なら中身を返し、失敗なら ApiError を投げる */
export async function call<R extends { ok: boolean; status: number; json(): Promise<unknown> }>(
  request: Promise<R>,
): Promise<Ok<R>> {
  const res = await request;
  if (res.ok) {
    return (res.status === 204 ? undefined : await res.json()) as Ok<R>;
  }
  const body = (await res.json().catch(() => ({}))) as ErrorBody;
  throw new ApiError(
    res.status,
    body.error?.code ?? 'unknown',
    body.error?.message ?? `エラー（${res.status}）`,
    body.error?.fields,
  );
}

export function loginUrl(returnTo = window.location.pathname): string {
  return `/auth/login?returnTo=${encodeURIComponent(returnTo)}`;
}

export async function logout(): Promise<void> {
  const { logoutUrl } = await call(auth.logout.$post());
  // IdP のログアウトへ移る（IdP のログインも終わらせる）。終わるとトップに戻ってくる
  window.location.assign(logoutUrl);
}
