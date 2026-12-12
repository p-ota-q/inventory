import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { escapeHtml, renderHtml } from '../src/render.ts';
import { parseSpec } from '../src/spec.ts';
import { example, specText } from './helpers.ts';

const sha = (text: string) => createHash('sha256').update(text, 'utf8').digest('base64');

describe('renderHtml', () => {
  const html = renderHtml(parseSpec(example()));

  it('CSP のハッシュが、埋め込んだスタイルとスクリプトに合う', () => {
    const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html)?.[1] ?? '';
    const style = /<style>([\s\S]*?)<\/style>/.exec(html)?.[1] ?? '';
    const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain(`style-src 'sha256-${sha(style)}'`);
    expect(csp).toContain(`script-src 'sha256-${sha(script)}'`);
    // 実行されるスクリプトは 1 つだけ（データは type="application/json"）
    expect(html.match(/<script>/g)).toHaveLength(1);
    // 要素に直接書いたスタイルやイベントは使わない（CSP で止まるため）
    expect(html).not.toMatch(/\sstyle="/);
    expect(html).not.toMatch(/\son[a-z]+="/);
  });

  it('外部への読み込みやリンクを含まない', () => {
    expect(html).not.toMatch(/https?:\/\//);
    expect(html).not.toMatch(/<(link|img|iframe|a)\b/);
  });

  it('最初の画面だけを表示し、ほかは隠す', () => {
    expect(html).toContain('<section class="fp-screen" id="fp-s0" aria-labelledby="fp-s0-t">');
    expect(html).toContain('<section class="fp-screen" id="fp-s1" aria-labelledby="fp-s1-t" hidden>');
  });

  it('(ボタン) の位置につながりのボタンを置き、残りは下にまとめる', () => {
    const list = /<section class="fp-screen" id="fp-s0"[\s\S]*?<\/section>/.exec(html)?.[0] ?? '';
    expect(list).toContain('<p class="fp-inline-link"><button type="button" class="fp-btn fp-link" data-fp-link="0" data-to="詳細">行を選ぶ</button></p>');
    expect(list).toContain('<div class="fp-links">\n<button type="button" class="fp-btn fp-link fp-link-overlay" data-fp-link="1" data-to="絞り込み">絞り込む</button>\n</div>');
    // 絞り込みの画面の (絞り込む) は、戻るのつながりに当てる
    const filter = /<section class="fp-screen" id="fp-s2"[\s\S]*?<\/section>/.exec(html)?.[0] ?? '';
    expect(filter).toContain('fp-link-back" data-fp-link="2" data-to="前の画面">絞り込む</button>');
    expect(filter).not.toContain('data-fp-dummy');
  });

  it('つながらないボタンは、つながっていない印をつける', () => {
    const out = renderHtml(parseSpec(specText('[*] --> A', '## A\n(保存)\n')));
    expect(out).toContain('<button type="button" class="fp-btn fp-dummy" data-fp-dummy>保存</button>');
  });

  it('画面の名前や中身の文字は、HTML としてではなく文字として出す', () => {
    const out = renderHtml(
      parseSpec(specText('[*] --> "<script>alert(1)</script>"', '## <script>alert(1)</script>\n<img src=x onerror=alert(1)>\n')),
    );
    expect(out).not.toContain('<script>alert(1)');
    expect(out).not.toContain('<img src=x');
    expect(out).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    // データの JSON の中でも < を逃がす
    const json = /<script type="application\/json" id="fp-data">([\s\S]*?)<\/script>/.exec(out)?.[1] ?? '';
    expect(json).not.toContain('<');
    expect(JSON.parse(json).names).toEqual(['<script>alert(1)</script>']);
  });

  it('同じ入力からは同じ HTML を作る（差分が読める）', () => {
    expect(renderHtml(parseSpec(example()))).toBe(html);
  });

  it('枠の指定で、body のクラスが変わる', () => {
    expect(renderHtml(parseSpec(example()), { frame: 'phone' })).toContain('<body class="fp-frame-phone">');
    expect(html).toContain('<body class="fp-frame-wide">');
  });

  it('未決の数を画面の一覧に出す', () => {
    expect(html).toContain('<button type="button" data-fp-jump="0">一覧 <span class="fp-count">未決 1</span></button>');
    expect(html).toContain('<h2>全体のメモ</h2>');
  });
});

describe('escapeHtml', () => {
  it('5 つの文字を逃がす', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  });
});
