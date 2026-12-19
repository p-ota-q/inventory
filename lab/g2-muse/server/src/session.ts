import type { AsrTurn } from './asr.js';
import type { ChatMessage } from './chat.js';
import type { TurnLimiter } from './limits.js';
import {
  ERROR_MESSAGES,
  parseClientMessage,
  PROTOCOL_VERSION,
  type ErrorCode,
  type ServerMessage,
} from './protocol.js';

export interface SessionDeps {
  findDevice(token: string): string | null;
  limiter: TurnLimiter;
  openAsr(onPartial: (text: string) => void): AsrTurn;
  chat(messages: readonly ChatMessage[], signal: AbortSignal): AsyncIterable<string>;
  /** 中身（声・文字）は渡さない。回数・時間・失敗の種類だけ */
  log(event: string, fields?: Record<string, unknown>): void;
  /** 同じ端末の古い接続を閉じるため、サインインできた時に知らせる */
  onAuthenticated(device: string, session: TalkSession): void;
  systemPrompt: string;
  /** 1 回の問いかけで話せる長さ */
  maxTurnMs: number;
  /** 覚えておくやりとりの数（問いと答えで 1 つ） */
  maxHistory: number;
  now?: () => number;
}

type State = 'hello' | 'idle' | 'listening' | 'thinking' | 'closed';

/**
 * 1 本の接続（1 台の G2）の、問いかけの流れ。
 *
 * hello（合言葉）→ start → 音 → stop → 文字起こし → Muse Spark の答え → また start …
 *
 * 通信（WebSocket）からは切り離してあり、テストでは送り先と Meta 側を差し替える。
 */
export class TalkSession {
  private state: State = 'hello';
  private device: string | null = null;
  private history: ChatMessage[] = [];
  private asr: AsrTurn | null = null;
  private answering: AbortController | null = null;
  private turnTimer: NodeJS.Timeout | undefined;
  /** 取りやめたあとに、古い問いかけの結果が届いても捨てるための番号 */
  private turn = 0;
  private turnStartedAt = 0;

  constructor(
    private readonly deps: SessionDeps,
    private readonly sendMessage: (message: ServerMessage) => void,
    private readonly closeSocket: (code: number, reason: string) => void,
  ) {}

  get deviceLabel(): string | null {
    return this.device;
  }

  private now(): number {
    return (this.deps.now ?? Date.now)();
  }

  private send(message: ServerMessage): void {
    if (this.state !== 'closed') this.sendMessage(message);
  }

  private fail(code: ErrorCode): void {
    this.send({ type: 'error', code, message: ERROR_MESSAGES[code] });
  }

  private reject(code: ErrorCode): void {
    this.fail(code);
    this.close(1008, code);
  }

  close(code: number, reason: string): void {
    if (this.state === 'closed') return;
    this.stopTurn();
    this.state = 'closed';
    this.closeSocket(code, reason);
  }

  /** 接続が切れたとき（相手から）。Meta 側も閉じる */
  dispose(): void {
    this.stopTurn();
    this.state = 'closed';
  }

  handleText(raw: string): void {
    const message = parseClientMessage(raw);
    if (!message) {
      if (this.state === 'hello') this.reject('protocol');
      else this.fail('protocol');
      return;
    }

    if (this.state === 'hello') {
      if (message.type !== 'hello') return this.reject('protocol');
      if (message.version !== PROTOCOL_VERSION) return this.reject('version');
      const device = this.deps.findDevice(message.token);
      if (!device) {
        this.deps.log('auth.failed');
        return this.reject('auth');
      }
      this.device = device;
      this.state = 'idle';
      this.deps.onAuthenticated(device, this);
      this.deps.log('auth.ok', { device });
      this.send({
        type: 'ready',
        maxTurnSeconds: Math.floor(this.deps.maxTurnMs / 1000),
        turnsLeftToday: this.deps.limiter.remaining(device),
      });
      return;
    }

    switch (message.type) {
      case 'hello':
        return this.fail('protocol');
      case 'start':
        return this.start();
      case 'stop':
        if (this.state === 'listening') void this.stop();
        return;
      case 'cancel':
        return this.cancel();
      case 'reset':
        if (this.state !== 'idle') return this.fail('busy');
        this.history = [];
        this.send({ type: 'reset.done' });
        return;
    }
  }

  handleBinary(pcm: Buffer): void {
    if (this.state === 'listening') this.asr?.send(pcm);
  }

  private start(): void {
    if (this.state !== 'idle' || !this.device) return this.fail('busy');
    if (!this.deps.limiter.take(this.device)) return this.fail('limit');
    this.turn += 1;
    this.turnStartedAt = this.now();
    const turn = this.turn;
    this.asr = this.deps.openAsr((text) => {
      if (turn === this.turn && this.state === 'listening') this.send({ type: 'partial', text });
    });
    this.state = 'listening';
    // 話し終わりの操作がなくても、決まった長さで締める（料金と、押し忘れのため）
    this.turnTimer = setTimeout(() => {
      if (turn === this.turn && this.state === 'listening') void this.stop();
    }, this.deps.maxTurnMs);
    this.send({ type: 'listening' });
  }

  private async stop(): Promise<void> {
    const turn = this.turn;
    const asr = this.asr;
    clearTimeout(this.turnTimer);
    this.state = 'thinking';
    if (!asr) return;

    let heard: string;
    try {
      heard = (await asr.finish()).trim();
    } catch (error) {
      if (turn !== this.turn) return;
      this.deps.log('asr.failed', { device: this.device, reason: (error as Error).message });
      this.asr = null;
      this.state = 'idle';
      return this.fail('asr');
    }
    if (turn !== this.turn) return;
    this.asr = null;
    this.deps.log('asr.done', { device: this.device, ms: this.now() - this.turnStartedAt, chars: heard.length });
    if (!heard) {
      this.state = 'idle';
      return this.fail('empty');
    }
    this.send({ type: 'heard', text: heard });
    await this.answer(turn, heard);
  }

  private async answer(turn: number, heard: string): Promise<void> {
    const controller = new AbortController();
    this.answering = controller;
    const messages: ChatMessage[] = [
      { role: 'system', content: this.deps.systemPrompt },
      ...this.history,
      { role: 'user', content: heard },
    ];
    let answer = '';
    try {
      for await (const text of this.deps.chat(messages, controller.signal)) {
        if (turn !== this.turn) return;
        answer += text;
        this.send({ type: 'answer.delta', text });
      }
    } catch (error) {
      if (turn !== this.turn) return;
      this.answering = null;
      this.state = 'idle';
      const timedOut = (error as Error).name === 'TimeoutError';
      this.deps.log('chat.failed', { device: this.device, reason: (error as Error).message });
      return this.fail(timedOut ? 'timeout' : 'chat');
    }
    if (turn !== this.turn) return;
    this.answering = null;
    this.state = 'idle';
    this.history.push({ role: 'user', content: heard }, { role: 'assistant', content: answer });
    const extra = this.history.length - this.deps.maxHistory * 2;
    if (extra > 0) this.history.splice(0, extra);
    this.deps.log('chat.done', { device: this.device, ms: this.now() - this.turnStartedAt, chars: answer.length });
    this.send({ type: 'answer.done' });
  }

  private cancel(): void {
    if (this.state !== 'listening' && this.state !== 'thinking') return;
    this.stopTurn();
    this.state = 'idle';
    this.send({ type: 'cancelled' });
  }

  /** 進んでいる問いかけを止める（Meta 側の接続・リクエストも閉じる） */
  private stopTurn(): void {
    this.turn += 1;
    clearTimeout(this.turnTimer);
    this.asr?.abort();
    this.asr = null;
    this.answering?.abort();
    this.answering = null;
  }
}
