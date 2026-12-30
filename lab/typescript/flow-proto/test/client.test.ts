import { Window } from 'happy-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { flowProtoMain } from '../src/client.ts';
import { renderHtml } from '../src/render.ts';
import { parseSpec } from '../src/spec.ts';
import { example } from './helpers.ts';

let win: Window;

/** 作った HTML を読み込み、スクリプトの中身を直接動かす（happy-dom はスクリプトを実行しない） */
function open(hash = ''): Document {
  win = new Window({ url: `https://example.test/proto.html${hash}` });
  const doc = win.document as unknown as Document;
  doc.write(renderHtml(parseSpec(example())));
  flowProtoMain(doc, win as unknown as globalThis.Window);
  return doc;
}

const visible = (doc: Document): string[] =>
  Array.from(doc.querySelectorAll<HTMLElement>('section.fp-screen'))
    .filter((el) => !el.hidden)
    .map((el) => el.querySelector('.fp-screen-title')?.textContent ?? '');

const click = (doc: Document, selector: string): void => {
  const el = doc.querySelector<HTMLElement>(selector);
  if (el === null) {
    throw new Error(`見つからない: ${selector}`);
  }
  el.click();
};

const clickText = (doc: Document, text: string): void => {
  const el = Array.from(doc.querySelectorAll<HTMLElement>('section.fp-screen:not([hidden]) button')).find(
    (b) => b.textContent === text,
  );
  if (el === undefined) {
    throw new Error(`見つからない: ${text}`);
  }
  el.click();
};

afterEach(async () => {
  vi.useRealTimers();
  await win.happyDOM.close();
});

describe('flowProtoMain', () => {
  it('ボタンで画面を移り、戻る・最初からで戻れる', () => {
    const doc = open();
    expect(visible(doc)).toEqual(['一覧']);
    expect(doc.title).toBe('一覧 | 備品の貸し出し（たたき台）');

    clickText(doc, '行を選ぶ');
    expect(visible(doc)).toEqual(['詳細']);
    expect(win.location.hash).toBe('#s1');

    clickText(doc, '借りる');
    expect(visible(doc)).toEqual(['申請']);
    clickText(doc, 'やめる');
    expect(visible(doc)).toEqual(['詳細']);
    clickText(doc, '戻る');
    expect(visible(doc)).toEqual(['一覧']);

    clickText(doc, '行を選ぶ');
    click(doc, '[data-fp-action="restart"]');
    expect(visible(doc)).toEqual(['一覧']);
    // 最初からのあとは、戻っても動かない
    clickText(doc, '行を選ぶ');
    clickText(doc, '戻る');
    clickText(doc, '行を選ぶ');
    clickText(doc, '戻る');
    expect(visible(doc)).toEqual(['一覧']);
  });

  it('重ねて開く画面は、下の画面を残したまま出し、Esc・背景・戻るで閉じる', () => {
    const doc = open();
    clickText(doc, '絞り込む');
    expect(visible(doc)).toEqual(['一覧', '絞り込み']);
    expect(doc.getElementById('fp-s2')?.classList.contains('fp-overlay')).toBe(true);
    expect(doc.getElementById('fp-s0')?.hasAttribute('inert')).toBe(true);
    expect(doc.getElementById('fp-backdrop')?.hidden).toBe(false);
    expect(doc.title).toBe('絞り込み | 備品の貸し出し（たたき台）');

    doc.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape' }) as unknown as Event);
    expect(visible(doc)).toEqual(['一覧']);
    expect(doc.getElementById('fp-s0')?.hasAttribute('inert')).toBe(false);

    clickText(doc, '絞り込む');
    click(doc, '#fp-backdrop');
    expect(visible(doc)).toEqual(['一覧']);

    clickText(doc, '絞り込む');
    Array.from(doc.querySelectorAll<HTMLElement>('#fp-s2 button')).find((b) => b.textContent === '閉じる')?.click();
    expect(visible(doc)).toEqual(['一覧']);
    expect(doc.getElementById('fp-backdrop')?.hidden).toBe(true);
  });

  it('画面の一覧から好きな画面に飛べ、印がつく', () => {
    const doc = open();
    click(doc, '[data-fp-jump="3"]');
    expect(visible(doc)).toEqual(['申請']);
    expect(doc.querySelector('[data-fp-jump="3"]')?.getAttribute('aria-current')).toBe('page');
    expect(doc.querySelector('[data-fp-jump="0"]')?.hasAttribute('aria-current')).toBe(false);
    clickText(doc, 'やめる');
    expect(visible(doc)).toEqual(['一覧']);
  });

  it('URL の #s番号 から始められる', () => {
    const doc = open('#s4');
    expect(visible(doc)).toEqual(['完了']);
  });

  it('範囲外の #s番号 は無視する', () => {
    const doc = open('#s99');
    expect(visible(doc)).toEqual(['一覧']);
  });

  it('未決のメモを隠したり出したりできる', () => {
    const doc = open();
    const button = doc.querySelector('[data-fp-action="notes"]');
    click(doc, '[data-fp-action="notes"]');
    expect(doc.body.classList.contains('fp-hide-notes')).toBe(true);
    expect(button?.getAttribute('aria-pressed')).toBe('false');
    click(doc, '[data-fp-action="notes"]');
    expect(doc.body.classList.contains('fp-hide-notes')).toBe(false);
    expect(button?.getAttribute('aria-pressed')).toBe('true');
  });

  it('つながっていないボタンは、短く知らせて消える', () => {
    vi.useFakeTimers();
    win = new Window({ url: 'https://example.test/' });
    const doc = win.document as unknown as Document;
    doc.write(renderHtml(parseSpec('# t\n\n```flow\n[*] --> A\n```\n\n## A\n(保存)\n')));
    // happy-dom の setTimeout ではなく、偽の時計で進める
    const fakeWin = Object.assign(Object.create(win as object), {
      setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
      clearTimeout: (id: number) => clearTimeout(id),
    });
    Object.defineProperty(fakeWin, 'location', { value: win.location });
    Object.defineProperty(fakeWin, 'history', { value: win.history });
    flowProtoMain(doc, fakeWin as globalThis.Window);
    click(doc, '[data-fp-dummy]');
    const toast = doc.getElementById('fp-toast');
    expect(toast?.hidden).toBe(false);
    expect(toast?.textContent).toBe('このボタンは、まだどこにもつながっていません');
    vi.advanceTimersByTime(2100);
    expect(toast?.hidden).toBe(true);
  });
});
