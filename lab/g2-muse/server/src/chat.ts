import { deltaText, SseParser } from './sse.js';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatOptions {
  /** 例: https://api.meta.ai/v1 */
  apiBase: string;
  apiKey: string;
  model: string;
  reasoningEffort: string;
  maxOutputTokens: number;
  timeoutMs: number;
}

export class ChatError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

/**
 * Muse Spark に Chat Completions（stream: true）で問いかけ、答えを少しずつ返す。
 * OpenAI 互換の形なので、SDK を使わずに fetch で足りる。
 */
export async function* streamChat(
  options: ChatOptions,
  messages: readonly ChatMessage[],
  signal?: AbortSignal,
): AsyncGenerator<string> {
  const timeout = AbortSignal.timeout(options.timeoutMs);
  const response = await fetch(`${options.apiBase}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${options.apiKey}`,
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify({
      model: options.model,
      messages,
      stream: true,
      reasoning_effort: options.reasoningEffort,
      max_completion_tokens: options.maxOutputTokens,
    }),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok || !response.body) {
    // 本文には Meta のエラー文が入る。サーバーのログにだけ出す（端末には返さない）
    const detail = await response.text().catch(() => '');
    throw new ChatError(`chat completions ${response.status}: ${detail.slice(0, 300)}`, response.status);
  }

  const parser = new SseParser();
  const decoder = new TextDecoder();
  for await (const chunk of response.body) {
    for (const data of parser.push(decoder.decode(chunk, { stream: true }))) {
      if (data === '[DONE]') return;
      const text = deltaText(data);
      if (text) yield text;
    }
  }
}
