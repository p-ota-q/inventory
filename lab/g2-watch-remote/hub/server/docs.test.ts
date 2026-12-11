import { describe, expect, it } from 'vitest';
import { DocsService } from './docs.ts';

const SITE = 'https://example.github.io/repo/docs/';

/** Starlight の一番上のページ（形だけ写したもの） */
const TOP = `<!doctype html><html><head><title>トップ | テストのドキュメント</title>
<meta property="og:site_name" content="テストのドキュメント"></head><body>
<nav class="sidebar"><ul class="top-level">
  <li><a href="/repo/docs/" aria-current="page"><span>トップ</span></a></li>
  <li><details><summary><span class="group-label"><span class="large">技術メモ</span></span></summary><ul>
    <li><a href="/repo/docs/notes/"><span>概要</span></a></li>
    <li><details><summary><span class="group-label"><span>AWS</span></span></summary><ul>
      <li><a href="/repo/docs/notes/aws/認証/"><span>認証の選び方</span></a></li>
    </ul></details></li>
    <li><details><summary><span class="group-label"><span>空のまとまり</span></span></summary><ul></ul></details></li>
  </ul></details></li>
</ul></nav>
<main><div class="sl-markdown-content">
  <p>はじめに。<a href="/repo/docs/notes/">見出しより前のリンクは使わない</a></p>
  <div class="sl-heading-wrapper level-h2"><h2 id="a">やりたいことから探す</h2><a class="sl-anchor-link" href="#a"><span class="sr-only">Section titled</span></a></div>
  <div class="sl-heading-wrapper level-h3"><h3 id="b">ログインを付けたい</h3></div>
  <ul><li><a href="/repo/docs/notes/aws/%E8%AA%8D%E8%A8%BC/">認証の選び方</a>・<a href="https://example.com/">外のサイト</a></li>
  <li><a href="/repo/docs/notes/aws/認証/#手順">同じページ</a></li><li><a href="/repo/docs/notes/aws/image.png">画像</a></li></ul>
  <div class="sl-heading-wrapper level-h3"><h3 id="c">リンクのない小見出し</h3></div>
  <div class="sl-heading-wrapper level-h2"><h2 id="d">最近の更新</h2></div>
  <ul><li><a href="/repo/docs/notes/">概要</a>（12/12）</li></ul>
  <div class="sl-heading-wrapper level-h2"><h2 id="e">リンクのない見出し</h2></div><p>文だけ</p>
</div></main></body></html>`;

const PAGE = `<!doctype html><html><body><nav class="sidebar"><ul class="top-level"><li><a href="/repo/docs/">トップ</a></li></ul></nav>
<main><h1 id="_top">認証の選び方</h1><div class="sl-markdown-content">
  <div class="sl-heading-wrapper level-h2"><h2 id="x">まとめ</h2><a class="sl-anchor-link" href="#x"><span class="sr-only">Section titled “まとめ”</span></a></div>
  <p>BFF を使う。</p>
  <div class="expressive-code"><figure class="frame"><figcaption class="header"><span class="title"></span><span class="sr-only">ターミナルウィンドウ</span></figcaption>
  <pre data-language="sh"><code><div class="ec-line"><div class="code">npm test</div></div></code></pre>
  <div class="copy"><button title="コピー"></button></div></figure></div>
</div></main></body></html>`;

function service(pages: Record<string, string>, requested: string[] = []): DocsService {
  const fetchFn: typeof fetch = async (input) => {
    const url = String(input);
    requested.push(url);
    const html = pages[decodeURI(url)];
    if (html === undefined) return new Response('not found', { status: 404 });
    return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
  };
  return new DocsService(fetchFn, SITE);
}

describe('DocsService', () => {
  it('一番上のページの見出しごとのリンクと、サイドバーの木を読む（サイトの外・画像・見出しより前は除く）', async () => {
    const index = await service({ [SITE]: TOP }).index();
    expect(index.title).toBe('テストのドキュメント');
    expect(index.sections).toEqual([
      {
        title: 'やりたいことから探す',
        links: [],
        groups: [{ title: 'ログインを付けたい', links: [{ title: '認証の選び方', path: '/repo/docs/notes/aws/認証/' }] }],
      },
      { title: '最近の更新', links: [{ title: '概要', path: '/repo/docs/notes/' }], groups: [] },
    ]);
    expect(index.tree).toEqual([
      { title: 'トップ', path: '/repo/docs/' },
      {
        title: '技術メモ',
        children: [
          { title: '概要', path: '/repo/docs/notes/' },
          { title: 'AWS', children: [{ title: '認証の選び方', path: '/repo/docs/notes/aws/認証/' }] },
        ],
      },
    ]);
  });

  it('ページの本文だけを文にする（見出しのリンクの印・読み上げ用の文・コピーのボタンは出さない）', async () => {
    const requested: string[] = [];
    const page = await service({ [`${SITE}notes/aws/認証/`]: PAGE }, requested).page('/repo/docs/notes/aws/認証/');
    expect(page).toEqual({
      title: '認証の選び方',
      path: '/repo/docs/notes/aws/認証/',
      url: 'https://example.github.io/repo/docs/notes/aws/%E8%AA%8D%E8%A8%BC/',
      text: '■ まとめ\nBFF を使う。\nnpm test',
    });
    expect(requested).toEqual(['https://example.github.io/repo/docs/notes/aws/%E8%AA%8D%E8%A8%BC/']);
  });

  it('サイトの外・上の階層・ページでないものは読まない', async () => {
    const docs = service({});
    for (const path of ['https://example.com/', '//example.com/repo/docs/', '/repo/other/', '/repo/docs/../x/', '/repo/docs/a.png', '', null]) {
      expect(() => docs.checkPath(path)).toThrow();
    }
    expect(docs.checkPath('/repo/docs/notes/').href).toBe(`${SITE}notes/`);
  });
});
