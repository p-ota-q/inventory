import type { DataTable } from 'playwright-bdd';
import { Given, Then, When } from '../support/fixtures.ts';
import { scheduleNamed, toSchedule } from '../support/schedule.ts';

Given('次の予定がある:', async ({ addSchedules }, table: DataTable) => {
  await addSchedules(table.hashes().map(toSchedule));
});

Given('{文言}という予定がある', async ({ addSchedules }, title: string) => {
  await addSchedules([scheduleNamed(title)]);
});

Given('ほかの会員に{文言}という予定がある', async ({ addScheduleOfOther, mentioned }, title: string) => {
  mentioned.path = await addScheduleOfOther(scheduleNamed(title));
});

When('次の予定を追加する:', async ({ scheduleScreens }, table: DataTable) => {
  for (const row of table.hashes()) await scheduleScreens.add(toSchedule(row));
});

When('{文言}の日付を {日付} に変える', async ({ scheduleScreens }, title: string, date: string) => {
  await scheduleScreens.changeDate(title, date);
});

When('{文言}を削除する', async ({ scheduleScreens }, title: string) => {
  await scheduleScreens.delete(title);
});

When('その予定を直接開こうとする', async ({ scheduleScreens, mentioned }) => {
  if (!mentioned.path) throw new Error('「その予定」が、前のステップで決まっていない');
  await scheduleScreens.open(mentioned.path);
});

When('予定の一覧を{文言}で絞り込む', async ({ scheduleScreens }, kind: string) => {
  await scheduleScreens.filterBy(kind);
});

Then('予定の一覧に{文言}がある', async ({ scheduleScreens }, title: string) => {
  await scheduleScreens.expectListed(title);
});

Then('予定の一覧に{文言}だけがある', async ({ scheduleScreens }, title: string) => {
  await scheduleScreens.expectOnlyListed(title);
});

Then('予定の一覧に{文言}はない', async ({ scheduleScreens }, title: string) => {
  await scheduleScreens.expectNotListed(title);
});

Then('予定の一覧で{文言}の日付が {日付} になっている', async ({ scheduleScreens }, title: string, date: string) => {
  await scheduleScreens.expectDate(title, date);
});

Then('予定がないと表示される', async ({ scheduleScreens }) => {
  await scheduleScreens.expectEmpty();
});

Then('予定は見つからないと表示される', async ({ scheduleScreens }) => {
  await scheduleScreens.expectNotFound();
});
