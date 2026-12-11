import { defineConfig } from 'vite';
import { g2Api } from './server/vite-plugin.ts';

export default defineConfig({
  // .ehpk に詰めたとき、置き場所によらず読めるよう、相対パスで出力する
  base: './',
  // PC 側の API（ニュース・GitHub・Claude Code）。開発サーバーと同じオリジンに置く
  plugins: [g2Api()],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
  },
});
