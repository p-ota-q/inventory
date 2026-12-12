// 本物のブラウザーで確かめるための、小さな静的サーバー。
// examples/ の見本から一覧（gallery）を作り、GitHub Pages と同じ /inventory/flow-proto/ の下で配る。
// playwright.config.ts の webServer が動かす。localhost だけで待ち受ける。

import { mkdtempSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

import { readEntries, writeGallery } from '../src/gallery.ts';

export const PREFIX = '/inventory/flow-proto/';
const PORT = Number(process.env.FLOW_PROTO_E2E_PORT ?? '4173');

const here = dirname(fileURLToPath(import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'flow-proto-e2e-'));
writeGallery(readEntries(join(here, '..', 'examples')), root, { homeHref: '../' });

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
};

createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  if (!path.startsWith(PREFIX)) {
    res.writeHead(404).end('not found');
    return;
  }
  const rel = normalize(path.slice(PREFIX.length) || 'index.html');
  const file = join(root, rel.endsWith('/') ? `${rel}index.html` : rel);
  if (!file.startsWith(root)) {
    res.writeHead(403).end('forbidden');
    return;
  }
  try {
    if (!statSync(file).isFile()) {
      throw new Error('not a file');
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  } catch {
    res.writeHead(404).end('not found');
  }
}).listen(PORT, '127.0.0.1', () => {
  process.stdout.write(`http://127.0.0.1:${PORT}${PREFIX} で配っています（${root}）\n`);
});
