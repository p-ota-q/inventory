// .feature から作ったテストを、本物のブラウザー（Chromium）で動かす。
//   npx playwright install chromium   # 初回だけ
//   npm run e2e
// Playwright のブラウザーを入れていなければ、PW_CHANNEL=chrome か msedge で手元のものを使える。
// 別の場所にある Chromium を使うなら、PW_EXECUTABLE にパスを書く。

import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';

const isCI = process.env.CI !== undefined;
const appUrl = `http://127.0.0.1:${process.env.DEMO_APP_PORT ?? '4400'}`;
const inboxUrl = `http://127.0.0.1:${process.env.DEMO_INBOX_PORT ?? '4401'}/messages`;

const testDir = defineBddConfig({
  features: 'features/**/*.feature',
  // test を書き出す fixtures.ts も含める（入れないと、bddgen が「Can't guess test instance」で止まる）
  steps: ['support/fixtures.ts', 'steps/**/*.ts'],
  // 「前提」の文を「もし」に書く、のような取り違えを、見つからないステップとして知らせる
  matchKeywords: true,
  // レポートと VS Code で、作られたテストではなく .feature の行を指す
  sourceMaps: true,
});

export default defineConfig<{ inboxUrl: string }>({
  testDir,
  fullyParallel: true,
  forbidOnly: isCI,
  retries: 0, // 不安定なテストを、やり直しで隠さない
  reporter: isCI ? [['github'], ['list'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: appUrl,
    inboxUrl,
    locale: 'ja-JP',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(process.env.PW_CHANNEL && { channel: process.env.PW_CHANNEL }),
        ...(process.env.PW_EXECUTABLE && { launchOptions: { executablePath: process.env.PW_EXECUTABLE } }),
      },
    },
  ],
  webServer: {
    command: 'node demo/start.ts',
    url: appUrl,
    reuseExistingServer: !isCI,
  },
});
