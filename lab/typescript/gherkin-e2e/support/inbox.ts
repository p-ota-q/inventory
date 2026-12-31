import { expect, type APIRequestContext } from '@playwright/test';
import type { Message } from '../demo/inbox.ts';

/** 手元の受信箱から、届いた確認コードを読む */
export class Inbox {
  readonly #request: APIRequestContext;
  readonly #url: string;

  constructor(request: APIRequestContext, url: string) {
    this.#request = request;
    this.#url = url;
  }

  /**
   * 届くまで待ってから、いちばん新しいコードを返す。
   * 宛先をテストごとに変えているので、並列に動かしても、ほかのテストのコードは混ざらない。
   * 同じ宛先に 2 通目を送る流れ（コードの再送など）を足すときは、前のコードを読まないよう、届いた数も見る。
   */
  async waitForCode(channel: Message['channel'], to: string): Promise<string> {
    let code: string | undefined;
    await expect
      .poll(
        async () => {
          const res = await this.#request.get(this.#url, { params: { channel, to } });
          const messages = (await res.json()) as Message[];
          code = messages.at(-1)?.body.match(/\d{6}/)?.[0];
          return code;
        },
        { message: `${to} に確認コードが届く` },
      )
      .toBeDefined();
    return code!;
  }
}
