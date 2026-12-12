import { describe, expect, it } from 'vitest';

import { checkSpec, formatFindings } from '../src/check.ts';
import { parseSpec } from '../src/spec.ts';
import { example, specText } from './helpers.ts';

const check = (text: string) => checkSpec(parseSpec(text));
const messages = (text: string) => check(text).map((f) => `${f.level}:${f.message}`);

describe('checkSpec', () => {
  it('見本には何も出ない', () => {
    expect(check(example())).toEqual([]);
  });

  it('流れのブロックがないとエラー', () => {
    expect(check('# だけ\n')).toEqual([
      { level: 'error', line: null, message: '流れのコードブロック（```flow）がありません' },
    ]);
  });

  it('画面がないとエラー', () => {
    expect(messages(specText('%% 空'))).toEqual(['error:流れに画面が 1 つもありません']);
  });

  it('読めない行はエラー', () => {
    const findings = check(specText('[*] --> A\nA -- B', '## A\n'));
    expect(findings[0]).toMatchObject({ level: 'error', line: 5 });
  });

  it('開始がなければ注意して、最初の画面から始める', () => {
    expect(messages(specText('A --> B\nB --> A', '## A\n## B\n'))).toEqual([
      'warning:開始（[*] --> 画面）がないので、最初の画面「A」から始めます',
    ]);
  });

  it('流れにない画面の中身はエラー（書き間違い）', () => {
    const findings = check(specText('[*] --> 一覧\n一覧 --> 一覧', '## 一覧\n## 一欄\n'));
    expect(findings).toContainEqual({
      level: 'error',
      line: 9,
      message: '「一欄」は流れにない画面です（名前の書き間違いかもしれません）',
    });
  });

  it('同じ画面の中身が 2 回あれば注意', () => {
    expect(messages(specText('[*] --> A\nA --> A', '## A\n## A\n'))).toEqual([
      'warning:「A」の中身が 2 回あります。最初のものを使います',
    ]);
  });

  it('たどり着けない画面・行き止まり・中身のない画面を知らせる', () => {
    const result = messages(specText('[*] --> A\nA --> B\nC --> A', '## A\n## B\n'));
    expect(result).toContain('info:「B」は行き止まりです（終わりの画面なら問題ありません）');
    expect(result).toContain('warning:「C」には開始の画面からたどり着けません');
    expect(result).toContain('info:「C」の中身（## C）がありません。ボタンだけの画面になります');
    expect(result).toHaveLength(3);
  });

  it('戻るだけの画面は行き止まりにしない', () => {
    expect(messages(specText('[*] --> A\nA -.-> B\nB --> [back]\nB --> A: 次', '## A\n## B\n'))).toEqual([]);
  });

  it('同じ文言で行き先の違うボタンは注意', () => {
    const result = messages(specText('[*] --> A\nA --> B: 次へ\nA --> C: 次へ\nB --> A\nC --> A', '## A\n## B\n## C\n'));
    expect(result).toEqual(['warning:「A」に「次へ」というボタンが 2 つあり、行き先が違います']);
  });
});

describe('formatFindings', () => {
  it('ファイル:行: レベル: 内容 の形にする', () => {
    expect(
      formatFindings('a.flow.md', [
        { level: 'error', line: 3, message: 'x' },
        { level: 'info', line: null, message: 'y' },
      ]),
    ).toBe('a.flow.md:3: エラー: x\na.flow.md: 情報: y');
  });
});
