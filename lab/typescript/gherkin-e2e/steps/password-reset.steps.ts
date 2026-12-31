import { Given, Then, When } from '../support/fixtures.ts';

Given('パスワードの再設定を申し込んでいる', async ({ screens, person }) => {
  await screens.applyForReset(person.email);
});

When('届いた確認コードで新しいパスワードを決める', async ({ screens, inbox, person }) => {
  await screens.decideNewPassword(await inbox.waitForCode('mail', person.email), person.newPassword);
  await screens.expectPasswordChanged();
});

When('届いたものと違う確認コードで新しいパスワードを決めようとする', async ({ screens, inbox, person }) => {
  await screens.decideNewPassword(await inbox.waitForWrongCode('mail', person.email), person.newPassword);
});

When('新しいパスワードでログインする', async ({ screens, person }) => {
  await screens.login(person.email, person.newPassword);
});

Then('新しいパスワードではログインできない', async ({ screens, person }) => {
  await screens.login(person.email, person.newPassword);
  await screens.expectError('メールアドレスかパスワードが違います');
});
