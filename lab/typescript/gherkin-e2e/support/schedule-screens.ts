// 予定の画面の触り方。会員登録とログインの画面は screens.ts にある。

import { expect, type Locator, type Page } from '@playwright/test';
import type { ScheduleInput } from './schedule.ts';

export class ScheduleScreens {
  readonly #page: Page;

  constructor(page: Page) {
    this.#page = page;
  }

  async openList(): Promise<void> {
    await this.#page.goto('/schedules');
  }

  async open(path: string): Promise<void> {
    await this.#page.goto(path);
  }

  async add(schedule: ScheduleInput): Promise<void> {
    await this.openList();
    await this.#page.getByRole('link', { name: '予定を追加' }).click();
    await this.#page.getByLabel('件名').fill(schedule.件名);
    await this.#page.getByLabel('日付').fill(schedule.日付);
    await this.#page.getByLabel('開始').fill(schedule.開始);
    await this.#page.getByLabel('終了').fill(schedule.終了);
    await this.#page.getByLabel('種類').selectOption(schedule.種類);
    await this.#page.getByRole('button', { name: '保存する' }).click();
  }

  async changeDate(title: string, date: string): Promise<void> {
    await this.openList();
    await this.#item(title).getByRole('link').click();
    await this.#page.getByLabel('日付').fill(date);
    await this.#page.getByRole('button', { name: '保存する' }).click();
    await this.#expectDone('予定を変更しました');
  }

  async delete(title: string): Promise<void> {
    await this.openList();
    await this.#item(title).getByRole('link').click();
    await this.#page.getByRole('button', { name: '削除する' }).click();
    await this.#expectDone('予定を削除しました');
  }

  async filterBy(kind: string): Promise<void> {
    await this.openList();
    await this.#page.getByRole('navigation', { name: '絞り込み' }).getByRole('link', { name: kind }).click();
    // 絞り込む前の一覧を見て、通ったことにしない
    await expect(this.#page).toHaveURL(/[?&]kind=/);
  }

  async expectList(): Promise<void> {
    await expect(this.#page.getByRole('heading', { name: '予定の一覧' })).toBeVisible();
  }

  async expectListed(title: string): Promise<void> {
    await this.expectList();
    await expect(this.#item(title)).toBeVisible();
  }

  async expectOnlyListed(title: string): Promise<void> {
    await this.expectList();
    await expect(this.#items().getByRole('link')).toHaveText([title]);
  }

  /** 一覧を開き直して、無いことを確かめる */
  async expectNotListed(title: string): Promise<void> {
    await this.openList();
    await this.expectList();
    await expect(this.#item(title)).toHaveCount(0);
  }

  async expectEmpty(): Promise<void> {
    await this.expectList();
    await expect(this.#page.getByText('予定はありません')).toBeVisible();
    await expect(this.#items()).toHaveCount(0);
  }

  async expectDate(title: string, date: string): Promise<void> {
    await this.expectList();
    await expect(this.#item(title)).toContainText(date);
  }

  async expectNotFound(): Promise<void> {
    await expect(this.#page.getByRole('heading', { name: 'ページが見つかりません' })).toBeVisible();
  }

  /** 一覧を直接開こうとしても、ログインの画面に進む */
  async expectListIsClosed(): Promise<void> {
    await this.openList();
    await expect(this.#page.getByRole('heading', { name: 'ログイン' })).toBeVisible();
  }

  async #expectDone(message: string): Promise<void> {
    await expect(this.#page.getByRole('status')).toHaveText(message);
  }

  #items(): Locator {
    return this.#page.getByRole('list', { name: '予定' }).getByRole('listitem');
  }

  #item(title: string): Locator {
    return this.#items().filter({ has: this.#page.getByRole('link', { name: title, exact: true }) });
  }
}
