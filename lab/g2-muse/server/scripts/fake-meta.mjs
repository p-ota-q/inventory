// Meta Model API の代わり（キーなしで、G2 → 中継サーバー → 答え、の流れを確かめるため）。
// 資料にある形で返す: 文字起こしは受け付け → 途中経過 → final、答えは Chat Completions の SSE。
//
//   node scripts/fake-meta.mjs 9100
//   META_API_BASE=http://127.0.0.1:9100/v1 npm run dev
import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';

const port = Number(process.argv[2] ?? 9100);

const server = createServer((request, response) => {
  if (request.method !== 'POST' || request.url !== '/v1/chat/completions') {
    response.writeHead(404).end();
    return;
  }
  let body = '';
  request.on('data', (chunk) => (body += chunk));
  request.on('end', async () => {
    const { messages = [] } = JSON.parse(body || '{}');
    const question = messages.at(-1)?.content ?? '';
    console.log(`[fake-meta] chat: ${messages.length} messages`);
    response.writeHead(200, { 'Content-Type': 'text/event-stream' });
    const answer = `（にせの Muse）「${question}」への答えです。本物の Muse Spark につなぐと、ここに答えが出ます。`;
    for (const content of answer.match(/.{1,8}/gsu) ?? []) {
      response.write(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`);
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
    response.end('data: [DONE]\n\n');
  });
});

const asr = new WebSocketServer({ server, path: '/v1/asr/realtime' });
asr.on('connection', (socket) => {
  let accepted = false;
  let bytes = 0;
  socket.on('message', (data, isBinary) => {
    if (isBinary) {
      const before = bytes;
      bytes += data.length;
      // 1 秒分（32,000 バイト）届くごとに、途中経過を返す
      if (Math.floor(before / 32_000) !== Math.floor(bytes / 32_000)) {
        socket.send(JSON.stringify({ type: 'transcript', transcript: `今日の東京の天気`.slice(0, 2 + Math.floor(bytes / 32_000) * 2), final: false, audioProcessedMs: bytes / 32 }));
      }
      return;
    }
    const message = JSON.parse(data.toString());
    if (!accepted) {
      accepted = true;
      console.log(`[fake-meta] asr handshake: ${message.audioEncoding} ${message.mode} ${message.model}`);
      socket.send(JSON.stringify({ sessionId: 'fake' }));
      return;
    }
    if (message.type === 'endStream') {
      console.log(`[fake-meta] asr: ${bytes} bytes (${(bytes / 32_000).toFixed(1)} s)`);
      socket.send(JSON.stringify({ type: 'transcript', transcript: '今日の東京の天気は？', final: true, audioProcessedMs: bytes / 32 }));
      socket.close(1000);
    }
  });
});

server.listen(port, '127.0.0.1', () => console.log(`[fake-meta] http://127.0.0.1:${port}/v1`));
