import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// 画面は静的なファイルにまとめ、エッジ（Caddy・CloudFront・Front Door）から配る。
// 手元の開発は `docker compose watch`（保存すると作り直す）で、本番と同じ道（同じオリジン）を通す。
export default defineConfig({
  plugins: [react()],
  build: {
    // ソースマップは作るが、配る JS からは参照しない（エラー追跡のサービスにだけ上げる想定）
    sourcemap: 'hidden',
  },
});
