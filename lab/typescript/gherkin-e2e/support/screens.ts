// 会員登録・ログイン・パスワードの再設定の画面の触り方。予定の画面は schedule-screens.ts にある。
// ラベル・ボタン・URL は、この 2 つにだけ書く。画面の作りが変わったら、直すのはここだけで、
// .feature と steps/ は変えない。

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
    await this.fillLogin(email, password);
  }

  /** いま開いているログインの画面に入力する */
  async fillLogin(email: string, password: string): Promise<void> {
    await this.#page.getByLabel('メールアドレス').fill(email);
    await this.#page.getByLabel('パスワード').fill(password);
    await this.#page.getByRole('button', { name: 'ログイン' }).click();
  }

  async enterCode(code: string): Promise<void> {
    await this.#page.getByLabel('確認コード').fill(code);
    await this.#page.getByRole('button', { name: '確認する' }).click();
  }

  async logout(): Promise<void> {
    await this.#page.goto('/home');
    await this.#page.getByRole('button', { name: 'ログアウト' }).click();
    await expect(this.#page.getByRole('heading', { name: 'デモ予定帳' })).toBeVisible();
  }

  async applyForReset(email: string): Promise<void> {
    await this.openTop();
    await this.#page.getByRole('link', { name: 'ログイン' }).click();
    await this.#page.getByRole('link', { name: 'パスワードを忘れた' }).click();
    await this.#page.getByLabel('メールアドレス').fill(email);
    await this.#page.getByRole('button', { name: '確認コードを送る' }).click();
    await expect(this.#page.getByLabel('新しいパスワード')).toBeVisible();
  }

  async decideNewPassword(code: string, password: string): Promise<void> {
    await this.#page.getByLabel('新しいパスワード').fill(password);
    await this.enterCode(code);
  }

  async expectPasswordChanged(): Promise<void> {
    await expect(this.#page.getByRole('status')).toHaveText('パスワードを変えました');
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
