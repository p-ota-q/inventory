// プラグインの画面（iframe の中で動く）。本体（code.ts）から画像とつながりを受け取り、HTML にして保存する。

import { buildHtml, toDataUrl, toFileName } from './html';
import type { ViewerAssets } from './html';
import type { ExportOptions, PluginToUi, UiToPlugin } from './messages';

/** ビルドのときに埋め込む（scripts/build.mjs） */
declare const __VIEWER_ASSETS__: ViewerAssets;

/** メールなどで送りにくくなる目安 */
const LARGE_BYTES = 10 * 1024 * 1024;

const QUALITIES: Record<string, Pick<ExportOptions, 'format' | 'scale'>> = {
  'PNG-2': { format: 'PNG', scale: 2 },
  'PNG-1': { format: 'PNG', scale: 1 },
  'JPG-1': { format: 'JPG', scale: 1 },
};

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (element === null) {
    throw new Error(`#${id} がありません`);
  }
  return element as T;
}

const title = byId<HTMLInputElement>('title');
const scope = byId<HTMLSelectElement>('scope');
const quality = byId<HTMLSelectElement>('quality');
const exportButton = byId<HTMLButtonElement>('export');
const status = byId<HTMLDivElement>('status');
const notesList = byId<HTMLUListElement>('notes');

function send(message: UiToPlugin): void {
  parent.postMessage({ pluginMessage: message }, '*');
}

function showNotes(items: string[]): void {
  notesList.replaceChildren(
    ...items.map((item) => {
      const li = document.createElement('li');
      li.textContent = item;
      return li;
    }),
  );
}

function save(html: Blob, name: string): void {
  const url = URL.createObjectURL(html);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // すぐに消すと、大きなファイルの保存が途中で切れることがある
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

exportButton.addEventListener('click', () => {
  exportButton.disabled = true;
  status.textContent = '画面を読んでいます…';
  showNotes([]);
  send({
    type: 'export',
    options: { scope: scope.value === 'all' ? 'all' : 'reachable', ...(QUALITIES[quality.value] ?? QUALITIES['PNG-2']) },
  });
});

function finish(message: Extract<PluginToUi, { type: 'exported' }>): void {
  const { prototype, notes } = message;
  const images = Object.fromEntries(message.images.map((i) => [i.screenId, toDataUrl(i.bytes, i.format)]));
  const name = title.value.trim() === '' ? 'prototype' : title.value.trim();
  const html = new Blob([buildHtml(name, prototype, images, __VIEWER_ASSETS__)], { type: 'text/html' });
  save(html, toFileName(name));
  const megabytes = (html.size / 1024 / 1024).toFixed(1);
  const links = prototype.screens.reduce((sum, s) => sum + s.hotspots.length, 0);
  status.textContent = `画面 ${prototype.screens.length} 個・押せる場所 ${links} 個・${megabytes} MB を書き出しました`;
  showNotes(html.size > LARGE_BYTES ? [...notes, 'ファイルが大きいので、画像を軽くすると送りやすい'] : notes);
}

window.onmessage = (event: MessageEvent<{ pluginMessage?: PluginToUi }>) => {
  const message = event.data.pluginMessage;
  if (message === undefined) {
    return;
  }
  if (message.type === 'init') {
    title.value = message.title;
  } else if (message.type === 'progress') {
    status.textContent = `画像にしています（${message.done + 1} / ${message.total}）`;
  } else if (message.type === 'exported') {
    exportButton.disabled = false;
    try {
      finish(message);
    } catch (error) {
      // 画像が大きすぎるなどで HTML を組み立てられないとき、進み具合の表示のまま止まらないようにする
      const text = `HTML にできませんでした: ${error instanceof Error ? error.message : String(error)}`;
      status.textContent = text;
      send({ type: 'notify', message: text });
    }
  } else if (message.type === 'error') {
    exportButton.disabled = false;
    status.textContent = message.message;
    send({ type: 'notify', message: message.message });
  }
};

send({ type: 'ready' });
