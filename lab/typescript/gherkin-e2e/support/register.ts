import { expect, type APIRequestContext } from '@playwright/test';
import type { Inbox } from './inbox.ts';
import type { Person } from './person.ts';

/**
 * 「会員である」という前提を、画面を開かずに作る。
 * 会員登録の画面と同じ送り先を順に呼ぶだけなので、テスト用の裏口は要らない。
 */
export async function registerMember(request: APIRequestContext, inbox: Inbox, person: Person): Promise<void> {
  const applied = await request.post('/signup', { form: person });
  await expect(applied).toBeOK();
  const code = await inbox.waitForCode('mail', person.email);
  const confirmed = await request.post('/signup/code', { form: { code } });
  await expect(confirmed).toBeOK();
}
