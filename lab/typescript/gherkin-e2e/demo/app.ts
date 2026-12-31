// 見本用の架空のアプリ「デモ予定帳」。
//   会員登録:           申し込み → メールの確認コード → ホーム
//   ログイン:           パスワード → SMS の確認コード → ホームか、開こうとした画面
//   パスワードの再設定: 申し込み → メールの確認コードと新しいパスワード → ログイン
//   予定:               一覧（種類で絞り込み）・追加・変更・削除。自分の予定だけを触れる
//
// E2E の相手をするための最小の作りで、認証の手本ではない。データはメモリにだけ持つ。
// 省いたもの: コードの期限・入力の回数の制限・パスワードの規則・HTTPS など。

import { randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { Message } from './inbox.ts';
import {
  codeForm,
  deleteForm,
  homePage,
  KINDS,
  layout,
  loginForm,
  resetForm,
  type Schedule,
  scheduleForm,
  scheduleList,
  signupForm,
  topPage,
} from './pages.ts';

type Member = {
  email: string;
  phone: string;
  password: { salt: Buffer; hash: Buffer };
  schedules: Map<string, Schedule>;
};
/** 確認コードを待っている人。kind で、どの流れの途中かを分ける */
type Pending = { kind: 'signup' | 'login' | 'reset'; code: string; member: Member; next: string };

const HOME = '/home';
const CODE_PAGE = '確認コードの入力';

export function createApp({ send }: { send: (message: Message) => Promise<void> }): Server {
  const members = new Map<string, Member>();
  const pendings = new Map<string, Pending>();
  const sessions = new Map<string, Member>();

  async function startPending(res: ServerResponse, kind: Pending['kind'], member: Member, next = HOME): Promise<void> {
    const code = String(randomInt(1_000_000)).padStart(6, '0');
    await send({
      channel: kind === 'login' ? 'sms' : 'mail',
      to: kind === 'login' ? member.phone : member.email,
      body: `デモ予定帳の確認コードは ${code} です。`,
    });
    const id = randomBytes(16).toString('hex');
    pendings.set(id, { kind, code, member, next });
    redirect(res, `/${kind}/code`, `pending=${id}`);
  }

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const cookies = readCookies(req);
    const sessionId = cookies.get('session') ?? '';
    const member = sessions.get(sessionId);

    if (url.pathname === '/schedules' || url.pathname.startsWith('/schedules/')) {
      if (!member) return redirect(res, `/login?next=${encodeURIComponent(url.pathname)}`);
      return handleSchedules(req, res, url, member);
    }

    switch (`${req.method} ${url.pathname}`) {
      case 'GET /':
        return page(res, 'デモ予定帳', topPage);

      case 'GET /signup':
        return page(res, '会員登録', signupForm());

      case 'POST /signup': {
        const form = await readForm(req);
        const email = form.get('email') ?? '';
        const password = form.get('password') ?? '';
        const phone = form.get('phone') ?? '';
        if (!email || !password || !phone) return page(res, '会員登録', signupForm('すべて入力してください'), 400);
        if (members.has(email)) return page(res, '会員登録', signupForm('このメールアドレスでは登録できません'), 400);
        return startPending(res, 'signup', { email, phone, password: hashPassword(password), schedules: new Map() });
      }

      case 'GET /login':
        return page(
          res,
          'ログイン',
          loginForm({ next: url.searchParams.get('next') ?? '', reset: url.searchParams.has('reset') }),
        );

      case 'POST /login': {
        const form = await readForm(req);
        const next = form.get('next') ?? '';
        const found = members.get(form.get('email') ?? '');
        if (!found || !matchesPassword(found, form.get('password') ?? '')) {
          return page(res, 'ログイン', loginForm({ next, error: 'メールアドレスかパスワードが違います' }), 401);
        }
        return startPending(res, 'login', found, safeNext(next));
      }

      case 'GET /reset':
        return page(res, 'パスワードの再設定', resetForm);

      case 'POST /reset': {
        const found = members.get((await readForm(req)).get('email') ?? '');
        // 会員かどうかが分からないよう、会員でなくても同じ画面に進む
        return found ? startPending(res, 'reset', found) : redirect(res, '/reset/code');
      }

      case 'GET /signup/code':
      case 'GET /login/code':
      case 'GET /reset/code':
        return page(res, CODE_PAGE, codeForm(url.pathname));

      case 'POST /signup/code':
      case 'POST /login/code':
      case 'POST /reset/code': {
        const id = cookies.get('pending') ?? '';
        const pending = pendings.get(id);
        const form = await readForm(req);
        if (!pending || url.pathname !== `/${pending.kind}/code` || form.get('code') !== pending.code) {
          return page(res, CODE_PAGE, codeForm(url.pathname, '確認コードが違います'), 401);
        }
        if (pending.kind === 'reset') {
          const password = form.get('password') ?? '';
          if (!password) return page(res, CODE_PAGE, codeForm(url.pathname, 'すべて入力してください'), 400);
          pendings.delete(id);
          pending.member.password = hashPassword(password);
          // 前のパスワードでログインしていた所は、すべてログアウトさせる
          for (const [key, owner] of sessions) if (owner === pending.member) sessions.delete(key);
          return redirect(res, '/login?reset=1');
        }
        pendings.delete(id);
        if (pending.kind === 'signup') members.set(pending.member.email, pending.member);
        const session = randomBytes(16).toString('hex');
        sessions.set(session, pending.member);
        return redirect(res, pending.kind === 'signup' ? `${HOME}?registered=1` : pending.next, `session=${session}`);
      }

      case 'GET /home':
        if (!member) return redirect(res, '/login');
        return page(res, 'ホーム', homePage(member.email, url.searchParams.has('registered')));

      case 'POST /logout':
        sessions.delete(sessionId);
        return redirect(res, '/');

      default:
        return notFound(res);
    }
  }

  return createServer((req, res) => {
    handle(req, res).catch((error: unknown) => {
      console.error(error);
      if (!res.headersSent) page(res, 'エラーが起きました', '', 500);
    });
  });
}

/** 予定の画面。member の予定だけを探すので、ほかの会員の予定は「見つからない」になる */
async function handleSchedules(req: IncomingMessage, res: ServerResponse, url: URL, member: Member): Promise<void> {
  const [, , id, action] = url.pathname.split('/');
  const route = `${req.method} ${id ? (id === 'new' ? 'new' : ':id') : ''}${action ? `/${action}` : ''}`;
  const current = member.schedules.get(id ?? '');

  if (route === 'GET ') {
    const kind = url.searchParams.get('kind');
    const found = [...member.schedules.values()].filter((s) => !kind || s.kind === kind);
    return page(res, '予定の一覧', scheduleList(found, MESSAGES.get(url.searchParams.get('done') ?? '')));
  }
  if (route === 'GET new') return page(res, '予定の追加', scheduleForm('/schedules/new'));
  if (route === 'POST new') {
    const next = readSchedule(randomBytes(8).toString('hex'), await readForm(req));
    const error = validate(next);
    if (error) return page(res, '予定の追加', scheduleForm('/schedules/new', next, error), 400);
    member.schedules.set(next.id, next);
    return redirect(res, `/schedules?done=added&id=${next.id}`);
  }
  if (!current) return notFound(res);
  const self = `/schedules/${current.id}`;
  if (route === 'GET :id') return page(res, '予定の変更', scheduleForm(self, current) + deleteForm(current.id));
  if (route === 'POST :id') {
    const next = readSchedule(current.id, await readForm(req));
    const error = validate(next);
    if (error) return page(res, '予定の変更', scheduleForm(self, next, error) + deleteForm(current.id), 400);
    member.schedules.set(next.id, next);
    return redirect(res, '/schedules?done=changed');
  }
  if (route === 'POST :id/delete') {
    member.schedules.delete(current.id);
    return redirect(res, '/schedules?done=deleted');
  }
  return notFound(res);
}

const MESSAGES = new Map([
  ['added', '予定を追加しました'],
  ['changed', '予定を変更しました'],
  ['deleted', '予定を削除しました'],
]);

function readSchedule(id: string, form: URLSearchParams): Schedule {
  const text = (key: string): string => form.get(key) ?? '';
  return { id, title: text('title'), date: text('date'), start: text('start'), end: text('end'), kind: text('kind') };
}

function validate(s: Schedule): string | undefined {
  if (!s.title || !s.date || !s.start || !s.end || !(KINDS as readonly string[]).includes(s.kind)) {
    return 'すべて入力してください';
  }
  // 時刻は 09:05 のように桁がそろっているので、文字のまま比べられる
  if (s.end <= s.start) return '終了は開始より後にしてください';
  return undefined;
}

/** ログインのあとに進む先。外のサイトへ飛ばされないよう、予定の画面だけを通す */
function safeNext(next: string): string {
  return /^\/schedules(\/[0-9a-z]+)?$/.test(next) ? next : HOME;
}

function hashPassword(password: string): Member['password'] {
  const salt = randomBytes(16);
  return { salt, hash: scryptSync(password, salt, 32) };
}

function matchesPassword({ password: { salt, hash } }: Member, password: string): boolean {
  return timingSafeEqual(scryptSync(password, salt, 32), hash);
}

function page(res: ServerResponse, title: string, body: string, status = 200): void {
  res.writeHead(status, { 'content-type': 'text/html; charset=utf-8' });
  res.end(layout(title, body));
}

function notFound(res: ServerResponse): void {
  page(res, 'ページが見つかりません', '', 404);
}

function redirect(res: ServerResponse, location: string, cookie?: string): void {
  if (cookie) res.setHeader('set-cookie', `${cookie}; Path=/; HttpOnly; SameSite=Lax`);
  res.writeHead(303, { location }).end();
}

function readCookies(req: IncomingMessage): Map<string, string> {
  const pairs = (req.headers.cookie ?? '').split('; ').map((pair) => pair.split('=', 2) as [string, string]);
  return new Map(pairs);
}

async function readForm(req: IncomingMessage): Promise<URLSearchParams> {
  let body = '';
  for await (const chunk of req.setEncoding('utf8')) body += chunk;
  return new URLSearchParams(body);
}
