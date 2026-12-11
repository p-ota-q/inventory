import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { detectCharset } from './fetch-text.ts';
import { extractArticle, htmlToText, NewsService, parseFeed } from './news.ts';

const RDF = `<?xml version="1.0" encoding="UTF-8"?>
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns="http://purl.org/rss/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel rdf:about="https://b.hatena.ne.jp/hotentry/it"><title>はてなブックマーク - 人気エントリー - テクノロジー</title></channel>
  <item rdf:about="https://example.com/a">
    <title>記事 A &amp; B</title>
    <link>https://example.com/a</link>
    <description>要約 A</description>
    <dc:date>2026-12-11T09:00:00+09:00</dc:date>
  </item>
</rdf:RDF>`;

const RSS2 = `<?xml version="1.0"?><rss version="2.0"><channel><title>Zenn</title>
  <item><title><![CDATA[記事 B]]></title><link>https://zenn.dev/x/articles/b</link>
  <description><![CDATA[<p>要約 <b>B</b></p>]]></description><pubDate>Thu, 10 Dec 2026 12:00:00 GMT</pubDate></item>
  <item><title>記事 C</title><link>https://zenn.dev/x/articles/c</link></item>
</channel></rss>`;

const ATOM = `<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom"><title>Qiita</title>
  <entry><title>記事 D</title>
    <link rel="alternate" type="text/html" href="https://qiita.com/x/items/d"/>
    <published>2026-12-09T00:00:00+09:00</published><content type="html">&lt;p&gt;要約 D&lt;/p&gt;</content></entry>
</feed>`;

describe('parseFeed', () => {
  it('RSS 1.0（はてな）を読む', () => {
    expect(parseFeed(RDF)).toEqual([
      {
        title: '記事 A & B',
        url: 'https://example.com/a',
        publishedAt: Date.parse('2026-12-11T09:00:00+09:00'),
        summary: '要約 A',
        site: 'example.com',
      },
    ]);
  });

  it('RSS 2.0（Zenn）を読む。HTML の要約は文にする', () => {
    const items = parseFeed(RSS2);
    expect(items.map((item) => [item.title, item.summary, item.site])).toEqual([
      ['記事 B', '要約 B', 'zenn.dev'],
      ['記事 C', '', 'zenn.dev'],
    ]);
    expect(items[1].publishedAt).toBeNull();
  });

  it('Atom（Qiita・Publickey）を読む', () => {
    const [item] = parseFeed(ATOM);
    expect(item.url).toBe('https://qiita.com/x/items/d');
    expect(item.summary).toBe('要約 D');
  });
});

describe('htmlToText', () => {
  it('段落・見出し・箇条書き・コードを分ける', () => {
    const fragment = JSDOM.fragment(
      '<h2>はじめに</h2><p>一つ目の  段落。<a href="#">リンク</a>です。</p><ul><li>項目 1</li><li>項目 2</li></ul>' +
        '<pre><code>const a = 1;\n\tconst b = 2;\n</code></pre><p>行<br>分け</p><img src="x.png"><script>alert(1)</script>',
    );
    expect(htmlToText(fragment)).toBe(
      ['■ はじめに', '一つ目の 段落。リンクです。', '・項目 1', '・項目 2', 'const a = 1;\n  const b = 2;', '行\n分け'].join('\n'),
    );
  });


  it('表はセルを区切り、行ごとに分けたコード・Mermaid の図・画像の説明も読める', () => {
    const fragment = JSDOM.fragment(
      '<table><thead><tr><th>意味</th><th>操作</th></tr></thead><tbody><tr><td>決定</td><td>ピンチ</td></tr></tbody></table>' +
        '<pre data-language="sh"><code><div class="ec-line"><div class="code"><span>cd</span> android</div></div>' +
        '<div class="ec-line"><div class="code">\n</div></div><div class="ec-line"><div class="code">npm test</div></div></code></pre>' +
        '<pre class="mermaid">flowchart LR\n  A --> B</pre><p><img src="a.png" alt="メニュー"></p>',
    );
    expect(htmlToText(fragment)).toBe(
      ['意味 | 操作', '決定 | ピンチ', 'cd android\n\nnpm test', '【図（Mermaid）】\nflowchart LR\n  A --> B', '［画像: メニュー］'].join('\n'),
    );
  });
});

describe('extractArticle', () => {
  it('ページの本文だけを取り出す', () => {
    const body = Array.from({ length: 8 }, (_, i) => `<p>本文の段落 ${i + 1}。${'とても長い説明が続きます。'.repeat(8)}</p>`).join('');
    const html = `<html><head><title>記事のタイトル - サイト</title></head><body>
      <nav><a href="/">ホーム</a><a href="/about">このサイトについて</a></nav>
      <article><h1>記事のタイトル</h1>${body}</article>
      <footer>Copyright</footer></body></html>`;
    const article = extractArticle(html, 'https://example.com/post');
    expect(article?.text).toContain('本文の段落 1。');
    expect(article?.text).toContain('本文の段落 8。');
    expect(article?.text).not.toContain('このサイトについて');
  });
});

describe('detectCharset', () => {
  it('ヘッダー → HTML の宣言 → UTF-8 の順に決める', () => {
    const shiftJisPage = new TextEncoder().encode('<html><head><meta charset="Shift_JIS">');
    expect(detectCharset('text/html; charset=EUC-JP', shiftJisPage)).toBe('euc-jp');
    expect(detectCharset('text/html', shiftJisPage)).toBe('shift_jis');
    expect(detectCharset('', new TextEncoder().encode('<p>x</p>'))).toBe('utf-8');
  });
});

describe('NewsService', () => {
  const page = (body: string, type: string) =>
    new Response(body, { status: 200, headers: { 'Content-Type': type } });

  it('フィードに出てきた記事だけを読む。本文が読めなければ要約を出す', async () => {
    const requested: string[] = [];
    const service = new NewsService(async (input) => {
      const url = String(input);
      requested.push(url);
      if (url.includes('hatena')) return page(RDF, 'application/xml');
      return page('<html><body></body></html>', 'text/html');
    });

    await expect(service.article('https://example.com/a')).rejects.toThrow('フィードにない記事');
    const feed = await service.feed('hatena');
    expect(feed.items).toHaveLength(1);
    const article = await service.article('https://example.com/a');
    expect(article).toEqual({ title: '記事 A & B', site: 'example.com', url: 'https://example.com/a', text: '要約 A' });
    expect(requested).toEqual(['https://b.hatena.ne.jp/hotentry/it.rss', 'https://example.com/a']);
  });

  it('知らないフィードは 404', async () => {
    await expect(new NewsService(async () => page('', 'text/xml')).feed('nothing')).rejects.toMatchObject({ status: 404 });
  });
});
