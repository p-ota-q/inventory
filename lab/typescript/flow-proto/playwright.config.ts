// 作った HTML を本物のブラウザー（Chromium）で開いて確かめる。単体テスト（vitest）とは分けている。
//   npx playwright install chromium   # 初回だけ
//   npm run e2e

import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.FLOW_PROTO_E2E_PORT ?? '4173');

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.ts',
  fullyParallel: true,
  forbidOnly: process.env.CI !== undefined,
  retries: 0,
  reporter: process.env.CI !== undefined ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'pc', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'node e2e/serve.ts',
    url: `http://127.0.0.1:${port}/inventory/flow-proto/`,
    reuseExistingServer: process.env.CI === undefined,
    stdout: 'pipe',
  },
});
