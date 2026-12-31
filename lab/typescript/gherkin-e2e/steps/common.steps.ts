// 2 つ以上の機能で使うステップ

import type { Message } from '../demo/inbox.ts';
import { Given, Then, When } from '../support/fixtures.ts';

Given('携帯電話番号を登録した会員である', async ({ registerPerson }) => {
  await registerPerson();
});

Given('会員としてログインしている', async ({ signIn }) => {
  await signIn();
});

When('{届け先}に届いた確認コードを入力する', async ({ screens, inbox, person }, channel: Message['channel']) => {
  const code = await inbox.waitForCode(channel, channel === 'mail' ? person.email : person.phone);
  await screens.enterCode(code);
});

Then('{文言}というエラーが表示される', async ({ screens }, message: string) => {
  await screens.expectError(message);
});

Then('ログインした状態でホームが表示される', async ({ screens, person }) => {
  await screens.expectHomeOf(person);
});

Then('ホームは見られないままである', async ({ screens }) => {
  await screens.expectHomeIsClosed();
});
