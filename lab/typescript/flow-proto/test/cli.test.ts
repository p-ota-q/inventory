import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { runCli } from '../src/cli.ts';
import { example, specText } from './helpers.ts';

let dir: string;
let out: string;
let err: string;
const io = {
  stdout: (t: string) => {
    out += t;
  },
  stderr: (t: string) => {
    err += t;
  },
};
const run = (...args: string[]) => runCli(args, io);

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'flow-proto-'));
  out = '';
  err = '';
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('runCli', () => {
  it('build は同じ場所に .html を作る', () => {
    const file = join(dir, 'lending.flow.md');
    writeFileSync(file, example());
    expect(run('build', file)).toBe(0);
    const html = readFileSync(join(dir, 'lending.html'), 'utf8');
    expect(html).toContain('<title>備品の貸し出し（たたき台）</title>');
    expect(out).toContain('（画面 5・つながり 9）');
  });

  it('build の -o と --frame', () => {
    const file = join(dir, 'a.md');
    writeFileSync(file, example());
    expect(run('build', file, '-o', join(dir, 'x.html'), '--frame', 'phone')).toBe(0);
    expect(readFileSync(join(dir, 'x.html'), 'utf8')).toContain('fp-frame-phone');
    expect(run('build', file, '--frame', 'tablet')).toBe(2);
    expect(err).toContain('--frame は phone か wide です');
  });

  it('build はエラーがあれば作らない。注意は出して作る', () => {
    const bad = join(dir, 'bad.flow.md');
    writeFileSync(bad, '# x\n');
    expect(run('build', bad)).toBe(1);
    expect(existsSync(join(dir, 'bad.html'))).toBe(false);
    expect(err).toContain('エラーがあるので作りませんでした');

    const warn = join(dir, 'warn.flow.md');
    writeFileSync(warn, specText('A --> B'));
    expect(run('build', warn)).toBe(0);
    expect(err).toContain('注意: 開始（[*] --> 画面）がない');
  });

  it('check の終了コード（--strict なら注意でも失敗）', () => {
    const ok = join(dir, 'ok.flow.md');
    writeFileSync(ok, example());
    expect(run('check', ok)).toBe(0);
    expect(out).toContain('問題は見つかりませんでした');

    const warn = join(dir, 'warn.flow.md');
    writeFileSync(warn, specText('A --> B', '## A\n## B\n'));
    expect(run('check', warn)).toBe(0);
    expect(run('check', warn, '--strict')).toBe(1);
    expect(out).toContain('エラー 0・注意 1・情報 1');

    const bad = join(dir, 'bad.flow.md');
    writeFileSync(bad, '# x\n');
    expect(run('check', bad)).toBe(1);
  });

  it('scenarios は画面かファイルに出す', () => {
    const file = join(dir, 'a.flow.md');
    writeFileSync(file, example());
    expect(run('scenarios', file)).toBe(0);
    expect(out).toContain('- Then: 「詳細」が開く');
    expect(run('scenarios', file, '-o', join(dir, 's.md'))).toBe(0);
    expect(readFileSync(join(dir, 's.md'), 'utf8')).toContain('Given');
  });

  it('init は見本を置き、あれば上書きしない', () => {
    const file = join(dir, 'new.flow.md');
    expect(run('init', file)).toBe(0);
    expect(readFileSync(file, 'utf8')).toBe(example());
    expect(run('init', file)).toBe(1);
    expect(err).toContain('上書きしません');
  });

  it('init --from は流れの文字からたたき台を作り、そのまま build できる', () => {
    const flow = join(dir, 'figma.txt');
    writeFileSync(flow, '%% figma-flow-sketch\n[*] --> 一覧\n一覧 --> 詳細: 開く\n詳細 --> [back]\n');
    const file = join(dir, 'from.flow.md');
    expect(run('init', file, '--from', flow, '--title', '貸し出し')).toBe(0);
    expect(out).toContain('画面 2・つながり 2');
    const md = readFileSync(file, 'utf8');
    expect(md).toContain('# 貸し出し\n');
    expect(md).toContain('## 一覧\n\n(開く)\n');
    expect(run('check', file, '--strict')).toBe(0);
    expect(run('build', file)).toBe(0);
    expect(existsSync(join(dir, 'from.html'))).toBe(true);
  });

  it('init --from は読めない行があれば作らない', () => {
    const flow = join(dir, 'bad.txt');
    writeFileSync(flow, '[*] --> A\nA -->\n');
    const file = join(dir, 'bad.flow.md');
    expect(run('init', file, '--from', flow)).toBe(1);
    expect(err).toContain(`${flow}:2: エラー: 矢印の後に画面の名前がありません`);
    expect(existsSync(file)).toBe(false);
    expect(run('init', file, '--from', join(dir, 'none.txt'))).toBe(1);
  });

  it('使い方の間違い', () => {
    expect(run()).toBe(2);
    expect(run('--help')).toBe(0);
    expect(run('publish', 'a')).toBe(2);
    expect(run('build')).toBe(2);
    expect(run('build', join(dir, 'none.md'))).toBe(1);
    expect(run('build', 'a', '--nope')).toBe(2);
  });
});
