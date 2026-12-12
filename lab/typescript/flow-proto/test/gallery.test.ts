import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { runCli } from '../src/cli.ts';
import { readEntries, renderGalleryIndex } from '../src/gallery.ts';
import { example, specText } from './helpers.ts';

let dir: string;
let outDir: string;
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
  dir = mkdtempSync(join(tmpdir(), 'flow-proto-gallery-'));
  outDir = join(dir, 'out');
  out = '';
  err = '';
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  delete process.env.SITE_STRICT;
});

describe('gallery', () => {
  it('見本ごとに PC の幅とスマホの枠の HTML を作り、一覧を作る', () => {
    writeFileSync(join(dir, 'lending.flow.md'), example());
    writeFileSync(join(dir, 'b-flow.flow.md'), specText('[*] --> A\nA --> B: 次へ', '## A\n\n(次へ)\n\n## B\n\n終わり。'));
    writeFileSync(join(dir, 'memo.md'), '# 見本ではない');
    expect(run('gallery', dir, '-o', outDir, '--source-base', 'https://example.com/src/', '--home', '../')).toBe(0);
    expect(readdirSync(outDir).sort()).toEqual([
      'b-flow.html',
      'b-flow.phone.html',
      'index.html',
      'lending.html',
      'lending.phone.html',
    ]);
    expect(readFileSync(join(outDir, 'lending.phone.html'), 'utf8')).toContain('<body class="fp-frame-phone">');
    expect(readFileSync(join(outDir, 'lending.html'), 'utf8')).toContain('<body class="fp-frame-wide">');
    const index = readFileSync(join(outDir, 'index.html'), 'utf8');
    expect(index).toContain('備品の貸し出し（たたき台）');
    expect(index).toContain('href="lending.phone.html"');
    expect(index).toContain('href="https://example.com/src/lending.flow.md"');
    expect(index).toContain('href="../"');
    expect(index).toContain('未決 3');
    expect(out).toContain('見本 2 件');
  });

  it('一覧のページはスクリプトを持たず、CSP のハッシュがスタイルに合う', () => {
    writeFileSync(join(dir, 'lending.flow.md'), example());
    const html = renderGalleryIndex(readEntries(dir));
    expect(html).not.toContain('<script');
    const css = /<style>([\s\S]*?)<\/style>/.exec(html)?.[1] ?? '';
    const hash = createHash('sha256').update(css, 'utf8').digest('base64');
    expect(html).toContain(`style-src 'sha256-${hash}'`);
    expect(html).toContain("default-src 'none'");
  });

  it('見本の名前や中身は HTML として埋め込まれない', () => {
    writeFileSync(join(dir, 'x.flow.md'), `# <script>alert(1)</script>\n\n説明 <i>\n\n\`\`\`flow\n[*] --> A\n\`\`\`\n\n## A\n`);
    const html = renderGalleryIndex(readEntries(dir));
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('説明 &lt;i&gt;');
  });

  it('URL に使えない名前のファイルがあれば作らない', () => {
    writeFileSync(join(dir, '貸し出し.flow.md'), example());
    expect(run('gallery', dir, '-o', outDir)).toBe(1);
    expect(err).toContain('半角英小文字');
  });

  it('エラーのある見本があれば作らない', () => {
    writeFileSync(join(dir, 'bad.flow.md'), '# 流れがない\n\n## A\n');
    expect(run('gallery', dir, '-o', outDir)).toBe(1);
    expect(err).toContain('一覧を作りませんでした');
  });

  it('--strict か SITE_STRICT=1 なら、注意だけでも作らない', () => {
    // B にはどこからも行けない（たどり着けない画面は注意）
    writeFileSync(join(dir, 'warn.flow.md'), specText('[*] --> A\nB --> A: 戻る', '## A\n\n## B\n'));
    expect(run('gallery', dir, '-o', outDir)).toBe(0);
    expect(run('gallery', dir, '-o', outDir, '--strict')).toBe(1);
    process.env.SITE_STRICT = '1';
    expect(run('gallery', dir, '-o', outDir)).toBe(1);
  });

  it('フォルダーか出力先がなければ使い方を出す', () => {
    expect(run('gallery', dir)).toBe(2);
    expect(err).toContain('-o');
  });

  it('.flow.md が 1 つもなければ失敗にする', () => {
    expect(run('gallery', dir, '-o', outDir)).toBe(1);
    expect(err).toContain('.flow.md がありません');
  });
});
