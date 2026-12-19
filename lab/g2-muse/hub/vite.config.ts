import { defineConfig } from 'vite';

export default defineConfig({
  // .ehpk に詰めたとき、置き場所によらず読めるよう、相対パスで出力する
  base: './',
  server: {
    host: true,
    port: 5174,
    strictPort: true,
    // 中継サーバーと同じ型（../server/src/protocol.ts）を読むため
    fs: { allow: ['..'] },
  },
});
