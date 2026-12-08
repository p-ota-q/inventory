import { defineConfig } from 'vite';

export default defineConfig({
  // .ehpk に詰めたとき、置き場所によらず読めるよう、相対パスで出力する
  base: './',
  server: {
    host: true,
    port: 5173,
    strictPort: true,
  },
});
