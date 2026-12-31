// 見本用の架空のアプリ「デモ予定帳」。会員登録とログインの画面だけがある。
//   会員登録: 申し込み → メールの確認コード → ホーム
//   ログイン: パスワード → SMS の確認コード → ホーム
//
// E2E の相手をするための最小の作りで、認証の手本ではない。データはメモリにだけ持つ。
// 省いたもの: コードの期限・入力の回数の制限・パスワードの規則・ログアウト・HTTPS など。

import { randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { Message } from './inbox.ts';

type Member = { email: string; phone: string; salt: Buffer; passwordHash: Buffer };
/** 確認コードを待っている人。kind で、会員登録の途中かログインの途中かを分ける */
type Pending = { kind: 'signup' | 'login'; code: string; member: Member };

export function createApp({ send }: { send: (message: Message) => Promise<void> }): Server {
  const members = new Map<string, Member>();
  const pendings = new Map<string, Pending>();
  const sessions = new Map<string, Member>();

  async function startPending(res: ServerResponse, kind: Pending['kind'], member: Member): Promise<void> {
    const code = String(randomInt(1_000_000)).padStart(6, '0');
    await send({
      channel: kind === 'signup' ? 'mail' : 'sms',
      to: kind === 'signup' ? member.email : member.phone,
      body: `デモ予定帳の確認コードは ${code} です。`,
    });
    const id = randomBytes(16).toString('hex');
    pendings.set(id, { kind, code, member });
    redirect(res, `/${kind}/code`, `pending=${id}`);
  }

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const cookies = readCookies(req);
    const route = `${req.method} ${url.pathname}`;

    switch (route) {
      case 'GET /':
        return page(res, 'デモ予定帳', '<p><a href="/signup">会員登録</a> <a href="/login">ログイン</a></p>');

      case 'GET /signup':
        return page(res, '会員登録', signupForm());

      case 'POST /signup': {
        const form = await readForm(req);
        const email = form.get('email') ?? '';
        const password = form.get('password') ?? '';
        const phone = form.get('phone') ?? '';
        if (!email || !password || !phone) return page(res, '会員登録', signupForm('すべて入力してください'), 400);
        if (members.has(email)) return page(res, '会員登録', signupForm('このメールアドレスでは登録できません'), 400);
        const salt = randomBytes(16);
        return startPending(res, 'signup', { email, phone, salt, passwordHash: scryptSync(password, salt, 32) });
      }

      case 'GET /login':
        return page(res, 'ログイン', loginForm());

      case 'POST /login': {
        const form = await readForm(req);
        const member = members.get(form.get('email') ?? '');
        const ok =
          member && timingSafeEqual(scryptSync(form.get('password') ?? '', member.salt, 32), member.passwordHash);
        if (!ok) return page(res, 'ログイン', loginForm('メールアドレスかパスワードが違います'), 401);
        return startPending(res, 'login', member);
      }

      case 'GET /signup/code':
      case 'GET /login/code':
        return page(res, '確認コードの入力', codeForm(url.pathname));

      case 'POST /signup/code':
      case 'POST /login/code': {
        const id = cookies.get('pending') ?? '';
        const pending = pendings.get(id);
        const code = (await readForm(req)).get('code');
        if (!pending || url.pathname !== `/${pending.kind}/code` || code !== pending.code) {
          return page(res, '確認コードの入力', codeForm(url.pathname, '確認コードが違います'), 401);
        }
        pendings.delete(id);
        if (pending.kind === 'signup') members.set(pending.member.email, pending.member);
        const session = randomBytes(16).toString('hex');
        sessions.set(session, pending.member);
        return redirect(res, pending.kind === 'signup' ? '/home?registered=1' : '/home', `session=${session}`);
      }

      case 'GET /home': {
        const member = sessions.get(cookies.get('session') ?? '');
        if (!member) return redirect(res, '/login');
        const registered = url.searchParams.has('registered') ? '<p role="status">会員登録が終わりました</p>' : '';
        return page(res, 'ホーム', `${registered}<p>${escapeHtml(member.email)} でログイン中</p>`);
      }

      default:
        return page(res, 'ページが見つかりません', '', 404);
    }
  }

  return createServer((req, res) => {
    handle(req, res).catch((error: unknown) => {
      console.error(error);
      if (!res.headersSent) page(res, 'エラーが起きました', '', 500);
    });
  });
}

const signupForm = (error?: string): string => `${alert(error)}
<form method="post" action="/signup">
  <label>メールアドレス <input type="email" name="email" required></label>
  <label>パスワード <input type="password" name="password" required></label>
  <label>携帯電話番号 <input type="tel" name="phone" required></label>
  <button>申し込む</button>
</form>`;

const loginForm = (error?: string): string => `${alert(error)}
<form method="post" action="/login">
  <label>メールアドレス <input type="email" name="email" required></label>
  <label>パスワード <input type="password" name="password" required></label>
  <button>ログイン</button>
</form>`;

const codeForm = (action: string, error?: string): string => `${alert(error)}
<p>届いた 6 桁の確認コードを入力してください。</p>
<form method="post" action="${action}">
  <label>確認コード <input name="code" inputmode="numeric" autocomplete="one-time-code" required></label>
  <button>確認する</button>
</form>`;

const alert = (error?: string): string => (error ? `<p role="alert">${escapeHtml(error)}</p>` : '');

function page(res: ServerResponse, title: string, body: string, status = 200): void {
  res.writeHead(status, { 'content-type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html>
<html lang="ja">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
  body { font-family: sans-serif; max-width: 24rem; margin: 3rem auto; padding: 0 1rem; line-height: 1.7; }
  label, input, button { display: block; width: 100%; box-sizing: border-box; font: inherit; }
  label { margin: 1rem 0; } input, button { padding: 0.5rem; } [role='alert'] { color: #b00020; }
</style>
<main><h1>${title}</h1>${body}</main>
</html>`);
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

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
