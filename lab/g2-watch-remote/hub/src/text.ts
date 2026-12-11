/**
 * G2 の画面（576×288）に収める文の組み方。
 *
 * 中身が画面に収まっていないと、スワイプが「端に着いた」ときにしか届かなくなる。
 * 1 画面は 7 行まで、1 行は全角 20 字（[LINE_UNITS]）までにする。長い文はこちらで折り返す。
 */

/** 1 画面の行数の上限（見出し 1 行 ＋ 中身 ＋ 下の案内 1 行） */
export const MAX_LINES = 7;

/** 1 行の幅（半角 1、全角 2 で数える）。全角なら 20 字 */
export const LINE_UNITS = 40;

/** ページの中身の行数（見出しと下の案内を除く） */
export const PAGE_BODY_LINES = 5;

/** 表示の幅（半角 1、全角 2） */
export function charUnits(char: string): number {
  const code = char.codePointAt(0) ?? 0;
  // 半角の英数字・記号と、半角カナ
  return code < 0x7f || (code >= 0xff61 && code <= 0xff9f) ? 1 : 2;
}

/** 行の頭に来てはいけない記号（句読点・閉じかっこなど） */
const NO_LINE_START = new Set(Array.from('、。，．）」』】〕〉》！？・：；'));

/** 英数字の単語の一部（空白以外の半角） */
function isAsciiWordChar(char: string | undefined): boolean {
  return char !== undefined && char !== ' ' && charUnits(char) === 1;
}

function unitsOf(text: string): number {
  let units = 0;
  for (const char of text) units += charUnits(char);
  return units;
}

/**
 * 決まった幅に収まるよう、文を行に分ける（改行は残す）。
 * - 行の頭に来てはいけない記号は、前の行の終わりにぶら下げる（はみ出すのは全角 1 字まで。
 *   1 行は画面の幅より短くしてあるので、はみ出しても画面には収まる）
 * - 英数字の単語（コードを含む）の途中では、なるべく切らない。行の後ろ半分に空白があれば、そこで折り返す
 * - 折り返した行の頭の空白は捨てる
 */
export function wrapText(text: string, maxUnits = LINE_UNITS): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    let units = 0;
    for (const char of paragraph) {
      const width = charUnits(char);
      if (units + width > maxUnits) {
        if (line && NO_LINE_START.has(char)) {
          lines.push(line + char);
          line = '';
          units = 0;
          continue;
        }
        if (char === ' ') {
          lines.push(line);
          line = '';
          units = 0;
          continue;
        }
        const space = isAsciiWordChar(char) && isAsciiWordChar(line.at(-1)) ? line.lastIndexOf(' ') : -1;
        const rest = space >= 0 ? line.slice(space + 1) : '';
        if (space >= 0 && line.slice(0, space).trim() && unitsOf(rest) <= maxUnits / 2) {
          lines.push(line.slice(0, space));
          line = rest;
          units = unitsOf(rest);
        } else {
          lines.push(line);
          line = '';
          units = 0;
        }
      }
      line += char;
      units += width;
    }
    lines.push(line);
  }
  return lines;
}

/** 決まった幅を超える分は切って「..」を付ける */
export function truncate(text: string, maxUnits: number): string {
  let units = 0;
  let result = '';
  for (const char of text.replace(/\n/g, ' ')) {
    const width = charUnits(char);
    if (units + width > maxUnits - 2) return `${result}..`;
    result += char;
    units += width;
  }
  return result;
}

/** 時刻（例: 9:05） */
export function clock(time: number): string {
  const date = new Date(time);
  return `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** 日付と時刻（例: 12/11 9:05） */
export function dateTime(time: number): string {
  const date = new Date(time);
  return `${date.getMonth() + 1}/${date.getDate()} ${clock(time)}`;
}

/** 長い文で、画面の一番上に出せる最後の行（最後の画面は、末尾の行までちょうど出す） */
export function maxTop(lineCount: number): number {
  return Math.max(0, lineCount - PAGE_BODY_LINES);
}

/** ページの数 */
export function pagesOf(lineCount: number): number {
  return Math.max(1, Math.ceil(lineCount / PAGE_BODY_LINES));
}
