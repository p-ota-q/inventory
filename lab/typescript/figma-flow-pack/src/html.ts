// 書き出すデータと画像から、1 ファイルの HTML を組み立てる。DOM に依存しない。

import type { Prototype } from './prototype';

/** ビルドで作る、再生の部品と CSP のハッシュ（scripts/build.mjs） */
export interface ViewerAssets {
  script: string;
  style: string;
  scriptHash: string;
  styleHash: string;
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** images は画面の ID → data: の URL */
export function buildHtml(
  title: string,
  prototype: Prototype,
  images: Record<string, string>,
  assets: ViewerAssets,
): string {
  // 名前に `</script>` などが入っていても、データの外に出ないようにする
  const data = JSON.stringify({ prototype, images }).replace(/</g, '\\u003c');
  const csp = [
    "default-src 'none'",
    'img-src data:',
    `style-src 'sha256-${assets.styleHash}'`,
    `script-src 'sha256-${assets.scriptHash}'`,
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)}</title>
<style>${assets.style}</style>
</head>
<body>
<nav>
<button type="button" id="home">最初から</button>
<button type="button" id="back">戻る</button>
<select id="jump" aria-label="画面を選ぶ"></select>
<label><input type="checkbox" id="hints"> 押せる場所を表示</label>
</nav>
<main id="stage"></main>
<script type="application/json" id="data">${data}</script>
<script>${assets.script}</script>
</body>
</html>
`;
}

export function toDataUrl(bytes: Uint8Array, format: 'PNG' | 'JPG'): string {
  let binary = '';
  // 一度に渡せる引数の数に上限があるので、分けて文字にする
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:image/${format === 'PNG' ? 'png' : 'jpeg'};base64,${btoa(binary)}`;
}

/** ファイル名に使えない文字を置き換える */
export function toFileName(title: string): string {
  const name = title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/^[\s.-]+|[\s.-]+$/g, '');
  return `${name === '' ? 'prototype' : name}.html`;
}
