import { PROTOCOL_VERSION, type ServerMessage } from '../../server/src/protocol.ts';
import type { Command, Link } from './app.ts';

export interface RelayClientOptions {
  /** 例: wss://muse-relay.example.com/v1/talk */
  url: string;
  token: string;
  onMessage(message: ServerMessage): void;
  onLink(link: Link): void;
  /** テスト用に差し替える */
  createSocket?: (url: string) => WebSocket;
}

/** 切れたときに、つなぎ直すまでの待ち時間（だんだん延ばす） */
const RETRY_MS = [1_000, 2_000, 5_000, 10_000, 30_000];

/**
 * 中継サーバーとの WebSocket。
 * 合言葉（hello）を最初に送り、切れたらつなぎ直す。合言葉が違うと言われたら、つなぎ直さない。
 */
export class RelayClient {
  private socket: WebSocket | null = null;
  private retries = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private stopped = false;
  private authFailed = false;

  constructor(private readonly options: RelayClientOptions) {}

  connect(): void {
    this.stopped = false;
    this.open();
  }

  close(): void {
    this.stopped = true;
    clearTimeout(this.retryTimer);
    this.socket?.close(1000);
    this.socket = null;
  }

  send(command: Command): boolean {
    if (this.socket?.readyState !== WebSocket.OPEN) return false;
    this.socket.send(JSON.stringify({ type: command }));
    return true;
  }

  sendAudio(pcm: Uint8Array<ArrayBuffer>): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(pcm);
  }

  private open(): void {
    this.options.onLink('connecting');
    const socket = (this.options.createSocket ?? ((url) => new WebSocket(url)))(this.options.url);
    socket.binaryType = 'arraybuffer';
    this.socket = socket;

    socket.addEventListener('open', () => {
      socket.send(JSON.stringify({ type: 'hello', token: this.options.token, version: PROTOCOL_VERSION }));
    });
    socket.addEventListener('message', (event) => {
      if (typeof event.data !== 'string') return;
      let message: ServerMessage;
      try {
        message = JSON.parse(event.data) as ServerMessage;
      } catch {
        return;
      }
      if (message.type === 'ready') this.retries = 0;
      if (message.type === 'error' && (message.code === 'auth' || message.code === 'version')) this.authFailed = true;
      this.options.onMessage(message);
    });
    socket.addEventListener('close', () => {
      if (this.socket !== socket) return;
      this.socket = null;
      if (this.stopped || this.authFailed) {
        if (this.authFailed) this.options.onLink('no-token');
        return;
      }
      this.options.onLink('offline');
      const delay = RETRY_MS[Math.min(this.retries, RETRY_MS.length - 1)];
      this.retries += 1;
      this.retryTimer = setTimeout(() => this.open(), delay);
    });
  }
}
