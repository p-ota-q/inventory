// プラグインをビルドする。dist/code.js（本体）と dist/ui.html（画面。スクリプトを中に埋め込む）を作る。
// 使い方: node scripts/build.mjs [--watch]

import * as esbuild from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const watch = process.argv.includes('--watch');

// Figma のプラグインのサンドボックスに合わせて、新しすぎる構文は変換する
const common = { bundle: true, format: 'iife', target: 'es2017', logLevel: 'info' };

async function buildUi() {
  const result = await esbuild.build({ ...common, entryPoints: [join(root, 'src/ui.ts')], write: false, minify: true });
  // `</script>` が中に出ると HTML が壊れるので逃がす
  const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const template = await readFile(join(root, 'src/ui.html'), 'utf8');
  if (!template.includes('<!-- SCRIPT -->')) {
    throw new Error('src/ui.html に <!-- SCRIPT --> がありません');
  }
  const html = template.replace('<!-- SCRIPT -->', () => `<script>${script}</script>`);
  await writeFile(join(root, 'dist/ui.html'), html);
}

await mkdir(join(root, 'dist'), { recursive: true });

const codeOptions = { ...common, entryPoints: [join(root, 'src/code.ts')], outfile: join(root, 'dist/code.js') };

if (watch) {
  const ctx = await esbuild.context({
    ...codeOptions,
    plugins: [{ name: 'ui', setup: (b) => b.onEnd(() => buildUi().catch((e) => console.error(e))) }],
  });
  await ctx.watch();
  console.log('変更を見張っています（Ctrl+C で止める）');
} else {
  await esbuild.build(codeOptions);
  await buildUi();
}
