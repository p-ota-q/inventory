import { describe, expect, it } from 'vitest';
import { buildHtml, toDataUrl, toFileName } from '../src/html';
import type { Prototype } from '../src/prototype';

const assets = { script: 'run()', style: 'body{}', scriptHash: 'SCRIPT', styleHash: 'STYLE' };

describe('buildHtml', () => {
  const name = '</script><script>alert(1)</script>';
  const prototype: Prototype = {
    starts: [{ name, screenId: 's1' }],
    screens: [{ id: 's1', name, width: 1, height: 1, hotspots: [], timer: null, overlay: null }],
  };
  const html = buildHtml('<b>"題"', prototype, { s1: 'data:image/png;base64,AA==' }, assets);

  it('名前に HTML が入っていても、データの外に出ない', () => {
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('<title>&lt;b&gt;&quot;題&quot;</title>');
    const data = /id="data">([^<]*)<\/script>/.exec(html)?.[1] ?? '';
    expect(JSON.parse(data).prototype).toEqual(prototype);
  });

  it('CSP で、外の読み込みと知らないスクリプトを止める', () => {
    expect(html).toContain("default-src 'none'; img-src data:; style-src 'sha256-STYLE'; script-src 'sha256-SCRIPT'");
  });
});

describe('toDataUrl', () => {
  it('大きな画像も元に戻せる', () => {
    const bytes = Uint8Array.from({ length: 100_000 }, (_, i) => i % 256);
    const url = toDataUrl(bytes, 'JPG');
    expect(url.startsWith('data:image/jpeg;base64,')).toBe(true);
    expect(Buffer.from(url.split(',')[1], 'base64').equals(Buffer.from(bytes))).toBe(true);
  });
});

describe('toFileName', () => {
  it('使えない文字を置き換える', () => {
    expect(toFileName('予約/変更: v2')).toBe('予約-変更- v2.html');
    expect(toFileName('../')).toBe('prototype.html');
  });
});
