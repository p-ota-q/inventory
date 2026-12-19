// 画面からログインし、プロジェクト・タスク・メンバーと、権限ごとの見え方、守りの仕組みを確かめる。
import { type Browser, expect, type Page, test } from '@playwright/test';

const PROJECT = `E2E ${Date.now()}`;

/** 新しいブラウザ（クッキーの無い状態）で、IdP のログイン画面からログインする */
async function loginAs(browser: Browser, username: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto('/');
  await page.getByRole('link', { name: 'ログイン' }).click();
  // IdP（Keycloak）の画面。BFF でも SPA でもないオリジンでパスワードを入れる
  await expect(page).toHaveURL(/localhost:8180\/realms\/taskboard/);
  await page.locator('#username').fill(username);
  await page.locator('#password').fill('password');
  await page.locator('#kc-login').click();
  await expect(page.getByRole('button', { name: 'ログアウト' })).toBeVisible();
  return page;
}

test.describe.configure({ mode: 'serial' });

test.describe('Taskboard', () => {
  test('bob が一度ログインする（招かれるには、ユーザーとして登録されている必要がある）', async ({
    browser,
  }) => {
    const bob = await loginAs(browser, 'bob');
    await expect(bob.getByText('Bob Brown')).toBeVisible();
  });

  test('alice がプロジェクトを作り、タスクを足して動かし、bob を閲覧者で招く', async ({
    browser,
  }) => {
    const page = await loginAs(browser, 'alice');
    await page.getByLabel('プロジェクト名').fill(PROJECT);
    await page.getByRole('button', { name: '作る' }).click();
    await expect(page.getByRole('heading', { name: PROJECT })).toBeVisible();
    await expect(page.getByText('オーナー').first()).toBeVisible();

    // 空のタイトルは、送る前に共有のスキーマで止まる
    await page.getByRole('button', { name: '足す' }).click();
    await expect(page.getByText('タイトルを入れてください')).toBeVisible();

    await page.getByLabel('タスクのタイトル').fill('牛乳を買う');
    await page.getByRole('button', { name: '足す' }).click();
    const card = page.getByRole('article', { name: '牛乳を買う' });
    await expect(
      page.locator('[data-status=todo]').getByRole('article', { name: '牛乳を買う' }),
    ).toBeVisible();
    await card.getByRole('button', { name: '進める →' }).click();
    await expect(
      page.locator('[data-status=doing]').getByRole('article', { name: '牛乳を買う' }),
    ).toBeVisible();

    // まだログインしたことのない人は招けない
    await page.getByLabel('招く人のメールアドレス').fill('nobody@example.com');
    await page.getByRole('button', { name: '招く' }).click();
    await expect(page.getByText('まだ一度もログインしていません')).toBeVisible();

    await page.getByLabel('招く人のメールアドレス').fill('bob@example.com');
    await page.getByLabel('役割').selectOption('viewer');
    await page.getByRole('button', { name: '招く' }).click();
    await expect(page.locator('.members').getByText('Bob Brown')).toBeVisible();

    // 担当者は、BFF が名前を引いて画面に渡す
    await card.getByLabel('担当者').selectOption({ label: 'Bob Brown' });
    await expect(card.getByText('担当: Bob Brown')).toBeVisible();
  });

  test('閲覧者の bob には、書き換えのボタンが出ず、API でも断られる', async ({ browser }) => {
    const page = await loginAs(browser, 'bob');
    await page.getByRole('link', { name: PROJECT }).click();
    await expect(page.getByRole('heading', { name: PROJECT })).toBeVisible();
    await expect(page.getByText('閲覧者').first()).toBeVisible();
    await expect(page.getByRole('article', { name: '牛乳を買う' })).toBeVisible();
    await expect(page.getByRole('button', { name: '足す' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: '進める →' })).toHaveCount(0);

    // ボタンを隠すのは見た目だけ。画面と同じ形で直接 API を呼んでも、バックエンドの認可が断る
    const projectId = page.url().split('/').at(-1) as string;
    const result = await page.evaluate(async (id) => {
      const res = await fetch(`/api/projects/${id}/tasks`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-taskboard-csrf': '1' },
        body: JSON.stringify({ title: '勝手に足す' }),
      });
      return { status: res.status, body: await res.json() };
    }, projectId);
    expect(result).toMatchObject({ status: 403, body: { error: { code: 'forbidden' } } });
  });

  test('管理者の carol は、メンバーでなくても読めるが、書き換えはできない', async ({ browser }) => {
    const page = await loginAs(browser, 'carol');
    await expect(page.getByText('管理者', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: PROJECT }).click();
    // 一覧にも同じ印が出るので、プロジェクトの画面に移ってから確かめる
    await expect(page.getByRole('heading', { name: PROJECT })).toBeVisible();
    await expect(page.getByText('管理者として閲覧')).toBeVisible();
    await expect(page.getByRole('button', { name: '足す' })).toHaveCount(0);
  });

  test('トークンはブラウザに無く、クッキーは JavaScript から読めない', async ({ browser }) => {
    const page = await loginAs(browser, 'alice');
    expect(await page.evaluate(() => document.cookie)).toBe('');
    const cookies = await page.context().cookies();
    const session = cookies.find((c) => c.name === '__Host-Http-tb_session');
    expect(session).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Strict', path: '/' });
    // localStorage / sessionStorage にも何も置いていない
    expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
  });

  test('エッジのヘッダーと、ほかのサイトからの書き換え（CSRF）', async ({ browser, request }) => {
    const res = await request.get('/');
    expect(res.headers()['content-security-policy']).toContain("script-src 'self'");
    expect(res.headers()['x-content-type-options']).toBe('nosniff');

    // ログインしていなければ 401
    const csrf = { 'x-taskboard-csrf': '1' };
    expect((await request.get('/api/projects', { headers: csrf })).status()).toBe(401);

    // ログイン済みのクッキーがあっても、固定のヘッダーが無いか、Origin が違えば断る
    const page = await loginAs(browser, 'alice');
    const cookies = await page.context().cookies();
    const session = cookies.find((c) => c.name === '__Host-Http-tb_session');
    const cookie = `__Host-Http-tb_session=${session?.value}`;
    const noHeader = await request.get('/api/projects', { headers: { cookie } });
    expect(noHeader.status()).toBe(403);
    const forged = await request.post('/api/projects', {
      headers: {
        cookie,
        ...csrf,
        origin: 'http://evil.example',
        'content-type': 'application/json',
      },
      data: { name: 'csrf' },
    });
    expect(forged.status()).toBe(403);

    // 別のオリジンのページから独自のヘッダーを付けると、プリフライトで止まる（BFF は CORS を許さない）
    const preflight = await request.fetch('/api/projects', {
      method: 'OPTIONS',
      headers: {
        origin: 'http://evil.example',
        'access-control-request-method': 'GET',
        'access-control-request-headers': 'x-taskboard-csrf',
      },
    });
    expect(preflight.headers()['access-control-allow-origin']).toBeUndefined();
  });

  test('ログアウトすると、IdP のログインも終わる', async ({ browser }) => {
    const page = await loginAs(browser, 'alice');
    await page.getByRole('button', { name: 'ログアウト' }).click();
    await expect(page.getByRole('link', { name: 'ログイン' })).toBeVisible();
    // もう一度ログインを押すと、パスワードを聞かれる（IdP の SSO も切れている）
    await page.getByRole('link', { name: 'ログイン' }).click();
    await expect(page.locator('#password')).toBeVisible();
  });
});
