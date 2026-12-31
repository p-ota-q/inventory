import { expect, type APIRequestContext } from '@playwright/test';
import type { Message } from '../demo/inbox.ts';

/** 手元の受信箱から、届いた確認コードを読む */
export class Inbox {
  readonly #request: APIRequestContext;
  readonly #url: string;
  /** 宛先ごとの、読み終えた数 */
  readonly #read = new Map<string, number>();

  constructor(request: APIRequestContext, url: string) {
    this.#request = request;
    this.#url = url;
  }

  /**
   * まだ読んでいない、次のコードが届くまで待って返す。
   * 読み終えた数を覚えておくので、同じ宛先に 2 通目を送る流れ（会員登録のあとの再設定など）でも、前のコードを読まない。
   * 宛先はテストごとに変えているので、並列に動かしても、ほかのテストのコードは混ざらない。
   */
  async waitForCode(channel: Message['channel'], to: string): Promise<string> {
    const read = this.#read.get(to) ?? 0;
    let code: string | undefined;
    await expect
      .poll(
        async () => {
          const res = await this.#request.get(this.#url, { params: { channel, to } });
          const messages = (await res.json()) as Message[];
          code = messages.at(read)?.body.match(/\d{6}/)?.[0];
          return code;
        },
        { message: `${to} に ${read + 1} 通目の確認コードが届く` },
      )
      .toBeDefined();
    this.#read.set(to, read + 1);
    return code!;
  }

  /** 届いたものとは違うコード。届くのを待ってから作るので、まだ送っていないだけの失敗と取り違えない */
  async waitForWrongCode(channel: Message['channel'], to: string): Promise<string> {
    const code = await this.waitForCode(channel, to);
    return String((Number(code) + 1) % 1_000_000).padStart(6, '0');
  }
}
