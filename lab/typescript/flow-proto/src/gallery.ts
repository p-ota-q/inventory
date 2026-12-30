// フォルダーの中の *.flow.md を全部 HTML にし、見本の一覧のページ（index.html）を作る。
// GitHub Pages の /inventory/flow-proto/ に置くために使う（site/pages.json の build）。
// 一覧のページも、プロトタイプと同じく外部と通信せず、スクリプトを持たない。

import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { checkSpec } from './check.ts';
import type { Finding } from './check.ts';
import { escapeHtml, renderHtml } from './render.ts';
import { parseSpec } from './spec.ts';
import type { Spec } from './spec.ts';

/** 出力するファイルの名前に使えるのは、半角英小文字・数字・ハイフンだけ（URL にそのまま使うため） */
const NAME_RE = /^[a-z0-9][a-z0-9-]*$/;

export interface GalleryEntry {
  /** ファイルの名前から .flow.md を除いたもの */
  name: string;
  /** 元のファイルの名前（例: lending.flow.md） */
  file: string;
  spec: Spec;
  findings: Finding[];
}

export interface GalleryOptions {
  /** 一覧のページの名前 */
  title?: string;
  /** 元の Markdown を見る URL の前半（末尾の / まで）。あれば「元の文字」のリンクを出す */
  sourceBase?: string;
  /** 戻り先（サイトのホームなど）の URL。あれば一覧の上にリンクを出す */
  homeHref?: string;
}

export interface GalleryResult {
  entries: GalleryEntry[];
  /** 書き出したファイルの名前（出力先からの相対） */
  files: string[];
}

/** フォルダーの *.flow.md を読む。名前の順に並べる */
export function readEntries(dir: string): GalleryEntry[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.flow.md'))
    .sort()
    .map((file) => {
      const name = file.slice(0, -'.flow.md'.length);
      if (!NAME_RE.test(name)) {
        throw new Error(`${file}: ファイルの名前は半角英小文字・数字・ハイフンにしてください（URL に使うため）`);
      }
      const spec = parseSpec(readFileSync(join(dir, file), 'utf8'));
      return { name, file, spec, findings: checkSpec(spec) };
    });
}

/** 見本の HTML（PC の幅とスマホの枠）と一覧のページを out に書き出す */
export function writeGallery(entries: GalleryEntry[], out: string, options: GalleryOptions = {}): GalleryResult {
  mkdirSync(out, { recursive: true });
  const files: string[] = [];
  for (const entry of entries) {
    for (const [suffix, frame] of [
      ['', 'wide'],
      ['.phone', 'phone'],
    ] as const) {
      const file = `${entry.name}${suffix}.html`;
      writeFileSync(join(out, file), renderHtml(entry.spec, { frame }), 'utf8');
      files.push(file);
    }
  }
  writeFileSync(join(out, 'index.html'), renderGalleryIndex(entries, options), 'utf8');
  files.push('index.html');
  return { entries, files };
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('base64');
}

function openCount(spec: Spec): number {
  const all = [...spec.notes, ...spec.sections.flatMap((s) => s.notes)];
  return all.filter((n) => n.kind === 'open').length;
}

export function renderGalleryIndex(entries: GalleryEntry[], options: GalleryOptions = {}): string {
  const title = options.title ?? 'flow-proto の見本';
  const cards = entries
    .map((entry) => {
      const { spec } = entry;
      const name = spec.title === '' ? entry.name : spec.title;
      const summary = spec.summary.length === 0 ? '' : `<p class="d">${escapeHtml(spec.summary.join(' '))}</p>`;
      const open = openCount(spec);
      const facts = [`<span>画面 ${spec.flow.screens.length}</span>`, `<span>つながり ${spec.flow.links.length}</span>`];
      if (open > 0) {
        facts.push(`<span class="open-notes">未決 ${open}</span>`);
      }
      const source =
        options.sourceBase === undefined
          ? ''
          : `<a class="src" href="${escapeHtml(options.sourceBase + entry.file)}">元の文字</a>`;
      return `<li class="card">
<h2>${escapeHtml(name)}</h2>
${summary}
<p class="facts">${facts.join('')}</p>
<p class="go"><a class="open" href="${escapeHtml(entry.name)}.phone.html">スマホの枠で開く</a><a class="open" href="${escapeHtml(entry.name)}.html">PC の幅で開く</a>${source}</p>
</li>`;
    })
    .join('\n');

  const home =
    options.homeHref === undefined ? '' : `<p class="home"><a href="${escapeHtml(options.homeHref)}">← ホームへ</a></p>`;
  const csp = ["default-src 'none'", `style-src 'sha256-${sha256(INDEX_CSS)}'`, "base-uri 'none'", "form-action 'none'"].join(
    '; ',
  );

  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex, nofollow">
<meta name="generator" content="flow-proto">
<title>${escapeHtml(title)}</title>
<style>${INDEX_CSS}</style>
</head>
<body>
<main>
${home}
<h1>${escapeHtml(title)}</h1>
<p>画面の流れを書いた Markdown から、flow-proto で作ったプロトタイプです。
ボタンで画面を移れます。中身はすべて架空のものです。</p>
<p>黄色いメモは「未決」（まだ決まっていないこと）です。左の案内（スマホでは上）から、好きな画面に飛べます。</p>
<ol class="cards">
${cards}
</ol>
</main>
</body>
</html>
`;
}

const INDEX_CSS = `
:root{--ink:#222;--sub:#666;--line:#bbb;--bg:#f4f4f2;--paper:#fff;--note:#fff6c8;
font-family:system-ui,-apple-system,"Hiragino Sans","Noto Sans JP","Yu Gothic UI",sans-serif;color:var(--ink);line-height:1.7}
*{box-sizing:border-box}
body{margin:0;background:var(--bg)}
main{max-width:760px;margin:0 auto;padding:20px 16px 40px}
h1{font-size:22px;margin:8px 0 12px}
p{margin:8px 0}
.home{font-size:14px}
a{color:var(--ink)}
.cards{list-style:none;margin:20px 0 0;padding:0;display:grid;gap:14px}
.card{background:var(--paper);border:2px solid var(--ink);border-radius:10px;padding:14px 16px}
.card h2{font-size:17px;margin:0 0 4px}
.d{color:var(--sub);font-size:14px}
.facts{display:flex;flex-wrap:wrap;gap:6px;font-size:12px}
.facts span{border:1px solid var(--line);border-radius:10px;padding:0 8px}
.facts .open-notes{background:var(--note)}
.go{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.open{display:inline-block;padding:8px 14px;border-radius:6px;border:1px solid var(--ink);text-decoration:none}
.open:first-child{background:var(--ink);color:#fff}
.src{align-self:center;font-size:13px;color:var(--sub)}
`;
