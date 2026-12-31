// 画面の触り方（ラベル・ボタン・URL）を置く、ただ 1 つの場所。
// 画面の作りが変わったら、直すのはここだけ。.feature と steps/ は変えない。

import { expect, type Page } from '@playwright/test';
import type { Person } from './person.ts';

export class Screens {
  readonly #page: Page;

  constructor(page: Page) {
    this.#page = page;
  }

  async openTop(): Promise<void> {
    await this.#page.goto('/');
  }

  async applyForSignup(person: Person): Promise<void> {
    await this.#page.getByRole('link', { name: '会員登録' }).click();
    await this.#page.getByLabel('メールアドレス').fill(person.email);
    await this.#page.getByLabel('パスワード').fill(person.password);
    await this.#page.getByLabel('携帯電話番号').fill(person.phone);
    await this.#page.getByRole('button', { name: '申し込む' }).click();
    // 申し込みが受け付けられてから、次のステップに進む
    await expect(this.#page.getByLabel('確認コード')).toBeVisible();
  }

  async login(email: string, password: string): Promise<void> {
    await this.openTop();
    await this.#page.getByRole('link', { name: 'ログイン' }).click();
    await this.#page.getByLabel('メールアドレス').fill(email);
    await this.#page.getByLabel('パスワード').fill(password);
    await this.#page.getByRole('button', { name: 'ログイン' }).click();
  }

  async enterCode(code: string): Promise<void> {
    await this.#page.getByLabel('確認コード').fill(code);
    await this.#page.getByRole('button', { name: '確認する' }).click();
  }

  async expectSignupFinished(): Promise<void> {
    await expect(this.#page.getByRole('status')).toHaveText('会員登録が終わりました');
  }

  async expectError(message: string): Promise<void> {
    await expect(this.#page.getByRole('alert')).toHaveText(message);
  }

  async expectHomeOf(person: Person): Promise<void> {
    await expect(this.#page.getByRole('heading', { name: 'ホーム' })).toBeVisible();
    await expect(this.#page.getByText(`${person.email} でログイン中`)).toBeVisible();
  }

  /** ホームを直接開こうとしても、ログインの画面に戻される */
  async expectHomeIsClosed(): Promise<void> {
    await this.#page.goto('/home');
    await expect(this.#page.getByRole('heading', { name: 'ログイン' })).toBeVisible();
  }
}
