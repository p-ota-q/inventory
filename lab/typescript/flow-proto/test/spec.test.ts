import { describe, expect, it } from 'vitest';

import { parseSpec, sectionFor } from '../src/spec.ts';
import { example, specText } from './helpers.ts';

describe('parseSpec', () => {
  it('タイトル・説明・全体の未決・流れを読む', () => {
    const spec = parseSpec(example());
    expect(spec.title).toBe('備品の貸し出し（たたき台）');
    expect(spec.summary).toEqual(['社内の備品を探して借りる流れの、会議用のたたき台。データはすべてダミー。']);
    expect(spec.notes).toEqual([{ kind: 'open', text: '貸し出しに上長の承認を挟むか', line: 6 }]);
    expect(spec.flowLine).toBe(8);
    expect(spec.flow.screens.map((s) => s.name)).toEqual(['一覧', '詳細', '絞り込み', '申請', '完了']);
    expect(spec.flow.starts).toEqual(['一覧']);
    expect(spec.flowIssues).toEqual([]);
  });

  it('画面ごとの中身を部品に分ける', () => {
    const spec = parseSpec(example());
    const list = sectionFor(spec, '一覧');
    expect(list?.blocks).toEqual([
      { type: 'input', label: 'キーワード', multiline: false },
      {
        type: 'table',
        header: ['名前', '場所', '状態'],
        rows: [
          ['ノート PC 14 型', '3F 棚 A', '貸出可'],
          ['プロジェクター', '2F 会議室前', '貸出中'],
          ['延長コード 5m', '3F 棚 B', '貸出可'],
        ],
      },
      { type: 'button', label: '行を選ぶ' },
    ]);
    expect(list?.notes).toEqual([{ kind: 'open', text: '貸出中の物も一覧に出すか', line: 33 }]);

    const filter = sectionFor(spec, '絞り込み');
    expect(filter?.blocks.slice(0, 2)).toEqual([
      { type: 'select', label: '場所', options: ['すべて', '2F', '3F'] },
      { type: 'checkbox', label: '貸出可だけ' },
    ]);

    const detail = sectionFor(spec, '詳細');
    expect(detail?.blocks.map((b) => b.type)).toEqual(['image', 'heading', 'list', 'button']);
    expect(detail?.notes[0].kind).toBe('memo');

    const apply = sectionFor(spec, '申請');
    expect(apply?.blocks[2]).toEqual({ type: 'input', label: '使い道', multiline: true });

    const done = sectionFor(spec, '完了');
    expect(done?.blocks).toEqual([{ type: 'paragraph', text: '申請しました。担当者が確かめたら、メールで知らせます。' }]);
  });

  it('流れの読めない行は、ファイル全体での行の番号で返す', () => {
    const spec = parseSpec(specText('[*] --> A\nA -- B'));
    expect(spec.flowLine).toBe(3);
    expect(spec.flowIssues).toHaveLength(1);
    expect(spec.flowIssues[0].line).toBe(5);
  });

  it('流れのブロックがなければ空の流れにする', () => {
    const spec = parseSpec('# だけ\n\n## A\n本文\n');
    expect(spec.flowLine).toBeNull();
    expect(spec.flow.screens).toEqual([]);
    expect(spec.sections[0].blocks).toEqual([{ type: 'paragraph', text: '本文' }]);
  });

  it('flowchart の id[ラベル] の画面は、ラベルでも key でも中身に合わせる', () => {
    const spec = parseSpec(specText('[*] --> top["トップ"]\ntop --> b[設定]', '## トップ\n本文\n\n## b\n設定の本文\n'));
    expect(sectionFor(spec, 'top')?.name).toBe('トップ');
    expect(sectionFor(spec, 'b')?.name).toBe('b');
  });

  it('段落の行は、英数字どうしのときだけ空白でつなぐ', () => {
    const spec = parseSpec(specText('[*] --> A', '## A\nHello\nworld\n日本語の\n文。\nNext\n'));
    expect(sectionFor(spec, 'A')?.blocks).toEqual([{ type: 'paragraph', text: 'Hello world日本語の文。Next' }]);
  });

  it('見出しのない表と、ほかのコードブロックを読む', () => {
    const spec = parseSpec(specText('[*] --> A', '## A\n| a | b |\n| c | d |\n\n```json\n{"x": 1}\n```\n'));
    expect(sectionFor(spec, 'A')?.blocks).toEqual([
      { type: 'table', header: null, rows: [['a', 'b'], ['c', 'd']] },
      { type: 'code', text: '{"x": 1}' },
    ]);
  });

  it('全角のかっこのボタンと、ラベルのない引用をメモとして読む', () => {
    const spec = parseSpec(specText('[*] --> A', '## A\n（送る）\n> ただの補足\n'));
    const section = sectionFor(spec, 'A');
    expect(section?.blocks).toEqual([{ type: 'button', label: '送る' }]);
    expect(section?.notes).toEqual([{ kind: 'memo', text: 'ただの補足', line: 9 }]);
  });
});
