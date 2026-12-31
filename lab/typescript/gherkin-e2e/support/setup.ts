// 「前提」の状態を、画面を開かずに作る。
// 画面と同じ送り先を順に呼ぶだけなので、テスト用の裏口は要らない。

import { expect, type APIRequestContext } from '@playwright/test';
import type { Inbox } from './inbox.ts';
import type { Person } from './person.ts';
import { SCHEDULE_FIELDS, type ScheduleInput } from './schedule.ts';

/** 会員にする。request は、会員登録を終えたのでログインした状態になる */
export async function registerMember(request: APIRequestContext, inbox: Inbox, person: Person): Promise<void> {
  const { email, password, phone } = person;
  await expect(await request.post('/signup', { form: { email, password, phone } })).toBeOK();
  const code = await inbox.waitForCode('mail', email);
  await expect(await request.post('/signup/code', { form: { code } })).toBeOK();
}

/** request でログインしている会員に予定を足し、その予定の画面のパスを返す */
export async function addSchedule(request: APIRequestContext, schedule: ScheduleInput): Promise<string> {
  const form = Object.fromEntries(SCHEDULE_FIELDS.map(({ label, name }) => [name, schedule[label]]));
  const res = await request.post('/schedules/new', { form });
  await expect(res).toBeOK();
  const id = new URL(res.url()).searchParams.get('id');
  expect(id, '追加した予定の ID').toBeTruthy();
  return `/schedules/${id}`;
}
