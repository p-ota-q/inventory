// lab/typescript/flow-syntax の読み書きの部分と書き方の説明を、vendor/flow-syntax に写す。
// プラグインとして入れると、このフォルダーだけがキャッシュに写されて ../flow-syntax が見えなくなるため、写しを持つ。
// 元は flow-syntax のまま。写しを手で直さず、元を直してからこれを動かす（npm run sync-syntax）。
// 写しが元と同じかは test/vendor.test.ts が確かめる。
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

/** 写す組（元 → 写し）。flow-proto のフォルダーからの相対パス */
export const vendoredFiles: ReadonlyArray<readonly [string, string]> = [
  ['../flow-syntax/src/flow.ts', 'vendor/flow-syntax/flow.ts'],
  ['../flow-syntax/docs/format.md', 'vendor/flow-syntax/format.md'],
];

export const root = join(here, '..');

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [from, to] of vendoredFiles) {
    mkdirSync(dirname(join(root, to)), { recursive: true });
    copyFileSync(join(root, from), join(root, to));
    console.log(`${from} → ${to}`);
  }
}
