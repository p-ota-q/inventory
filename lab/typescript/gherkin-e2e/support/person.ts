import { randomInt, randomUUID } from 'node:crypto';

export type Person = {
  email: string;
  password: string;
  /** 再設定で決めるパスワード */
  newPassword: string;
  phone: string;
};

/**
 * テストごとに使い捨てる人を作る。
 * メールは説明用のドメイン（RFC 2606 の example.com）。電話番号は形だけのもので、どこにも送らない。
 */
export function newPerson(): Person {
  return {
    email: `${randomUUID()}@example.com`,
    password: randomUUID(),
    newPassword: randomUUID(),
    phone: `0900${String(randomInt(10_000_000)).padStart(7, '0')}`,
  };
}
