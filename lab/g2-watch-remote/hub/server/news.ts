import { Readability } from '@mozilla/readability';
import { XMLParser } from 'fast-xml-parser';
import { JSDOM } from 'jsdom';
import { fetchText, TtlCache, type FetchFn } from './fetch-text.ts';
import { ApiError } from './http.ts';

/**
 * ニュース（IT のブログ・ニュース）を読む。
 *
 * - フィード（RSS 1.0 / RSS 2.0 / Atom）から記事の一覧を作る
 * - 記事は、元のページを読み、本文だけを取り出す（Firefox のリーダー表示と同じ Readability を使う）
 */

export interface Feed {
  id: string;
  title: string;
  url: string;
}

/** 読むフィード（本人の希望: IT 関連のブログ） */
export const FEEDS: readonly Feed[] = [
  { id: 'hatena', title: 'はてブ IT 人気', url: 'https://b.hatena.ne.jp/hotentry/it.rss' },
  { id: 'zenn', title: 'Zenn トレンド', url: 'https://zenn.dev/feed' },
  { id: 'qiita', title: 'Qiita 人気', url: 'https://qiita.com/popular-items/feed' },
  { id: 'publickey', title: 'Publickey', url: 'https://www.publickey1.jp/atom.xml' },
];

export interface FeedItem {
  title: string;
  url: string;
  /** 公開日時（ミリ秒）。分からなければ null */
  publishedAt: number | null;
  /** フィードに入っている要約（記事が読めないときに出す） */
  summary: string;
  /** サイトのホスト名 */
  site: string;
}

export interface Article {
  title: string;
  site: string;
  url: string;
  /** 段落ごとに改行で区切った本文 */
  text: string;
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  htmlEntities: true,
  isArray: (name) => name === 'item' || name === 'entry' || name === 'link',
});

/** 文字か、`#text` を持つ形（属性付きの要素）から、文字を取り出す */
function textOf(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) return textOf(value[0]);
  if (value && typeof value === 'object' && '#text' in value) return textOf((value as Record<string, unknown>)['#text']);
  return '';
}

/** HTML の要約を、1 段落の文にする */
function plain(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function time(value: string): number | null {
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

/** Atom の link（属性 href・rel）から、記事のページを選ぶ */
function atomLink(links: unknown): string {
  if (!Array.isArray(links)) return textOf(links);
  const parsed = links.map((link) => link as Record<string, string>);
  const alternate = parsed.find((link) => !link['@_rel'] || link['@_rel'] === 'alternate');
  return (alternate ?? parsed[0])?.['@_href'] ?? '';
}

/** RSS 1.0（はてな）・RSS 2.0（Zenn）・Atom（Qiita・Publickey）を読む */
export function parseFeed(xml: string): FeedItem[] {
  const doc = parser.parse(xml) as Record<string, any>;
  let raw: Record<string, unknown>[] = [];
  let atom = false;
  if (doc.rss?.channel) raw = doc.rss.channel.item ?? [];
  else if (doc.RDF) raw = doc.RDF.item ?? [];
  else if (doc.feed) {
    raw = doc.feed.entry ?? [];
    atom = true;
  }
  return raw
    .map((item) => {
      const url = atom ? atomLink(item.link) : textOf(item.link);
      const summary = plain(textOf(item.description ?? item.summary ?? item.content ?? ''));
      const date = textOf(item.pubDate ?? item.date ?? item.published ?? item.updated ?? '');
      return {
        title: plain(textOf(item.title)),
        url,
        publishedAt: date ? time(date) : null,
        summary: summary.length > 400 ? `${summary.slice(0, 400)}…` : summary,
        site: hostOf(url),
      };
    })
    .filter((item) => item.title && /^https?:\/\//.test(item.url));
}

const BLOCK_TAGS = new Set([
  'P', 'DIV', 'SECTION', 'ARTICLE', 'UL', 'OL', 'LI', 'PRE', 'BLOCKQUOTE', 'TABLE', 'TR', 'FIGCAPTION',
  'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'DL', 'DT', 'DD', 'HR', 'FIGURE', 'HEADER', 'FOOTER', 'DETAILS', 'SUMMARY',
]);

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'IFRAME', 'VIDEO', 'AUDIO', 'BUTTON', 'FORM']);

/**
 * コード（pre）の文。1 行ずつ要素に分けて色を付けるもの（Astro の Expressive Code など）は、行ごとに改行で区切る。
 * Mermaid の図は、元の書き方のまま「【図】」を付けて出す
 */
function preText(element: Element): string {
  const lines = Array.from(element.querySelectorAll('.ec-line'));
  const code =
    lines.length > 0
      ? lines.map((line) => (line.textContent ?? '').replace(/\n$/, '')).join('\n')
      : (element.textContent ?? '').replace(/\n+$/, '');
  const text = code.replace(/\t/g, '  ');
  return element.classList.contains('mermaid') ? `【図（Mermaid）】\n${text}` : text;
}

/**
 * 本文の HTML を、段落ごとに改行で区切った文にする。
 * 見出しには「■」、箇条書きには「・」を付ける。コード（pre）は改行をそのまま残す。
 * 表は 1 行ずつ、セルを「 | 」で区切る。画像は説明（alt）があれば［画像: …］と出す
 */
export function htmlToText(root: Node): string {
  const paragraphs: string[] = [];
  let buffer = '';

  const flush = () => {
    const text = buffer.replace(/[ \t\r\f]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();
    // 中身のない見出し・箇条書き（印だけ）は出さない
    if (text && !/^[・■]\s*$/.test(text)) paragraphs.push(text);
    buffer = '';
  };

  const walk = (node: Node): void => {
    if (node.nodeType === 3) {
      buffer += (node.textContent ?? '').replace(/\s+/g, ' ');
      return;
    }
    // 文書・断片（Readability の結果）は、中身だけをたどる
    if (node.nodeType === 9 || node.nodeType === 11) {
      for (const child of Array.from(node.childNodes)) walk(child);
      return;
    }
    if (node.nodeType !== 1) return;
    const element = node as Element;
    const tag = element.tagName;
    if (SKIP_TAGS.has(tag)) return;
    if (tag === 'BR') {
      buffer += '\n';
      return;
    }
    if (tag === 'IMG') {
      const alt = element.getAttribute('alt')?.trim();
      if (alt) buffer += `［画像: ${alt}］`;
      return;
    }
    if (tag === 'PRE') {
      flush();
      const code = preText(element);
      if (code.trim()) paragraphs.push(code);
      return;
    }
    if ((tag === 'TD' || tag === 'TH') && buffer.trim()) buffer += ' | ';
    const block = BLOCK_TAGS.has(tag);
    if (block) {
      flush();
      if (/^H[1-6]$/.test(tag)) buffer += '■ ';
      if (tag === 'LI') buffer += '・';
    }
    for (const child of Array.from(element.childNodes)) walk(child);
    if (block) flush();
  };

  walk(root);
  flush();
  return paragraphs.join('\n');
}

/** 記事のページ（HTML）から本文を取り出す。取り出せなければ null */
export function extractArticle(html: string, url: string): Omit<Article, 'url' | 'site'> | null {
  const dom = new JSDOM(html, { url });
  try {
    const parsed = new Readability(dom.window.document).parse();
    if (!parsed?.content) return null;
    const fragment = JSDOM.fragment(parsed.content);
    const text = htmlToText(fragment);
    if (!text) return null;
    return { title: (parsed.title ?? '').trim(), text };
  } finally {
    dom.window.close();
  }
}

export class NewsService {
  private readonly feeds = new TtlCache<FeedItem[]>(10 * 60_000, 20);
  private readonly articles = new TtlCache<Article>(60 * 60_000, 100);
  /** フィードに出てきた記事（URL → 要約）。PC が勝手なページを読みに行かないよう、ここにあるものだけを読む */
  private readonly known = new Map<string, FeedItem>();

  constructor(private readonly fetchFn: FetchFn = fetch) {}

  list(): { feeds: { id: string; title: string }[] } {
    return { feeds: FEEDS.map(({ id, title }) => ({ id, title })) };
  }

  async feed(id: string): Promise<{ title: string; items: FeedItem[] }> {
    const feed = FEEDS.find((candidate) => candidate.id === id);
    if (!feed) throw new ApiError(404, 'feed');
    const items = await this.feeds.get(id, async () => parseFeed((await fetchText(feed.url, this.fetchFn)).text));
    for (const item of items) this.known.set(item.url, item);
    while (this.known.size > 2000) {
      const oldest = this.known.keys().next().value;
      if (oldest === undefined) break;
      this.known.delete(oldest);
    }
    return { title: feed.title, items: items.slice(0, 40) };
  }

  async article(url: string): Promise<Article> {
    const item = this.known.get(url);
    if (!item) throw new ApiError(404, 'フィードにない記事は読みません（一覧を開き直してください）');
    return this.articles.get(url, async () => {
      try {
        const page = await fetchText(url, this.fetchFn);
        const extracted = /html/i.test(page.contentType) ? extractArticle(page.text, page.url) : null;
        if (extracted) return { title: extracted.title || item.title, site: item.site, url, text: extracted.text };
      } catch {
        // 本文が読めなければ、フィードの要約を出す
      }
      return { title: item.title, site: item.site, url, text: item.summary || '（本文を読めませんでした）' };
    });
  }
}
