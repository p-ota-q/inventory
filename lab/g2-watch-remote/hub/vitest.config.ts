import { defineConfig } from 'vitest/config';

// テストでは PC 側の API の仕組み（vite.config.ts のプラグイン）を使わない
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'server/**/*.test.ts'],
  },
});
