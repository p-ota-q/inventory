import { defineConfig } from 'vite';
import { g2Api, g2Widget } from './server/vite-plugin.ts';

export default defineConfig({
  // .ehpk に詰めたとき、置き場所によらず読めるよう、相対パスで出力する
  base: './',
  // PC 側の API（ニュース・GitHub・Claude Code）。開発サーバーと同じオリジンに置く。
  // G2 のダッシュボードのウィジェットのファイル（widget/）も、組み立てるときに作る
  plugins: [g2Api(), g2Widget()],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
  },
});
