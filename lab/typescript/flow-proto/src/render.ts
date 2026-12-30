// 読んだ Markdown から、1 つで動く HTML（外部と通信しない）を作る。

import { createHash } from 'node:crypto';

import { flowProtoMain } from './client.ts';
import type { ClientData } from './client.ts';
import { displayLabel } from './flow.ts';
import type { FlowLink } from './flow.ts';
import { effectiveStarts } from './graph.ts';
import { sectionFor } from './spec.ts';
import type { Block, Note, Spec } from './spec.ts';

/** phone: スマホの幅の枠に入れる、wide: PC の幅で見せる */
export type Frame = 'phone' | 'wide';

export interface RenderOptions {
  frame?: Frame;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('base64');
}

export function renderHtml(spec: Spec, options: RenderOptions = {}): string {
  const frame: Frame = options.frame ?? 'wide';
  fieldId = 0;
  const { flow } = spec;
  const title = spec.title === '' ? 'プロトタイプ' : spec.title;
  const indexOf = new Map(flow.screens.map((s, i) => [s.key, i] as const));
  const start = indexOf.get(effectiveStarts(flow)[0] ?? '') ?? 0;

  const data: ClientData = {
    title,
    start,
    names: flow.screens.map((s) => s.name),
    links: flow.links.map((l) => ({
      from: indexOf.get(l.from) ?? 0,
      to: l.to === null ? null : indexOf.get(l.to) ?? null,
      kind: l.kind,
    })),
  };

  const screensHtml = flow.screens
    .map((screen, i) => {
      const section = sectionFor(spec, screen.key);
      const links = flow.links
        .map((link, index) => ({ link, index }))
        .filter(({ link }) => link.from === screen.key);
      return renderScreen(spec, i, screen.name, section?.blocks ?? [], section?.notes ?? [], links, i === start);
    })
    .join('\n');

  const listHtml = flow.screens
    .map((screen, i) => {
      const open = (sectionFor(spec, screen.key)?.notes ?? []).filter((n) => n.kind === 'open').length;
      const badge = open > 0 ? ` <span class="fp-count">未決 ${open}</span>` : '';
      return `<li><button type="button" data-fp-jump="${i}">${escapeHtml(screen.name)}${badge}</button></li>`;
    })
    .join('\n');

  const summaryHtml = spec.summary.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n');
  const globalNotesHtml =
    spec.notes.length === 0
      ? ''
      : `<h2>全体のメモ</h2>\n<div class="fp-notes">${spec.notes.map(renderNote).join('\n')}</div>`;

  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  const script = `(${flowProtoMain.toString()})(document, window);`;
  if (/<\/script/i.test(script)) {
    throw new Error('埋め込むスクリプトに </script が含まれています');
  }
  const csp = [
    "default-src 'none'",
    `style-src 'sha256-${sha256(CSS)}'`,
    `script-src 'sha256-${sha256(script)}'`,
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');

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
<style>${CSS}</style>
</head>
<body class="fp-frame-${frame}">
<div class="fp-app">
<nav class="fp-side" aria-label="プロトタイプの案内">
<p class="fp-badge">プロトタイプ（ダミーデータ）</p>
<h1 class="fp-title">${escapeHtml(title)}</h1>
${summaryHtml}
<div class="fp-actions">
<button type="button" data-fp-action="restart">最初から</button>
<button type="button" data-fp-action="notes" aria-pressed="true">未決のメモを出す</button>
</div>
<h2>画面</h2>
<ol class="fp-list">
${listHtml}
</ol>
${globalNotesHtml}
</nav>
<main class="fp-stage">
<div class="fp-device">
${screensHtml}
<div id="fp-backdrop" class="fp-backdrop" hidden></div>
</div>
</main>
</div>
<div id="fp-toast" class="fp-toast" role="status" hidden></div>
<script type="application/json" id="fp-data">${json}</script>
<script>${script}</script>
</body>
</html>
`;
}

function renderScreen(
  spec: Spec,
  index: number,
  name: string,
  blocks: Block[],
  notes: Note[],
  links: { link: FlowLink; index: number }[],
  visible: boolean,
): string {
  const used = new Set<number>();
  const linkButton = (link: FlowLink, linkIndex: number): string => {
    const to =
      link.kind === 'back' ? '前の画面' : spec.flow.screens.find((s) => s.key === link.to)?.name ?? link.to ?? '';
    const kindClass = link.kind === 'navigate' ? '' : ` fp-link-${link.kind}`;
    return `<button type="button" class="fp-btn fp-link${kindClass}" data-fp-link="${linkIndex}" data-to="${escapeHtml(to)}">${escapeHtml(displayLabel(link, spec.flow))}</button>`;
  };

  const body = blocks
    .map((block) => {
      if (block.type === 'button') {
        const found = links.find(({ link, index: i }) => !used.has(i) && displayLabel(link, spec.flow) === block.label);
        if (found !== undefined) {
          used.add(found.index);
          return `<p class="fp-inline-link">${linkButton(found.link, found.index)}</p>`;
        }
        return `<p><button type="button" class="fp-btn fp-dummy" data-fp-dummy>${escapeHtml(block.label)}</button></p>`;
      }
      return renderBlock(block);
    })
    .join('\n');

  const rest = links.filter(({ index: i }) => !used.has(i)).map(({ link, index: i }) => linkButton(link, i));
  const linksHtml = rest.length === 0 ? '' : `<div class="fp-links">\n${rest.join('\n')}\n</div>`;
  const notesHtml = notes.length === 0 ? '' : `<div class="fp-notes">\n${notes.map(renderNote).join('\n')}\n</div>`;

  return `<section class="fp-screen" id="fp-s${index}" aria-labelledby="fp-s${index}-t"${visible ? '' : ' hidden'}>
<header class="fp-bar"><h2 class="fp-screen-title" id="fp-s${index}-t" tabindex="-1">${escapeHtml(name)}</h2></header>
<div class="fp-body">
${body}
${linksHtml}
</div>
${notesHtml}
</section>`;
}

let fieldId = 0;

function renderBlock(block: Block): string {
  switch (block.type) {
    case 'heading':
      return `<h3>${escapeHtml(block.text)}</h3>`;
    case 'paragraph':
      return `<p>${escapeHtml(block.text)}</p>`;
    case 'list':
      return `<ul>${block.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
    case 'table': {
      const head =
        block.header === null
          ? ''
          : `<thead><tr>${block.header.map((c) => `<th scope="col">${escapeHtml(c)}</th>`).join('')}</tr></thead>`;
      const rows = block.rows.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`).join('');
      return `<div class="fp-table"><table>${head}<tbody>${rows}</tbody></table></div>`;
    }
    case 'input': {
      const id = `fp-f${++fieldId}`;
      const control = block.multiline ? `<textarea id="${id}" rows="3"></textarea>` : `<input id="${id}" type="text">`;
      return `<p class="fp-field"><label for="${id}">${escapeHtml(block.label)}</label>${control}</p>`;
    }
    case 'select': {
      const id = `fp-f${++fieldId}`;
      const opts = block.options.map((o) => `<option>${escapeHtml(o)}</option>`).join('');
      return `<p class="fp-field"><label for="${id}">${escapeHtml(block.label)}</label><select id="${id}">${opts}</select></p>`;
    }
    case 'checkbox':
      return `<p class="fp-check"><label><input type="checkbox"> ${escapeHtml(block.label)}</label></p>`;
    case 'image':
      return `<div class="fp-image" role="img" aria-label="${escapeHtml(block.alt)}">${escapeHtml(block.alt === '' ? '画像' : block.alt)}</div>`;
    case 'code':
      return `<pre><code>${escapeHtml(block.text)}</code></pre>`;
    case 'button':
      return `<p><button type="button" class="fp-btn fp-dummy" data-fp-dummy>${escapeHtml(block.label)}</button></p>`;
  }
}

function renderNote(note: Note): string {
  const label = note.kind === 'open' ? '未決' : 'メモ';
  return `<aside class="fp-note fp-note-${note.kind}"><b>${label}</b> ${escapeHtml(note.text)}</aside>`;
}

/** 見た目。わざとワイヤーらしく白黒にして、色やフォントの話にそれないようにする */
const CSS = `
:root{--ink:#222;--sub:#666;--line:#bbb;--bg:#f4f4f2;--paper:#fff;--note:#fff6c8;--memo:#e8eef7;
font-family:system-ui,-apple-system,"Hiragino Sans","Noto Sans JP","Yu Gothic UI",sans-serif;color:var(--ink);line-height:1.6}
*{box-sizing:border-box}
body{margin:0;background:var(--bg)}
button,input,select,textarea{font:inherit}
.fp-app{display:flex;min-height:100vh}
.fp-side{width:280px;flex:none;padding:16px;border-right:1px solid var(--line);background:var(--paper);font-size:14px}
.fp-side h2{font-size:13px;color:var(--sub);margin:20px 0 6px}
.fp-title{font-size:18px;margin:4px 0 8px}
.fp-badge{display:inline-block;margin:0;padding:2px 8px;border:1px dashed var(--ink);border-radius:4px;font-size:12px}
.fp-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
.fp-actions button,.fp-list button{border:1px solid var(--line);background:var(--paper);border-radius:6px;padding:4px 10px;cursor:pointer}
.fp-actions [aria-pressed="false"]{color:var(--sub)}
.fp-list{list-style:none;margin:0;padding:0}
.fp-list li{margin:4px 0}
.fp-list button{width:100%;text-align:left}
.fp-list [aria-current="page"]{border-color:var(--ink);font-weight:700}
.fp-count{font-size:11px;background:var(--note);border-radius:8px;padding:0 6px;margin-left:4px}
.fp-stage{flex:1;padding:24px;display:flex;justify-content:center;align-items:flex-start}
.fp-device{position:relative;width:100%;max-width:960px;background:var(--paper);border:2px solid var(--ink);border-radius:8px;min-height:480px;overflow:hidden}
.fp-frame-phone .fp-device{max-width:390px;min-height:720px;border-radius:28px}
.fp-bar{border-bottom:1px solid var(--line);padding:12px 16px}
.fp-screen-title{font-size:17px;margin:0}
.fp-screen-title:focus{outline:none}
.fp-body{padding:12px 16px}
.fp-body h3{font-size:15px;margin:16px 0 4px}
.fp-body p{margin:8px 0}
.fp-field label{display:block;font-size:13px;color:var(--sub)}
.fp-field input,.fp-field select,.fp-field textarea{width:100%;padding:8px;border:1px solid var(--line);border-radius:6px;background:var(--paper)}
.fp-table{overflow-x:auto}
.fp-table table{border-collapse:collapse;width:100%;font-size:14px}
.fp-table th,.fp-table td{border:1px solid var(--line);padding:6px 8px;text-align:left}
.fp-table th{background:var(--bg)}
.fp-image{display:flex;align-items:center;justify-content:center;min-height:120px;border:1px solid var(--line);background:linear-gradient(to top right,transparent 49.5%,var(--line) 50%,transparent 50.5%),linear-gradient(to bottom right,transparent 49.5%,var(--line) 50%,transparent 50.5%);color:var(--sub);font-size:13px}
.fp-btn{padding:8px 16px;border-radius:6px;border:1px solid var(--ink);background:var(--ink);color:#fff;cursor:pointer}
.fp-link-overlay,.fp-link-back{background:var(--paper);color:var(--ink)}
.fp-dummy{background:var(--paper);color:var(--sub);border-style:dashed}
.fp-links{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px;padding-top:12px;border-top:1px dashed var(--line)}
.fp-notes{padding:0 16px 16px}
.fp-note{display:block;margin:8px 0;padding:8px 10px;border-radius:6px;font-size:13px;background:var(--memo)}
.fp-note-open{background:var(--note);border-left:4px solid #c9a400}
.fp-side .fp-notes{padding:0}
.fp-hide-notes .fp-notes,.fp-hide-notes .fp-count{display:none}
.fp-backdrop{position:absolute;inset:0;background:rgba(0,0,0,.35);z-index:1}
.fp-screen.fp-overlay{position:absolute;z-index:2;left:8%;right:8%;top:10%;max-height:80%;overflow:auto;background:var(--paper);border:2px solid var(--ink);border-radius:12px}
.fp-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:var(--ink);color:#fff;padding:8px 16px;border-radius:20px;font-size:14px}
@media (max-width:800px){.fp-app{flex-direction:column}.fp-side{width:auto;border-right:0;border-bottom:1px solid var(--line)}.fp-stage{padding:12px}}
@media print{.fp-side,.fp-toast,.fp-backdrop{display:none!important}.fp-stage{padding:0;display:block}.fp-device{border:0;max-width:none;min-height:0}
.fp-screen{display:block!important;position:static!important;break-after:page;border:1px solid var(--ink)!important;margin-bottom:16px}
.fp-link::after{content:" → " attr(data-to)}}
`;
