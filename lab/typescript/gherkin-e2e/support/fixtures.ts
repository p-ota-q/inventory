import { createBdd, defineParameterType, test as base } from 'playwright-bdd';
import type { Message } from '../demo/inbox.ts';
import { Inbox } from './inbox.ts';
import { newPerson, type Person } from './person.ts';
import { registerMember } from './register.ts';
import { Screens } from './screens.ts';

type Options = {
  /** 受信箱の URL。playwright.config.ts で渡す */
  inboxUrl: string;
};

type Fixtures = {
  /** このシナリオの主人公。シナリオの間は同じ人で、ステップをまたいで使う */
  person: Person;
  inbox: Inbox;
  screens: Screens;
  /** 主人公を会員にしておく */
  registerPerson: () => Promise<void>;
};

// test は playwright-bdd のものを土台にする（@playwright/test のものでは動かない）
export const test = base.extend<Options & Fixtures>({
  inboxUrl: ['', { option: true }],
  person: async ({}, use) => use(newPerson()),
  inbox: async ({ request, inboxUrl }, use) => use(new Inbox(request, inboxUrl)),
  screens: async ({ page }, use) => use(new Screens(page)),
  // request のクッキーは page と別なので、会員登録をしてもブラウザーはログインした状態にならない
  registerPerson: async ({ request, inbox, person }, use) => use(() => registerMember(request, inbox, person)),
});

export const { Given, When, Then } = createBdd(test);

// ステップの中の決まった言い回しを、型にする

/** 「…」: 画面に出る文言 */
defineParameterType({ name: '文言', regexp: /「([^」]+)」/, transformer: (text: string) => text });

/** メール／SMS: 確認コードが届く先 */
defineParameterType({
  name: '届け先',
  regexp: /メール|SMS/,
  transformer: (text: string): Message['channel'] => (text === 'メール' ? 'mail' : 'sms'),
});
