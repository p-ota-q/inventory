import { describe, expect, it } from 'vitest';
import { maxTop, pagesOf, truncate, wrapText } from './text';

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
