import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket, { WebSocketServer } from 'ws';
import { hashToken } from './auth.js';
import { loadConfig } from './config.js';
import type { ServerMessage } from './protocol.js';
import { createRelayServer } from './server.js';

const API_KEY = 'LLM_123_test-key';

/** Meta Model API の代わり。資料にある形（受け付け → transcript → final）で返す */
interface FakeMeta {
  server: Server;
  base: string;
  asrHandshakes: Record<string, unknown>[];
  asrAudioBytes: number;
  chatRequests: { authorization?: string; body: Record<string, unknown> }[];
}

async function startFakeMeta(): Promise<FakeMeta> {
  const fake: FakeMeta = {
    server: undefined as unknown as Server,
    base: '',
    asrHandshakes: [],
    asrAudioBytes: 0,
    chatRequests: [],
  };
  fake.server = createServer((request, response) => {
    let body = '';
    request.on('data', (chunk: Buffer) => (body += chunk.toString()));
    request.on('end', () => {
      fake.chatRequests.push({ authorization: request.headers.authorization, body: JSON.parse(body) });
      response.writeHead(200, { 'Content-Type': 'text/event-stream' });
      for (const content of ['東京は', '晴れです。']) {
        response.write(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`);
      }
      response.end('data: [DONE]\n\n');
    });
  });
  const asr = new WebSocketServer({ server: fake.server, path: '/v1/asr/realtime' });
  asr.on('connection', (socket) => {
    let accepted = false;
    socket.on('message', (data, isBinary) => {
      if (isBinary) {
        const before = fake.asrAudioBytes;
        fake.asrAudioBytes += (data as Buffer).length;
        // 途中経過は 1 回だけ返す
        if (before === 0) socket.send(JSON.stringify({ type: 'transcript', transcript: '天気', final: false }));
        return;
      }
      const message = JSON.parse(data.toString());
      if (!accepted) {
        accepted = true;
        fake.asrHandshakes.push(message);
        socket.send(JSON.stringify({ sessionId: 'fake-session' }));
        return;
      }
      if (message.type === 'endStream') {
        socket.send(JSON.stringify({ type: 'transcript', transcript: '東京の天気は？', final: true }));
        socket.close(1000);
      }
    });
  });
  await new Promise<void>((resolve) => fake.server.listen(0, '127.0.0.1', resolve));
  fake.base = `http://127.0.0.1:${(fake.server.address() as AddressInfo).port}/v1`;
  return fake;
}

async function startRelay(metaBase: string): Promise<{ server: Server; url: string }> {
  const config = loadConfig({
    MODEL_API_KEY: API_KEY,
    DEVICE_TOKENS: `phone:${hashToken('device-secret')}`,
    META_API_BASE: metaBase,
  });
  const server = createRelayServer(config, () => undefined);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  // 試験は手元だけなので平文。本番の端末は wss:// にしかつながない（hub/scripts/check-app-json.mjs）
  const http = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/talk`;
  return { server, url: http.replace(/^http/, 'ws') };
}

/** 端末の代わり。届いた文をためる */
async function connect(url: string) {
  const ws = new WebSocket(url);
  clients.push(ws);
  const received: ServerMessage[] = [];
  const raw: string[] = [];
  const waiters: { type: string; resolve: () => void }[] = [];
  ws.on('message', (data) => {
    raw.push(data.toString());
    const message = JSON.parse(data.toString()) as ServerMessage;
    received.push(message);
    for (const waiter of waiters.filter((w) => w.type === message.type)) waiter.resolve();
  });
  await new Promise((resolve, reject) => {
    ws.once('open', resolve);
    ws.once('error', reject);
  });
  const waitFor = (type: string) =>
    received.some((message) => message.type === type)
      ? Promise.resolve()
      : new Promise<void>((resolve) => waiters.push({ type, resolve }));
  const closed = new Promise<number>((resolve) => ws.once('close', (code) => resolve(code)));
  return { ws, received, raw, waitFor, closed };
}

const servers: Server[] = [];
const clients: WebSocket[] = [];
afterEach(async () => {
  // つながったままだと server.close() が終わらないので、先に切る
  for (const client of clients.splice(0)) client.terminate();
  await Promise.all(servers.splice(0).map((server) => new Promise((resolve) => server.close(resolve))));
});

describe('中継サーバー（Meta の代わりを立てて）', () => {
  it('G2 の音を文字にし、Muse Spark の答えを返す。キーは端末に出ない', async () => {
    const meta = await startFakeMeta();
    const relay = await startRelay(meta.base);
    servers.push(meta.server, relay.server);

    const device = await connect(relay.url);
    device.ws.send(JSON.stringify({ type: 'hello', token: 'device-secret', version: 1 }));
    await device.waitFor('ready');
    device.ws.send(JSON.stringify({ type: 'start' }));
    // 受け付けの前に届いた音も、ためて送られる
    device.ws.send(Buffer.alloc(3200));
    await device.waitFor('listening');
    device.ws.send(Buffer.alloc(3200));
    await device.waitFor('partial');
    device.ws.send(JSON.stringify({ type: 'stop' }));
    await device.waitFor('answer.done');

    expect(device.received.map((message) => message.type)).toEqual([
      'ready',
      'listening',
      'partial',
      'heard',
      'answer.delta',
      'answer.delta',
      'answer.done',
    ]);
    expect(device.received.find((message) => message.type === 'heard')).toEqual({ type: 'heard', text: '東京の天気は？' });

    // Meta 側には、資料どおりの形でキーが届く
    expect(meta.asrHandshakes[0]).toMatchObject({
      authorization: { accessToken: `Bearer ${API_KEY}` },
      audioEncoding: 'PCM_16KHZ',
      model: 'muse-voice-transcribe-1.0',
      mode: 'PUSH_TO_TALK',
    });
    expect(meta.asrAudioBytes).toBe(6400);
    expect(meta.chatRequests[0].authorization).toBe(`Bearer ${API_KEY}`);
    expect(meta.chatRequests[0].body).toMatchObject({ model: 'muse-spark-1.3', stream: true, reasoning_effort: 'low' });

    // 端末に届いた文のどこにも、キーは入らない
    expect(device.raw.join('\n')).not.toContain('LLM_');
    device.ws.close();
  });

  it('合言葉が違えば、Meta につながずに閉じる', async () => {
    const meta = await startFakeMeta();
    const relay = await startRelay(meta.base);
    servers.push(meta.server, relay.server);

    const device = await connect(relay.url);
    device.ws.send(JSON.stringify({ type: 'hello', token: 'wrong', version: 1 }));
    expect(await device.closed).toBe(1008);
    expect(device.received).toEqual([{ type: 'error', code: 'auth', message: '合言葉が違います' }]);
    expect(meta.asrHandshakes).toHaveLength(0);
  });

  it('同じ端末で新しくつなぐと、古い接続を閉じる', async () => {
    const meta = await startFakeMeta();
    const relay = await startRelay(meta.base);
    servers.push(meta.server, relay.server);

    const first = await connect(relay.url);
    first.ws.send(JSON.stringify({ type: 'hello', token: 'device-secret', version: 1 }));
    await first.waitFor('ready');
    const second = await connect(relay.url);
    second.ws.send(JSON.stringify({ type: 'hello', token: 'device-secret', version: 1 }));
    await second.waitFor('ready');
    expect(await first.closed).toBe(4000);
    second.ws.close();
  });

  it('決まった口のほかは受けない', async () => {
    const meta = await startFakeMeta();
    const relay = await startRelay(meta.base);
    servers.push(meta.server, relay.server);
    await expect(connect(relay.url.replace('/v1/talk', '/v1/voice/realtime'))).rejects.toThrow(/403/);
  });
});
