// @vitest-environment happy-dom
// プラグインの画面（ui.ts）を、src/ui.html の上で動かす。

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { PluginToUi, UiToPlugin } from '../src/messages';

const sent: UiToPlugin[] = [];
const saved: { name: string; blob: Blob }[] = [];

function el<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

function receive(message: PluginToUi): void {
  window.dispatchEvent(new MessageEvent('message', { data: { pluginMessage: message } }));
}

beforeAll(async () => {
  const html = readFileSync(join(__dirname, '../src/ui.html'), 'utf8');
  document.body.innerHTML = /<body>([\s\S]*)<\/body>/.exec(html)?.[1] ?? '';
  Object.defineProperty(window, 'parent', {
    value: { postMessage: (data: { pluginMessage: UiToPlugin }) => sent.push(data.pluginMessage) },
  });
  Object.assign(globalThis, { __VIEWER_ASSETS__: { script: 'run()', style: '', scriptHash: 'x', styleHash: 'y' } });
  let last: Blob;
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    last = blob as Blob;
    return 'blob:test';
  });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    saved.push({ name: this.download, blob: last });
  });
  await import('../src/ui');
});

describe('ui.ts', () => {
  it('ファイルの名前を題に入れる', () => {
    expect(sent).toEqual([{ type: 'ready' }]);
    receive({ type: 'init', title: '予約' });
    expect(el<HTMLInputElement>('title').value).toBe('予約');
  });

  it('選んだ形で書き出しを頼み、終わるまで押せなくする', () => {
    el<HTMLSelectElement>('scope').value = 'all';
    el<HTMLSelectElement>('quality').value = 'JPG-1';
    el<HTMLButtonElement>('export').click();
    expect(sent.at(-1)).toEqual({ type: 'export', options: { scope: 'all', format: 'JPG', scale: 1 } });
    expect(el<HTMLButtonElement>('export').disabled).toBe(true);
    receive({ type: 'progress', done: 0, total: 3 });
    expect(el('status').textContent).toContain('1 / 3');
  });

  it('受け取ったら HTML にして保存する', async () => {
    receive({
      type: 'exported',
      prototype: {
        starts: [{ name: '一覧', screenId: 's1' }],
        screens: [{ id: 's1', name: '一覧', width: 10, height: 10, hotspots: [], timer: null, overlay: null }],
      },
      images: [{ screenId: 's1', format: 'PNG', bytes: new Uint8Array([1, 2, 3]) }],
      notes: ['メモ'],
    });
    expect(saved).toHaveLength(1);
    expect(saved[0].name).toBe('予約.html');
    expect(await saved[0].blob.text()).toContain('data:image/png;base64,AQID');
    expect(el('status').textContent).toContain('画面 1 個');
    expect(el('notes').textContent).toBe('メモ');
    expect(el<HTMLButtonElement>('export').disabled).toBe(false);
  });

  it('本体のエラーを知らせ、また押せるようにする', () => {
    el<HTMLButtonElement>('export').click();
    receive({ type: 'error', message: 'だめでした' });
    expect(el('status').textContent).toBe('だめでした');
    expect(el<HTMLButtonElement>('export').disabled).toBe(false);
  });

  it('HTML にできないときも、止まらずに知らせる', () => {
    el<HTMLButtonElement>('export').click();
    receive({
      type: 'exported',
      prototype: { starts: [], screens: [] },
      // 画像の形が壊れていて、data: の URL にできない
      images: [{ screenId: 's1', format: 'PNG', bytes: null as unknown as Uint8Array }],
      notes: [],
    });
    expect(el('status').textContent).toContain('HTML にできませんでした');
    expect(sent.at(-1)).toMatchObject({ type: 'notify' });
    expect(el<HTMLButtonElement>('export').disabled).toBe(false);
  });
});
