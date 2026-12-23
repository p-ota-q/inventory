import { afterEach, describe, expect, it } from 'vitest';
import { alignRight, applyLayout, byteLength, displayPx, docPagesOf, fitBytes, LINE_UNITS, MAX_LINES, maxTop, PAGE_BODY_LINES, pageStep, pagesOf, truncate, withRightMark, wrapText } from './text';

describe('wrapText', () => {
  it('画面での幅で数えて、決まった幅で折り返す（1 は 10px、全角は 20px、英数字は字ごとの幅）', () => {
    expect(wrapText('あいうえお', 6)).toEqual(['あいう', 'えお']);
    // 「i」は 5px、「M」は 16px。幅 4（40px）に「i」は 8 字、「M」は 2 字まで
    expect(wrapText('iiiiiiiiii', 4)).toEqual(['iiiiiiii', 'ii']);
    expect(wrapText('MMM', 4)).toEqual(['MM', 'M']);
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
    // a・b・d・h は 11px、c・e は 10px、f は 7px、g は 11px、i・j は 5px
    expect(wrapText('abcdefghij', 4)).toEqual(['abc', 'defg', 'hij']);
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
    // 長い文は見出しの行を置かないので、7 行すべてを中身に使う
    expect(maxTop(3)).toBe(0);
    expect(maxTop(12)).toBe(5);
    expect(pagesOf(0)).toBe(1);
    expect(pagesOf(12)).toBe(2);
    expect(pagesOf(13)).toBe(3);
  });
});

describe('長い文のページ送り', () => {
  it('前の画面の最後の 1 行を重ねるので、6 行ずつ送る', () => {
    expect(pageStep()).toBe(6);
    expect(docPagesOf(7)).toBe(1);
    expect(docPagesOf(8)).toBe(2);
    expect(docPagesOf(13)).toBe(2);
    expect(docPagesOf(14)).toBe(3);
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

describe('右下の印', () => {
  it('行の右端に印を置く。長い行は、印の前に全角 1 字分をあけて終わりを隠す', () => {
    const short = withRightMark('あ', '（1/2）');
    expect(short.startsWith('あ')).toBe(true);
    expect(short.endsWith('（1/2）')).toBe(true);
    expect(Math.abs(displayPx(short) - LINE_UNITS * 10)).toBeLessThanOrEqual(3);
    const long = withRightMark('い'.repeat(20), '（1/2）');
    expect(long.startsWith('い'.repeat(14))).toBe(true);
    expect(long).not.toContain('い'.repeat(18));
    expect(long.endsWith('（1/2）')).toBe(true);
    expect(displayPx(long)).toBeLessThanOrEqual(LINE_UNITS * 10 + 3);
  });
});

describe('1 画面の量', () => {
  afterEach(() => applyLayout('normal'));

  it('多めにすると 9 行・全角 24 字になり、折り返しの幅も変わる', () => {
    applyLayout('dense');
    expect([MAX_LINES, LINE_UNITS, PAGE_BODY_LINES, pageStep()]).toEqual([9, 48, 8, 8]);
    expect(wrapText('あ'.repeat(30))).toEqual(['あ'.repeat(24), 'あ'.repeat(6)]);
    applyLayout('normal');
    expect([MAX_LINES, LINE_UNITS, PAGE_BODY_LINES]).toEqual([7, 40, 6]);
  });

  it('最大にすると 10 行・全角 27 字になる', () => {
    applyLayout('max');
    expect([MAX_LINES, LINE_UNITS, PAGE_BODY_LINES, pageStep()]).toEqual([10, 54, 9, 9]);
    expect(wrapText('あ'.repeat(30))).toEqual(['あ'.repeat(27), 'あ'.repeat(3)]);
    // 英数字は字ごとの幅で数えるので、幅の広い字ばかりでも 540px を超えない
    for (const line of wrapText('M'.repeat(100))) expect(displayPx(line)).toBeLessThanOrEqual(540);
  });
});

describe('送れる大きさ', () => {
  it('999 バイトまでは、そのまま', () => {
    const content = ['見出し', 'あ'.repeat(300), '決定・戻るでメニュー'].join('\n');
    expect(byteLength(content)).toBeLessThanOrEqual(999);
    expect(fitBytes(content)).toBe(content);
  });

  it('超えたら、最後の行を残して、その前の中身を切る', () => {
    const content = ['見出し', ...Array(10).fill('😀'.repeat(27)), '承認待ち: Bash'].join('\n');
    const fitted = fitBytes(content);
    expect(byteLength(fitted)).toBeLessThanOrEqual(999);
    expect(fitted.startsWith('見出し\n😀')).toBe(true);
    expect(fitted.endsWith('..\n承認待ち: Bash')).toBe(true);
  });
});
