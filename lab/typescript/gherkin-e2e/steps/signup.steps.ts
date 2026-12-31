import { Given, Then, When } from '../support/fixtures.ts';

Given('はじめてアプリを開いた', async ({ screens }) => {
  await screens.openTop();
});

Given('会員登録を申し込み、確認コードを待っている', async ({ screens, person }) => {
  await screens.openTop();
  await screens.applyForSignup(person);
});

When(
  'メールアドレスとパスワードと携帯電話番号を決めて、会員登録を申し込む',
  async ({ screens, person }) => {
    await screens.applyForSignup(person);
  },
);

When('届いたものと違う確認コードを入力する', async ({ screens, inbox, person }) => {
  await screens.enterCode(await inbox.waitForWrongCode('mail', person.email));
});

Then('会員登録が終わったと表示される', async ({ screens }) => {
  await screens.expectSignupFinished();
});
