import { describe, expect, it } from 'vitest';

import { checkSpec } from '../src/check.ts';
import { displayLabel } from '../src/flow.ts';
import type { Flow } from '../src/flow.ts';
import { skeletonFromFlow } from '../src/skeleton.ts';
import { parseSpec } from '../src/spec.ts';
import { example } from './helpers.ts';

/** 名前と、作るときの文言で比べられる形にする */
function shape(flow: Flow): unknown {
  const nameOf = (key: string | null): string | null => (key === null ? null : flow.screens.find((s) => s.key === key)?.name ?? key);
  return {
    screens: flow.screens.map((s) => s.name),
    starts: flow.starts.map(nameOf),
    links: flow.links.map((l) => ({ from: nameOf(l.from), to: nameOf(l.to), label: displayLabel(l, flow), kind: l.kind })),
  };
}

describe('skeletonFromFlow', () => {
  const exported = [
    '%% figma-flow-sketch',
    '[*] --> 一覧',
    '一覧 --> 詳細: 行を選ぶ',
    '一覧 -.-> 絞り込み',
    '詳細 --> [back]: 戻る',
    '',
  ].join('\n');

  it('画面ごとに見出しと、出ていくつながりのボタンを置く', () => {
    const result = skeletonFromFlow(exported, '備品の貸し出し');
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result).toMatchObject({ screens: 3, links: 3 });
    expect(result.markdown).toContain('# 備品の貸し出し\n');
    expect(result.markdown).toContain('```flow\n%% figma-flow-sketch\n[*] --> 一覧\n');
    expect(result.markdown).toContain('## 一覧\n\n(行を選ぶ)\n(絞り込みへ)\n');
    expect(result.markdown).toContain('## 詳細\n\n(戻る)\n');
    expect(result.markdown).toMatch(/## 絞り込み\n$/);
  });

  it('作ったたたき台は、調べてもエラーがなく、ボタンがすべてつながりに当たる', () => {
    const result = skeletonFromFlow(exported, 'テスト');
    if (!result.ok) {
      throw new Error(result.message);
    }
    const spec = parseSpec(result.markdown);
    expect(checkSpec(spec).filter((f) => f.level !== 'info')).toEqual([]);
    const buttons = spec.sections.flatMap((s) => s.blocks.filter((b) => b.type === 'button').map((b) => b.label));
    expect(buttons).toEqual(spec.flow.links.map((l) => displayLabel(l, spec.flow)));
  });

  it('.flow.md を渡すと、流れのコードブロックだけを使い、同じ流れになる', () => {
    const original = parseSpec(example());
    const result = skeletonFromFlow(example(), '写し');
    if (!result.ok) {
      throw new Error(result.message);
    }
    expect(shape(parseSpec(result.markdown).flow)).toEqual(shape(original.flow));
  });

  it('読めない行があれば作らず、元の文字での行の番号を返す', () => {
    const md = '# x\n\n```flow\n[*] --> A\nA -->\n```\n';
    expect(skeletonFromFlow(md, 'x')).toEqual({
      ok: false,
      issues: [{ line: 5, message: '矢印の後に画面の名前がありません' }],
      message: '流れに読めない行があります',
    });
  });

  it('画面がなければ作らない', () => {
    expect(skeletonFromFlow('%% だけ\n', 'x')).toMatchObject({ ok: false, message: '流れに画面が 1 つもありません' });
  });
});
