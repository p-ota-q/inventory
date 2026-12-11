// @vitest-environment happy-dom
// プラグインの画面（ui.ts）を、src/ui.html の上で動かす。

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { PluginToUi, UiToPlugin } from '../src/messages';

const sent: UiToPlugin[] = [];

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
  await import('../src/ui');
});

describe('ui.ts', () => {
  it('例を入れて、読めた数を出す', () => {
    expect(el<HTMLTextAreaElement>('input').value).toContain('[*] --> 一覧');
    expect(el('summary').textContent).toBe('画面 4 個・つながり 7 個');
    expect(el('issues').children).toHaveLength(0);
  });

  it('書き直すと、読めない行を行番号つきで出す', () => {
    const input = el<HTMLTextAreaElement>('input');
    input.value = 'A --> B\nA -->';
    input.dispatchEvent(new Event('input'));
    expect(el('summary').textContent).toBe('画面 2 個・つながり 1 個');
    expect(el('issues').textContent).toContain('2 行目');
  });

  it('作るボタンで、文字と大きさを本体に送る', () => {
    el<HTMLSelectElement>('preset').value = 'desktop';
    el<HTMLButtonElement>('generate').click();
    expect(sent.at(-1)).toEqual({ type: 'generate', text: 'A --> B\nA -->', preset: 'desktop' });
  });

  it('書き出した結果を形ごとに見せ、上の欄に戻せる', () => {
    el<HTMLButtonElement>('export').click();
    expect(sent.at(-1)).toEqual({ type: 'export' });

    receive({ type: 'exported', text: 'X --> Y\n', mermaid: 'flowchart LR\n', json: '{}\n', notes: ['メモ'], screens: 2, links: 1 });
    const output = el<HTMLTextAreaElement>('output');
    expect(output.value).toBe('X --> Y\n');
    expect(el('notes').textContent).toContain('メモ');

    const json = document.querySelector<HTMLInputElement>('input[name="format"][value="json"]');
    if (json === null) {
      throw new Error('JSON の選択肢がない');
    }
    // happy-dom はクリックで change を出さないので、自分で出す
    json.click();
    json.dispatchEvent(new Event('change'));
    expect(output.value).toBe('{}\n');

    el<HTMLButtonElement>('reuse').click();
    expect(el<HTMLTextAreaElement>('input').value).toBe('X --> Y\n');
    expect(el('summary').textContent).toBe('画面 2 個・つながり 1 個');
  });

  it('本体のエラーを知らせる', () => {
    receive({ type: 'error', message: 'だめでした', issues: [{ line: 3, message: '読めない' }] });
    expect(el('issues').textContent).toContain('3 行目: 読めない');
    expect(sent.at(-1)).toEqual({ type: 'notify', message: 'だめでした' });
  });
});
