// プラグインをビルドする。dist/code.js（本体）と dist/ui.html（画面。スクリプトを中に埋め込む）を作る。
// 書き出す HTML に入れる再生の部品（viewer.ts・viewer.css）は、先にまとめて画面のスクリプトに文字として渡す。
// 使い方: node scripts/build.mjs

import * as esbuild from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// Figma のプラグインのサンドボックスに合わせて、新しすぎる構文は変換する
const common = { bundle: true, format: 'iife', target: 'es2017', logLevel: 'info' };

/** `</script>` が中に出ると HTML が壊れるので逃がす */
function escapeScript(text) {
  return text.replace(/<\/script/gi, '<\\/script');
}

function sha256(text) {
  return createHash('sha256').update(text, 'utf8').digest('base64');
}

async function bundleText(entry, options = {}) {
  const result = await esbuild.build({ ...common, entryPoints: [join(root, entry)], write: false, minify: true, ...options });
  return escapeScript(result.outputFiles[0].text);
}

/** 書き出す HTML に入れる部品。CSP のハッシュは、ここで計算しておく（プラグインの画面では計算の API が使えないことがある） */
async function buildViewerAssets() {
  const script = await bundleText('src/viewer.ts');
  const style = (await readFile(join(root, 'src/viewer.css'), 'utf8')).trim();
  return { script, style, scriptHash: sha256(script), styleHash: sha256(style) };
}

await mkdir(join(root, 'dist'), { recursive: true });

await esbuild.build({ ...common, entryPoints: [join(root, 'src/code.ts')], outfile: join(root, 'dist/code.js') });

const assets = await buildViewerAssets();
const uiScript = await bundleText('src/ui.ts', { define: { __VIEWER_ASSETS__: JSON.stringify(assets) } });
const template = await readFile(join(root, 'src/ui.html'), 'utf8');
if (!template.includes('<!-- SCRIPT -->')) {
  throw new Error('src/ui.html に <!-- SCRIPT --> がありません');
}
await writeFile(join(root, 'dist/ui.html'), template.replace('<!-- SCRIPT -->', () => `<script>${uiScript}</script>`));
