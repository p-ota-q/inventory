// ドキュメントサイト（Astro Starlight）の設定。
// 中身（src/content/docs/）とサイドバー（src/generated/sidebar.json）は site/docs/build.py が毎回作るので、
// 直接 astro build せず、build.py から動かす。
import { readFileSync } from 'node:fs';
import { defineConfig, passthroughImageService } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import starlight from '@astrojs/starlight';

const docs = JSON.parse(readFileSync(new URL('./docs.json', import.meta.url), 'utf-8'));
const sidebar = JSON.parse(readFileSync(new URL('./src/generated/sidebar.json', import.meta.url), 'utf-8'));
const siteUrl = new URL(docs.site_url);

const escapeHtml = (text) => text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

// ```mermaid のコードブロックを、ブラウザで図に描き直す <pre class="mermaid"> にする（src/components/Head.astro が描く）
const mermaidBlocks = {
  name: 'mermaid-blocks',
  code(node, ctx) {
    if (node.lang !== 'mermaid') return;
    ctx.replaceNode(node, { type: 'html', value: `<pre class="mermaid">${escapeHtml(node.value)}</pre>` });
  },
};

// 段落の中の改行を、そのまま改行（<br>）にする。
// 文書は「1 文 1 行」で書いてあることが多く、GitHub の表示（改行は空白）のままだと、スマホでは長い塊になって読みにくいため。
// 行頭・行末の空白は捨てる。コードブロック・インラインコードの中の改行はそのまま（text ではないので、ここには来ない）。
const softBreaks = {
  name: 'soft-breaks',
  text(node, ctx) {
    if (!node.value.includes('\n')) return;
    const nodes = [];
    node.value.split(/[ \t]*\n[ \t]*/).forEach((value, i) => {
      if (i > 0) nodes.push({ type: 'break' });
      if (value) nodes.push({ type: 'text', value });
    });
    ctx.replaceNode(node, nodes);
  },
};

export default defineConfig({
  site: siteUrl.origin,
  base: siteUrl.pathname,
  trailingSlash: 'always',
  outDir: process.env.DOCS_OUT_DIR || './dist',
  // 画像は build.py が src/generated/public/ に元のパスのまま写す（加工しないので sharp も要らない）
  publicDir: './src/generated/public',
  image: { service: passthroughImageService() },
  // Mermaid は図のあるページでだけ読むので、ファイルが大きいという警告は出さない
  vite: { build: { chunkSizeWarningLimit: 4096 } },
  markdown: {
    // GitHub と同じ見え方にするため、引用符やダッシュの自動変換はしない
    processor: satteri({ mdastPlugins: [mermaidBlocks, softBreaks], features: { smartPunctuation: false } }),
  },
  integrations: [
    starlight({
      title: docs.site_name,
      description: docs.site_description,
      defaultLocale: 'root',
      locales: { root: { label: '日本語', lang: 'ja' } },
      sidebar,
      // 最終更新日は build.py が Git の履歴から各ページに書き込む
      lastUpdated: false,
      // サイトのホーム（site/home.html）と同じく、検索エンジンには出さない
      head: [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex' } }],
      social: [{ icon: 'github', label: 'GitHub', href: `https://github.com/${docs.repo}` }],
      components: { Head: './src/components/Head.astro' },
      customCss: ['./src/custom.css'],
    }),
  ],
});
