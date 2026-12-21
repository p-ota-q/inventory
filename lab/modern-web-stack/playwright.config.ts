import { defineConfig } from '@playwright/test';

// docker compose で全体を起動してから流す E2E。
//   docker compose up --build -d
//   pnpm e2e
// 手元に Playwright のブラウザを入れていなければ、PW_CHANNEL=msedge（Windows の Edge）や chrome で動かせる。
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:8080',
    locale: 'ja-JP',
    trace: 'retain-on-failure',
    ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
  },
});
