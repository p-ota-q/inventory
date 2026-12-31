import { Given, When } from '../support/fixtures.ts';

Given('携帯電話番号を登録した会員である', async ({ registerPerson }) => {
  await registerPerson();
});

When('正しいパスワードでログインする', async ({ screens, person }) => {
  await screens.login(person.email, person.password);
});

When('違うパスワードでログインする', async ({ screens, person }) => {
  await screens.login(person.email, `${person.password}-違う`);
});
