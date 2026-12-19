import { randomUUID } from 'node:crypto';
import WebSocket from 'ws';

export interface AsrOptions {
  /** 例: wss://api.meta.ai/v1/asr/realtime */
  url: string;
  apiKey: string;
  model: string;
  /** 例: ['Japanese', 'English'] */
  languageBias: string[];
  /** 接続から、受け付けの返事（sessionId）までの待ち時間 */
  handshakeTimeoutMs: number;
  /** endStream を送ってから、最後の文字が届くまでの待ち時間 */
  finalTimeoutMs: number;
}

export interface AsrTurn {
  /** 16 kHz・16 bit・モノラルの PCM を送る（受け付けの前に届いた分はためておく） */
  send(pcm: Buffer): void;
  /** 話し終わり。最後の文字を返す */
  finish(): Promise<string>;
  /** 取りやめ（結果は捨てる） */
  abort(): void;
}

export class AsrError extends Error {}

/** 受け付けの前にためておく音の上限（16 kHz・16 bit で 10 秒分） */
const MAX_PENDING_BYTES = 16_000 * 2 * 10;

/**
 * Muse Voice Transcribe の realtime（WebSocket）で、1 回の問いかけを文字にする。
 *
 * - PUSH_TO_TALK: 区切りは G2 の操作で決める（タップで話し始め、もう一度で終わり）
 * - PCM_16KHZ: G2 のマイクの音をそのまま送る（サーバー側で 24 kHz にそろえてくれる）
 * - 問いかけごとにつなぎ、終わったら閉じる。待っている間は Meta とつながず、料金もかからない
 */
export function openAsrTurn(options: AsrOptions, onPartial: (text: string) => void): AsrTurn {
  const ws = new WebSocket(`${options.url}?sessionId=g2muse-${randomUUID()}`);
  let accepted = false;
  let ending = false;
  let settled = false;
  let pending: Buffer[] = [];
  let pendingBytes = 0;
  let lastPartial = '';

  let resolveFinal!: (text: string) => void;
  let rejectFinal!: (error: Error) => void;
  const final = new Promise<string>((resolve, reject) => {
    resolveFinal = resolve;
    rejectFinal = reject;
  });
  // finish() を呼ぶ前に失敗しても、未処理の拒否にしない
  final.catch(() => undefined);

  const settle = (result: { text: string } | { error: Error }): void => {
    if (settled) return;
    settled = true;
    clearTimeout(handshakeTimer);
    clearTimeout(finalTimer);
    if ('text' in result) resolveFinal(result.text);
    else rejectFinal(result.error);
    if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) ws.close();
  };

  const handshakeTimer = setTimeout(() => settle({ error: new AsrError('handshake timeout') }), options.handshakeTimeoutMs);
  let finalTimer: NodeJS.Timeout | undefined;

  const sendEnd = (): void => {
    ws.send(JSON.stringify({ type: 'endStream' }));
    finalTimer = setTimeout(() => settle({ error: new AsrError('final transcript timeout') }), options.finalTimeoutMs);
  };

  ws.on('open', () => {
    ws.send(
      JSON.stringify({
        authorization: { accessToken: `Bearer ${options.apiKey}` },
        audioEncoding: 'PCM_16KHZ',
        model: options.model,
        mode: 'PUSH_TO_TALK',
        partialMode: 'CUMULATIVE',
        emitAudioProgress: false,
        languageBias: options.languageBias,
      }),
    );
  });

  ws.on('message', (data, isBinary) => {
    if (isBinary) return;
    let event: Record<string, unknown>;
    try {
      event = JSON.parse(data.toString()) as Record<string, unknown>;
    } catch {
      return;
    }
    if (!accepted) {
      // 受け付けの返事だけは type がない
      if (typeof event.sessionId === 'string' && event.type === undefined) {
        accepted = true;
        clearTimeout(handshakeTimer);
        for (const chunk of pending) ws.send(chunk);
        pending = [];
        pendingBytes = 0;
        if (ending) sendEnd();
        return;
      }
    }
    switch (event.type) {
      case 'transcript': {
        const text = typeof event.transcript === 'string' ? event.transcript : '';
        if (event.final === true) {
          settle({ text });
        } else {
          lastPartial = text;
          onPartial(text);
        }
        return;
      }
      case 'error':
        settle({ error: new AsrError(`asr error: ${String(event.errorCode ?? event.errorType ?? '')} ${String(event.message ?? '')}`) });
        return;
      default:
        // speechStart・audioProgress など。知らない種類も無視する（資料の指示どおり）
        return;
    }
  });

  ws.on('close', (code) => {
    // 正常に閉じたのに final が来ていなければ、最後の途中経過を使う
    if (code === 1000 && ending) settle({ text: lastPartial });
    else settle({ error: new AsrError(`asr closed: ${code}`) });
  });

  ws.on('error', (error) => settle({ error: new AsrError(`asr socket: ${error.message}`) }));

  return {
    send(pcm) {
      if (settled || ending) return;
      if (accepted) {
        ws.send(pcm);
        return;
      }
      if (pendingBytes + pcm.length > MAX_PENDING_BYTES) return;
      pending.push(pcm);
      pendingBytes += pcm.length;
    },
    finish() {
      if (!ending && !settled) {
        ending = true;
        if (accepted) sendEnd();
      }
      return final;
    },
    abort() {
      ending = true;
      settle({ error: new AsrError('aborted') });
    },
  };
}
