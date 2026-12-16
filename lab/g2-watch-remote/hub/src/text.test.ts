import { afterEach, describe, expect, it } from 'vitest';
import { alignRight, applyLayout, displayPx, docPagesOf, LINE_UNITS, MAX_LINES, maxTop, PAGE_BODY_LINES, pageStep, pagesOf, truncate, wrapText } from './text';

describe('wrapText', () => {
  it('全角は 2、半角は 1 で数えて、決まった幅で折り返す', () => {
    expect(wrapText('あいうえお', 6)).toEqual(['あいう', 'えお']);
    expect(wrapText('abcdef', 4)).toEqual(['abcd', 'ef']);
    expect(wrapText('一行目\n二行目', 40)).toEqual(['一行目', '二行目']);
  });

  it('句読点・閉じかっこは行の頭に置かず、前の行にぶら下げる', () => {
    expect(wrapText('あいう。えお', 6)).toEqual(['あいう。', 'えお']);
    expect(wrapText('「あい」です', 6)).toEqual(['「あい」', 'です']);
    // 行の途中の句読点は、そのまま
    expect(wrapText('あ、いう', 6)).toEqual(['あ、い', 'う']);
  });

  it('英数字の単語の途中では切らず、空白で折り返す', () => {
    expect(wrapText("import { a } from 'node:child_process';", 30)).toEqual([
      'import { a } from',
      "'node:child_process';",
    ]);
    expect(wrapText('テストを push して', 12)).toEqual(['テストを', 'push して']);
  });

  it('空白がない・単語が長すぎるときは、幅で切る', () => {
    expect(wrapText('abcdefghij', 4)).toEqual(['abcd', 'efgh', 'ij']);
    expect(wrapText('a bcdefghijklmn', 8)).toEqual(['a bcdefg', 'hijklmn']);
  });

  it('折り返した行の頭に空白を残さない', () => {
    expect(wrapText('あいう えお', 6)).toEqual(['あいう', 'えお']);
  });
});

describe('truncate', () => {
  it('はみ出す分を切って「..」を付ける', () => {
    expect(truncate('あいうえお', 8)).toBe('あいう..');
    expect(truncate('あい', 8)).toBe('あい');
  });
});

describe('長い文の位置', () => {
  it('最後の画面は、末尾の行までちょうど出す', () => {
    expect(maxTop(3)).toBe(0);
    expect(maxTop(12)).toBe(7);
    expect(pagesOf(0)).toBe(1);
    expect(pagesOf(11)).toBe(3);
  });
});

describe('長い文のページ送り', () => {
  it('前の画面の最後の 1 行を重ねるので、4 行ずつ送る', () => {
    expect(pageStep()).toBe(4);
    expect(docPagesOf(5)).toBe(1);
    expect(docPagesOf(6)).toBe(2);
    expect(docPagesOf(9)).toBe(2);
    expect(docPagesOf(10)).toBe(3);
  });
});

describe('右寄せ', () => {
  it('全角と半角の空白で、右の端をそろえる', () => {
    expect(alignRight('あ', 6)).toBe('　　あ');
    // 英数字は、字ごとの幅で数える（a・b は 11px。全角の空白は 20px、半角の空白は 5px）
    expect(alignRight('ab', 5)).toBe('　  ab');
    expect(displayPx('1111')).toBe(28);
    // 空行・はみ出す行はそのまま
    expect(alignRight('', 6)).toBe('');
    expect(alignRight('あいうえ', 6)).toBe('あいうえ');
  });
});

describe('1 画面の量', () => {
  afterEach(() => applyLayout(false));

  it('多めにすると 9 行・全角 24 字になり、折り返しの幅も変わる', () => {
    applyLayout(true);
    expect([MAX_LINES, LINE_UNITS, PAGE_BODY_LINES, pageStep()]).toEqual([9, 48, 7, 6]);
    expect(wrapText('あ'.repeat(30))).toEqual(['あ'.repeat(24), 'あ'.repeat(6)]);
    applyLayout(false);
    expect([MAX_LINES, LINE_UNITS, PAGE_BODY_LINES]).toEqual([7, 40, 5]);
  });
});
