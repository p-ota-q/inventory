import { When } from '../support/fixtures.ts';

When('正しいパスワードでログインする', async ({ screens, person }) => {
  await screens.login(person.email, person.password);
});

When('違うパスワードでログインする', async ({ screens, person }) => {
  await screens.login(person.email, `${person.password}-違う`);
});
