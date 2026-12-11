import { JSDOM } from 'jsdom';
import { fetchText, TtlCache, type FetchFn } from './fetch-text.ts';
import { ApiError } from './http.ts';
import { htmlToText } from './news.ts';

/**
 * 自分のドキュメントサイト（inventory の GitHub Pages。Astro Starlight）を読む。
 *
 * - 目次: 一番上のページの見出し（「やりたいことから探す」「最近の更新」など）ごとのリンクと、
 *   サイドバー（全部のページを分野ごとに並べたもの）
 * - ページ: 本文（`.sl-markdown-content`）だけを、段落ごとの文にする
 *
 * 読むのは、このサイトの中のページだけ（PC が勝手なページを読みに行かないように）。
 */

/** 読むサイト。`G2_DOCS_URL` で変えられる（末尾は `/`） */
export const DEFAULT_DOCS_URL = 'https://p-ota-q.github.io/inventory/docs/';

export interface DocLink {
  title: string;
  /** サイトの中の道（例: `/inventory/docs/notes/aws/`） */
  path: string;
}

export interface DocGroup {
  title: string;
  links: DocLink[];
}

/** 一番上のページの、大きい見出し（h2）1 つ分 */
export interface DocSection {
  title: string;
  /** 見出しのすぐ下のリンク */
  links: DocLink[];
  /** 小さい見出し（h3）ごとのリンク */
  groups: DocGroup[];
}

/** サイドバーの 1 項目（ページか、ページのまとまり） */
export type DocTreeNode = { title: string; path: string } | { title: string; children: DocTreeNode[] };

export interface DocsIndex {
  title: string;
  sections: DocSection[];
  tree: DocTreeNode[];
}

export interface DocsPage {
  title: string;
  path: string;
  url: string;
  text: string;
}

const text = (node: Element | null | undefined) => (node?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** 本文から、G2 で読むのに要らないもの（見出しのリンクの印・読み上げ用の文・コピーのボタン）を外す */
function stripChrome(root: Element): void {
  for (const element of Array.from(root.querySelectorAll('.sl-anchor-link, .sr-only, .copy, script, style, link'))) element.remove();
}

export class DocsService {
  private readonly base: URL;
  private readonly indexCache = new TtlCache<DocsIndex>(10 * 60_000, 2);
  private readonly pages = new TtlCache<DocsPage>(30 * 60_000, 100);

  constructor(
    private readonly fetchFn: FetchFn = fetch,
    siteUrl: string = process.env.G2_DOCS_URL || DEFAULT_DOCS_URL,
  ) {
    this.base = new URL(siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`);
  }

  /** リンク先が、このサイトの中のページなら、その道（`#` から後ろは除く）。外なら null */
  private linkPath(href: string | null, from: string): string | null {
    if (!href || href.startsWith('#')) return null;
    let url: URL;
    try {
      url = new URL(href, from);
    } catch {
      return null;
    }
    if (url.origin !== this.base.origin || !url.pathname.startsWith(this.base.pathname)) return null;
    // 画像・ファイルへのリンクは読まない（ページの道は `/` で終わる）
    if (!url.pathname.endsWith('/')) return null;
    return decodeURIComponent(url.pathname);
  }

  /** サイドバー（`<ul>` の入れ子）を、ページとまとまりの木にする */
  private sidebarTree(list: Element, from: string): DocTreeNode[] {
    const nodes: DocTreeNode[] = [];
    for (const item of Array.from(list.children)) {
      if (item.tagName !== 'LI') continue;
      const link = Array.from(item.children).find((child) => child.tagName === 'A');
      const details = Array.from(item.children).find((child) => child.tagName === 'DETAILS');
      if (link) {
        const path = this.linkPath(link.getAttribute('href'), from);
        if (path) nodes.push({ title: text(link), path });
      } else if (details) {
        const summary = details.querySelector('summary');
        const inner = Array.from(details.children).find((child) => child.tagName === 'UL');
        const children = inner ? this.sidebarTree(inner, from) : [];
        if (children.length > 0) nodes.push({ title: text(summary?.querySelector('.group-label') ?? summary), children });
      }
    }
    return nodes;
  }

  /** 一番上のページの本文から、見出しごとのリンクを集める（最初の大きい見出しより前のリンクは使わない） */
  private sections(content: Element, from: string): DocSection[] {
    const sections: DocSection[] = [];
    let group: DocGroup | null = null;
    for (const element of Array.from(content.querySelectorAll('h2, h3, a[href]'))) {
      if (element.tagName === 'H2') {
        sections.push({ title: text(element), links: [], groups: [] });
        group = null;
        continue;
      }
      const section = sections[sections.length - 1];
      if (!section) continue;
      if (element.tagName === 'H3') {
        group = { title: text(element), links: [] };
        section.groups.push(group);
        continue;
      }
      if (element.closest('.sl-anchor-link')) continue;
      const path = this.linkPath(element.getAttribute('href'), from);
      const title = text(element);
      if (!path || !title) continue;
      const links = group ? group.links : section.links;
      if (!links.some((link) => link.path === path)) links.push({ title, path });
    }
    // リンクのない見出しは、G2 では開いても何もないので出さない
    return sections
      .map((section) => ({ ...section, groups: section.groups.filter((g) => g.links.length > 0) }))
      .filter((section) => section.links.length > 0 || section.groups.length > 0);
  }

  index(): Promise<DocsIndex> {
    return this.indexCache.get('index', async () => {
      const page = await fetchText(this.base.href, this.fetchFn);
      const dom = new JSDOM(page.text, { url: page.url });
      try {
        const document = dom.window.document;
        const siteName = document.querySelector('meta[property="og:site_name"]')?.getAttribute('content');
        const sidebar = document.querySelector('nav.sidebar ul.top-level');
        const content = document.querySelector('.sl-markdown-content');
        if (!sidebar && !content) throw new ApiError(502, 'ドキュメントサイトの形が変わりました（目次が見つからない）');
        return {
          title: siteName?.trim() || 'ドキュメント',
          sections: content ? this.sections(content, page.url) : [],
          tree: sidebar ? this.sidebarTree(sidebar, page.url) : [],
        };
      } finally {
        dom.window.close();
      }
    });
  }

  /** サイトの中の道を確かめ、読むページの URL にする */
  checkPath(path: string | null): URL {
    const value = (path ?? '').trim();
    if (!value.startsWith('/') || value.length > 500 || value.split('/').some((part) => part === '..' || part === '.')) {
      throw new ApiError(400, 'path');
    }
    const url = new URL(value, this.base.origin);
    if (this.linkPath(url.href, this.base.href) === null) throw new ApiError(400, 'このサイトのページではありません');
    return url;
  }

  page(pathParam: string | null): Promise<DocsPage> {
    const url = this.checkPath(pathParam);
    const path = decodeURIComponent(url.pathname);
    return this.pages.get(path, async () => {
      const page = await fetchText(url.href, this.fetchFn);
      const dom = new JSDOM(page.text, { url: page.url });
      try {
        const document = dom.window.document;
        const content = document.querySelector('.sl-markdown-content');
        if (!content) throw new ApiError(502, '本文が見つかりません');
        stripChrome(content);
        const title = text(document.querySelector('h1#_top') ?? document.querySelector('h1')) || document.title;
        return { title, path, url: url.href, text: htmlToText(content) || '（本文がない）' };
      } finally {
        dom.window.close();
      }
    });
  }
}
