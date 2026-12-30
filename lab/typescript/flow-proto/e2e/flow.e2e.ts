// 見本から作った HTML を本物のブラウザーで開き、次を確かめる。
//   - CSP に止められずにスクリプトが動く（コンソールに CSP の違反やエラーが出ない）
//   - 外部へ通信しない
//   - 開始の画面から、ボタンを押すだけで全部の画面に移れる
//   - どのつながりのボタンも、決めたとおりに動く（移る・重ねて開く・戻る）
//   - 点線のボタン・未決のメモの切り替え・URL の #s1・印刷のときの見た目

import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const BASE = '/inventory/flow-proto/';
const here = dirname(fileURLToPath(import.meta.url));
const NAMES = readdirSync(join(here, '..', 'examples'))
  .filter((f) => f.endsWith('.flow.md'))
  .map((f) => f.slice(0, -'.flow.md'.length))
  .sort();

type Kind = 'navigate' | 'overlay' | 'back';
interface Data {
  title: string;
  start: number;
  names: string[];
  links: { from: number; to: number | null; kind: Kind }[];
}

/** コンソールのエラー・CSP の違反・ページの例外・外部への通信を集める */
function watch(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' || /Content Security Policy/i.test(msg.text())) {
      problems.push(`console.${msg.type()}: ${msg.text()}`);
    }
  });
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (url.protocol !== 'data:' && url.hostname !== '127.0.0.1') {
      problems.push(`外部への通信: ${req.url()}`);
    }
  });
  return problems;
}

async function readData(page: Page): Promise<Data> {
  return page.evaluate(() => JSON.parse(document.getElementById('fp-data')?.textContent ?? '{}') as Data);
}

const screen = (page: Page, i: number) => page.locator(`#fp-s${i}`);

async function restart(page: Page): Promise<void> {
  await page.locator('[data-fp-action="restart"]').click();
}

test.describe('一覧のページ', () => {
  test('全部の見本が並び、どのリンクも開ける', async ({ page, request }) => {
    const problems = watch(page);
    await page.goto(BASE);
    const cards = page.locator('.card');
    await expect(cards).toHaveCount(NAMES.length);
    for (const name of NAMES) {
      for (const file of [`${name}.html`, `${name}.phone.html`]) {
        await expect(page.locator(`a[href="${file}"]`)).toHaveCount(1);
        const res = await request.get(`${BASE}${file}`);
        expect(res.status(), file).toBe(200);
      }
    }
    await page.locator('a.open').first().click();
    await expect(page.locator('.fp-app')).toBeVisible();
    expect(problems).toEqual([]);
  });
});

for (const name of NAMES) {
  for (const suffix of ['', '.phone']) {
    const file = `${name}${suffix}.html`;

    test.describe(file, () => {
      let problems: string[];

      test.beforeEach(async ({ page }) => {
        problems = watch(page);
        await page.goto(`${BASE}${file}`);
      });

      test.afterEach(() => {
        expect(problems).toEqual([]);
      });

      test('スクリプトが動き、開始の画面だけが出る', async ({ page }) => {
        const data = await readData(page);
        await expect(screen(page, data.start)).toBeVisible();
        await expect(page.locator('section.fp-screen:visible')).toHaveCount(1);
        // aria-current はスクリプトが付ける。付いていれば CSP に止められずに動いている
        await expect(page.locator(`[data-fp-jump="${data.start}"]`)).toHaveAttribute('aria-current', 'page');
        await expect(page).toHaveTitle(`${data.names[data.start]} | ${data.title}`);
      });

      test('開始の画面から、ボタンを押すだけで全部の画面に移れる', async ({ page }, testInfo) => {
        const data = await readData(page);
        // 移る・重ねて開くのつながりを、開始の画面から幅優先でたどる
        const paths = new Map<number, number[]>([[data.start, []]]);
        const queue = [data.start];
        while (queue.length > 0) {
          const from = queue.shift() as number;
          data.links.forEach((link, i) => {
            if (link.from === from && link.kind !== 'back' && link.to !== null && !paths.has(link.to)) {
              paths.set(link.to, [...(paths.get(from) ?? []), i]);
              queue.push(link.to);
            }
          });
        }
        expect([...paths.keys()].sort((a, b) => a - b)).toEqual(data.names.map((_, i) => i));

        for (const [to, path] of paths) {
          await restart(page);
          for (const linkIndex of path) {
            const link = data.links[linkIndex];
            await screen(page, link.from).locator(`[data-fp-link="${linkIndex}"]`).click();
          }
          await expect(screen(page, to), `${data.names[to]} に移れる`).toBeVisible();
          if (suffix === '.phone' && testInfo.project.name === 'phone') {
            await testInfo.attach(`${name}-${to}.png`, { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
          }
        }
      });

      test('どのつながりのボタンも決めたとおりに動く', async ({ page }) => {
        const data = await readData(page);
        for (const [i, link] of data.links.entries()) {
          await restart(page);
          if (link.from !== data.start) {
            await page.locator(`.fp-side [data-fp-jump="${link.from}"]`).click();
          }
          await expect(screen(page, link.from)).toBeVisible();
          await screen(page, link.from).locator(`[data-fp-link="${i}"]`).click();

          const label = `${data.names[link.from]} の ${i} 番目のつながり（${link.kind}）`;
          if (link.kind === 'back' || link.to === null) {
            // 案内から飛んだ画面で戻ると、飛ぶ前の開始の画面に戻る
            await expect(screen(page, data.start), label).toBeVisible();
            if (link.from !== data.start) {
              await expect(screen(page, link.from), label).toBeHidden();
            }
          } else if (link.kind === 'overlay') {
            await expect(screen(page, link.to), label).toBeVisible();
            await expect(screen(page, link.to), label).toHaveClass(/fp-overlay/);
            await expect(screen(page, link.from), label).toBeVisible();
            await expect(page.locator('#fp-backdrop'), label).toBeVisible();
            // Esc で閉じる
            await page.keyboard.press('Escape');
            await expect(screen(page, link.to), label).toBeHidden();
            await expect(page.locator('#fp-backdrop'), label).toBeHidden();
          } else {
            await expect(screen(page, link.to), label).toBeVisible();
            await expect(screen(page, link.to), label).not.toHaveClass(/fp-overlay/);
            if (link.from !== link.to) {
              await expect(screen(page, link.from), label).toBeHidden();
            }
          }
        }
      });

      test('点線のボタンは、つながっていないことを知らせる', async ({ page }) => {
        const dummy = page.locator('section.fp-screen [data-fp-dummy]').first();
        test.skip((await dummy.count()) === 0, 'この見本には点線のボタンがない');
        const id = await dummy.evaluate((el) => el.closest('section')?.id ?? '');
        await page.locator(`.fp-side [data-fp-jump="${id.replace('fp-s', '')}"]`).click();
        await dummy.click();
        await expect(page.locator('#fp-toast')).toBeVisible();
        await expect(page.locator('#fp-toast')).toHaveText('このボタンは、まだどこにもつながっていません');
      });

      test('未決のメモを隠したり出したりできる', async ({ page }) => {
        const button = page.locator('[data-fp-action="notes"]');
        await button.click();
        await expect(button).toHaveAttribute('aria-pressed', 'false');
        await expect(page.locator('body')).toHaveClass(/fp-hide-notes/);
        await button.click();
        await expect(button).toHaveAttribute('aria-pressed', 'true');
      });

      test('URL の #s1 で、その画面から開ける', async ({ page }) => {
        await page.goto(`${BASE}${file}#s1`);
        await page.reload();
        await expect(screen(page, 1)).toBeVisible();
        await expect(page.locator('[data-fp-jump="1"]')).toHaveAttribute('aria-current', 'page');
      });

      test('印刷すると全部の画面が並び、案内は出ない', async ({ page }) => {
        const data = await readData(page);
        await page.emulateMedia({ media: 'print' });
        await expect(page.locator('section.fp-screen:visible')).toHaveCount(data.names.length);
        await expect(page.locator('.fp-side')).toBeHidden();
      });
    });
  }
}
