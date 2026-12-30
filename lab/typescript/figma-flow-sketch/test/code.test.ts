// code.ts（Figma とのやりとり）を、Figma の API の小さな偽物（fake-figma.ts）の上で動かす。
// 本物の Figma の動きは確かめられないので、作る → 書き出すで元の流れに戻るかだけを見る。

import { beforeAll, describe, expect, it } from 'vitest';
import { parseFlow } from '../src/flow';
import { installFakeFigma, page, send } from './fake-figma';

beforeAll(installFakeFigma);

describe('code.ts', () => {
  const source = `
[*] --> 一覧
一覧 --> 詳細: 行をタップ
詳細 -.-> 確認: 削除
確認 --> 一覧: 削除する
確認 --> [back]
`;

  it('画面とつながりを作り、書き出すと同じ流れに戻る', async () => {
    const generated = await send({ type: 'generate', text: source, preset: 'mobile' });
    expect(generated).toMatchObject({ type: 'generated', screens: 3, links: 4, issues: [] });

    const frames = page.children;
    expect(frames.map((f) => f.name)).toEqual(['一覧', '詳細', '確認']);
    expect(frames[0]).toMatchObject({ width: 375, height: 812 });
    // 重ねて開くだけの画面は小さめ
    expect(frames[2].height).toBeLessThan(812);
    expect(page.flowStartingPoints).toEqual([{ nodeId: frames[0].id, name: '一覧から' }]);

    const exported = await send({ type: 'export' });
    if (exported.type !== 'exported') {
      throw new Error(`書き出せなかった: ${JSON.stringify(exported)}`);
    }
    const back = parseFlow(exported.text).flow;
    const original = parseFlow(source).flow;
    expect(back.starts).toEqual(original.starts);
    expect(back.screens.map((s) => s.name)).toEqual(original.screens.map((s) => s.name));
    // 文言が空だったつながりは、作るときに決めた文言（「戻る」）になる
    expect(back.links).toEqual(original.links.map((l) => (l.label === '' ? { ...l, label: '戻る' } : l)));
    expect(exported.notes).toEqual([]);
  });

  it('2 回目は、今の中身の右に作り、開始点を足す', async () => {
    const before = page.children.length;
    const right = Math.max(...page.children.map((n) => n.x + n.width));
    await send({ type: 'generate', text: 'A --> B', preset: 'desktop' });
    const added = page.children.slice(before);
    expect(added.map((f) => f.name)).toEqual(['A', 'B']);
    expect(Math.min(...added.map((f) => f.x))).toBeGreaterThan(right);
    expect(page.flowStartingPoints).toHaveLength(2);
  });

  it('画面が読めなければ作らずに知らせる', async () => {
    const before = page.children.length;
    const result = await send({ type: 'generate', text: '[*] -->', preset: 'mobile' });
    expect(result.type).toBe('error');
    expect(page.children.length).toBe(before);
  });
});
