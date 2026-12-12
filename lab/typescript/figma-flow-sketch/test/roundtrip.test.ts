// Flow Sketch（このプラグイン）と flow-proto のあいだで、流れを行き来できるかを確かめる。
//   flow-proto の見本（.flow.md）をそのまま貼って Figma に画面を作る
//   → Figma から書き出す → 書き出した文字から flow-proto のたたき台を作る → flow-proto で読む
// 画面・開始・つながり（種類と、作るときの文言）が、元の見本と同じになること。

import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { checkSpec } from '../../flow-proto/src/check.ts';
import { skeletonFromFlow } from '../../flow-proto/src/skeleton.ts';
import { parseSpec } from '../../flow-proto/src/spec.ts';
import { displayLabel } from '../src/flow';
import type { Flow } from '../src/flow';
import { clearPage, installFakeFigma, page, send } from './fake-figma';

const examplesDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'flow-proto', 'examples');
const examples = readdirSync(examplesDir)
  .filter((f) => f.endsWith('.flow.md'))
  .sort();

/**
 * 名前と、作るときの文言で比べられる形にする（key の付け方の違いは見ない）。
 * Figma から書き出すと、つながりは画面ごとにまとまる。
 * 画面の中のボタンの並びは保たれるので、画面の順に並べ直し、同じ画面の中の順はそのままにして比べる。
 */
function shape(flow: Flow): unknown {
  const nameOf = (key: string | null): string | null => (key === null ? null : flow.screens.find((s) => s.key === key)?.name ?? key);
  const order = (key: string): number => flow.screens.findIndex((s) => s.key === key);
  const links = flow.links
    .map((l, index) => ({ l, index }))
    .sort((a, b) => order(a.l.from) - order(b.l.from) || a.index - b.index)
    .map(({ l }) => ({ from: nameOf(l.from), to: nameOf(l.to), label: displayLabel(l, flow), kind: l.kind }));
  return {
    screens: flow.screens.map((s) => s.name),
    starts: flow.starts.map(nameOf),
    links,
  };
}

beforeAll(installFakeFigma);
beforeEach(clearPage);

describe('Flow Sketch と flow-proto の往復', () => {
  it('flow-proto の見本がある', () => {
    expect(examples.length).toBeGreaterThan(0);
  });

  it.each(examples)('%s: Figma に作って書き出し、flow-proto で読むと同じ流れになる', async (file) => {
    const md = readFileSync(join(examplesDir, file), 'utf8');
    const original = parseSpec(md);

    // .flow.md をそのまま貼っても、流れのコードブロックだけを読む
    const generated = await send({ type: 'generate', text: md, preset: 'mobile' });
    expect(generated).toMatchObject({
      type: 'generated',
      screens: original.flow.screens.length,
      links: original.flow.links.length,
      issues: [],
    });
    expect(page.children.map((f) => f.name)).toEqual(original.flow.screens.map((s) => s.name));

    const exported = await send({ type: 'export' });
    if (exported.type !== 'exported') {
      throw new Error(`書き出せなかった: ${JSON.stringify(exported)}`);
    }
    expect(exported.notes).toEqual([]);

    const skeleton = skeletonFromFlow(exported.text, original.title);
    if (!skeleton.ok) {
      throw new Error(skeleton.message);
    }
    const back = parseSpec(skeleton.markdown);
    expect(shape(back.flow)).toEqual(shape(original.flow));
    expect(checkSpec(back).filter((f) => f.level === 'error')).toEqual([]);
  });
});
