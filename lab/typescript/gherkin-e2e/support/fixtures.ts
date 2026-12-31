import { createBdd, defineParameterType, test as base } from 'playwright-bdd';
import type { Message } from '../demo/inbox.ts';
import { Inbox } from './inbox.ts';
import { newPerson, type Person } from './person.ts';
import type { ScheduleInput } from './schedule.ts';
import { ScheduleScreens } from './schedule-screens.ts';
import { Screens } from './screens.ts';
import { addSchedule, registerMember } from './setup.ts';

type Options = {
  /** 受信箱の URL。playwright.config.ts で渡す */
  inboxUrl: string;
};

type Fixtures = {
  /** このシナリオの主人公。シナリオの間は同じ人で、ステップをまたいで使う */
  person: Person;
  inbox: Inbox;
  screens: Screens;
  scheduleScreens: ScheduleScreens;
  /** 主人公を会員にしておく */
  registerPerson: () => Promise<void>;
  /** 主人公を会員にして、ブラウザーをログインした状態にする */
  signIn: () => Promise<void>;
  /** ログインした主人公に予定を足しておく */
  addSchedules: (schedules: ScheduleInput[]) => Promise<void>;
  /** ほかの会員を 1 人作って予定を足し、その予定の画面のパスを返す */
  addScheduleOfOther: (schedule: ScheduleInput) => Promise<string>;
  /** シナリオの中で「その予定」と呼ぶ予定。ステップの間で渡す */
  mentioned: { path?: string };
};

// test は playwright-bdd のものを土台にする（@playwright/test のものでは動かない）
export const test = base.extend<Options & Fixtures>({
  inboxUrl: ['', { option: true }],
  person: async ({}, use) => use(newPerson()),
  inbox: async ({ request, inboxUrl }, use) => use(new Inbox(request, inboxUrl)),
  screens: async ({ page }, use) => use(new Screens(page)),
  scheduleScreens: async ({ page }, use) => use(new ScheduleScreens(page)),
  // request のクッキーは page と別なので、会員登録をしてもブラウザーはログインした状態にならない
  registerPerson: async ({ request, inbox, person }, use) => use(() => registerMember(request, inbox, person)),
  // ログインの画面は login.feature で確かめているので、ほかのシナリオでは通らず、クッキーだけをブラウザーに渡す
  signIn: async ({ request, context, registerPerson }, use) =>
    use(async () => {
      await registerPerson();
      await context.setStorageState(await request.storageState());
    }),
  addSchedules: async ({ request }, use) =>
    use(async (schedules) => {
      for (const schedule of schedules) await addSchedule(request, schedule);
    }),
  // request を分けるので、主人公のログインとは混ざらない
  addScheduleOfOther: async ({ playwright, baseURL, inbox }, use) =>
    use(async (schedule) => {
      const request = await playwright.request.newContext({ baseURL });
      try {
        await registerMember(request, inbox, newPerson());
        return await addSchedule(request, schedule);
      } finally {
        await request.dispose();
      }
    }),
  mentioned: async ({}, use) => use({}),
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

/** 2030-04-01 の形の日付 */
defineParameterType({ name: '日付', regexp: /\d{4}-\d{2}-\d{2}/, transformer: (text: string) => text });
