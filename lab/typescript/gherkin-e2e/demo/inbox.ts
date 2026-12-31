// メールと SMS の送信サービスの代わりに置く、手元だけの受信箱。
// アプリからは「送信の API」に見える。受け取ったものはメモリに貯めるだけで、どこにも送らない。
//   POST /messages                       アプリが送る
//   GET  /messages?channel=mail&to=...   テスト（と、手で触る人）が読む。古い順

import { createServer, type Server } from 'node:http';

export type Message = {
  channel: 'mail' | 'sms';
  to: string;
  body: string;
};

export function createInbox(): Server {
  const messages: Message[] = [];

  return createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname !== '/messages') {
      res.writeHead(404).end();
      return;
    }
    if (req.method === 'POST') {
      let body = '';
      for await (const chunk of req.setEncoding('utf8')) body += chunk;
      messages.push(JSON.parse(body) as Message);
      res.writeHead(202).end();
      return;
    }
    const channel = url.searchParams.get('channel');
    const to = url.searchParams.get('to');
    const found = messages.filter((m) => (!channel || m.channel === channel) && (!to || m.to === to));
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(found, null, 2));
  });
}
