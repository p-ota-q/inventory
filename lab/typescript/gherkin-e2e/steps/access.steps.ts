import { Then, When } from '../support/fixtures.ts';

When('ログインしないまま予定の一覧を開こうとする', async ({ scheduleScreens }) => {
  await scheduleScreens.openList();
});

When('求められたとおりにログインする', async ({ screens, inbox, person }) => {
  await screens.fillLogin(person.email, person.password);
  await screens.enterCode(await inbox.waitForCode('sms', person.phone));
});

When('ログアウトする', async ({ screens }) => {
  await screens.logout();
});

Then('予定の一覧が表示される', async ({ scheduleScreens }) => {
  await scheduleScreens.expectList();
});

Then('予定の一覧は見られなくなる', async ({ scheduleScreens }) => {
  await scheduleScreens.expectListIsClosed();
});
