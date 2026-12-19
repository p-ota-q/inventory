/**
 * Server-Sent Events を、届いた順に data の中身へ分ける。
 * Chat Completions の stream: true の返事を読むのに使う。
 */
export class SseParser {
  private buffer = '';

  /** 届いた文字を足し、そろった data の中身を返す */
  push(chunk: string): string[] {
    this.buffer += chunk;
    const out: string[] = [];
    // 行の終わりは \n・\r\n のどちらも来うる
    const events = this.buffer.split(/\r?\n\r?\n/);
    this.buffer = events.pop() ?? '';
    for (const event of events) {
      const data = event
        .split(/\r?\n/)
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).replace(/^ /, ''))
        .join('\n');
      if (data) out.push(data);
    }
    return out;
  }
}

/** Chat Completions の 1 つ分の data から、足された文字を取り出す */
export function deltaText(data: string): string | null {
  if (data === '[DONE]') return null;
  try {
    const parsed = JSON.parse(data) as { choices?: { delta?: { content?: unknown } }[] };
    const content = parsed.choices?.[0]?.delta?.content;
    return typeof content === 'string' && content.length > 0 ? content : null;
  } catch {
    return null;
  }
}
