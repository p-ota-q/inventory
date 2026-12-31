// デモの画面と受信箱を、手元（127.0.0.1）だけに開いて起動する。
//   npm run demo

import { once } from 'node:events';
import { createApp } from './app.ts';
import { createInbox, type Message } from './inbox.ts';

const host = '127.0.0.1';
const appPort = Number(process.env.DEMO_APP_PORT ?? '4400');
const inboxPort = Number(process.env.DEMO_INBOX_PORT ?? '4401');
const inboxUrl = `http://${host}:${inboxPort}/messages`;

// 本物のアプリなら、ここが送信サービスの API の呼び出しになる。替えるのは送り先だけで、
// アプリの側に「テストのときはコードを返す」のような裏口は作らない。
async function send(message: Message): Promise<void> {
  const res = await fetch(inboxUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(message),
  });
  if (!res.ok) throw new Error(`送信に失敗した: ${res.status}`);
}

// アプリより先に受信箱を開く（Playwright はアプリの URL が答えるのを待つ）
await once(createInbox().listen(inboxPort, host), 'listening');
await once(createApp({ send }).listen(appPort, host), 'listening');

console.log(`デモの画面: http://${host}:${appPort}/`);
console.log(`受信箱:     ${inboxUrl}`);
