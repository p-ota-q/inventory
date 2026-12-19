import { createServer, type IncomingMessage, type Server } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { openAsrTurn } from './asr.js';
import { findDevice } from './auth.js';
import { streamChat } from './chat.js';
import type { Config } from './config.js';
import { TurnLimiter } from './limits.js';
import { TalkSession } from './session.js';

/** 端末から 1 つのフレームで受ける大きさの上限（音は 0.1 秒で 3.2 KB ほど） */
const MAX_FRAME_BYTES = 64 * 1024;
/** 合言葉を送ってくるまでの待ち時間 */
const HELLO_TIMEOUT_MS = 10_000;
/** 生きているかの確認の間隔（モバイル回線の途中で切れた接続を片づける） */
const PING_INTERVAL_MS = 30_000;

export type Logger = (event: string, fields?: Record<string, unknown>) => void;

export const jsonLogger: Logger = (event, fields = {}) => {
  console.log(JSON.stringify({ time: new Date().toISOString(), event, ...fields }));
};

/**
 * 中継サーバー。
 *
 * - GET /healthz: 生きているか
 * - WebSocket /v1/talk: G2 のアプリがつなぐ口（protocol.ts）
 *
 * TLS（wss://）は前に置くリバースプロキシで終える。ここは平文で待つ。
 */
export function createRelayServer(config: Config, log: Logger = jsonLogger): Server {
  const limiter = new TurnLimiter(config.maxTurnsPerDay);
  const byDevice = new Map<string, TalkSession>();

  const http = createServer((request, response) => {
    if (request.method === 'GET' && request.url === '/healthz') {
      response.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok');
      return;
    }
    response.writeHead(404).end();
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_FRAME_BYTES });

  http.on('upgrade', (request: IncomingMessage, socket, head) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname;
    const origin = request.headers.origin;
    const originOk = config.allowedOrigins.length === 0 || (origin !== undefined && config.allowedOrigins.includes(origin));
    if (path !== '/v1/talk' || !originOk) {
      log('upgrade.rejected', { path, origin: origin ?? null });
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    // Even アプリの WebView が送る Origin を、実機で確かめて ALLOWED_ORIGINS に入れるため
    log('upgrade.ok', { origin: origin ?? null });
    wss.handleUpgrade(request, socket, head, (ws) => attach(ws));
  });

  function attach(ws: WebSocket): void {
    let alive = true;
    const session: TalkSession = new TalkSession(
      {
        findDevice: (token) => findDevice(config.devices, token),
        limiter,
        openAsr: (onPartial) =>
          openAsrTurn(
            {
              url: config.asrUrl,
              apiKey: config.apiKey,
              model: config.asrModel,
              languageBias: ['Japanese', 'English'],
              handshakeTimeoutMs: 10_000,
              finalTimeoutMs: 15_000,
            },
            onPartial,
          ),
        chat: (messages, signal) =>
          streamChat(
            {
              apiBase: config.apiBase,
              apiKey: config.apiKey,
              model: config.chatModel,
              reasoningEffort: config.reasoningEffort,
              maxOutputTokens: config.maxOutputTokens,
              timeoutMs: 60_000,
            },
            messages,
            signal,
          ),
        log,
        onAuthenticated: (device, current) => {
          // 同じ端末から新しくつないだら、古いほうを閉じる（同時に 1 本まで）
          const previous = byDevice.get(device);
          if (previous && previous !== current) previous.close(4000, 'replaced');
          byDevice.set(device, current);
        },
        systemPrompt: config.systemPrompt,
        maxTurnMs: config.maxTurnSeconds * 1000,
        maxHistory: config.maxHistory,
      },
      (message) => {
        if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(message));
      },
      (code, reason) => ws.close(code, reason),
    );

    const helloTimer = setTimeout(() => {
      if (!session.deviceLabel) session.close(1008, 'hello timeout');
    }, HELLO_TIMEOUT_MS);
    const ping = setInterval(() => {
      if (!alive) {
        ws.terminate();
        return;
      }
      alive = false;
      ws.ping();
    }, PING_INTERVAL_MS);

    ws.on('pong', () => {
      alive = true;
    });
    ws.on('message', (data, isBinary) => {
      const buffer = Array.isArray(data) ? Buffer.concat(data) : Buffer.from(data as ArrayBuffer);
      if (isBinary) session.handleBinary(buffer);
      else session.handleText(buffer.toString('utf8'));
    });
    ws.on('close', () => {
      clearTimeout(helloTimer);
      clearInterval(ping);
      session.dispose();
      const device = session.deviceLabel;
      if (device && byDevice.get(device) === session) byDevice.delete(device);
    });
    ws.on('error', (error) => log('socket.error', { reason: error.message }));
  }

  http.on('close', () => wss.close());
  return http;
}
