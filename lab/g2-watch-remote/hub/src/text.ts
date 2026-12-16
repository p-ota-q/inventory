/**
 * G2 の画面（576×288）に収める文の組み方。
 *
 * 中身が画面に収まっていないと、スワイプが「端に着いた」ときにしか届かなくなる。
 * 1 画面は 7 行まで、1 行は全角 20 字（[LINE_UNITS]）までにする（設定で多めにできる）。長い文はこちらで折り返す。
 */

/**
 * 1 画面の量。設定の「1 画面の量」で切り替える（[applyLayout]）。
 * - ふつう: 7 行・全角 20 字。実機で確かめた量
 * - 多め: 9 行・全角 24 字。公式シミュレーターでは 10 行・全角 28 字まで収まった（2026-12-16）。
 *   実機の文字の大きさが同じかは分からないので、少し余らせた
 */
export const LAYOUTS = {
  normal: { maxLines: 7, lineUnits: 40 },
  dense: { maxLines: 9, lineUnits: 48 },
} as const;

/** 1 画面の行数の上限（見出し 1 行 ＋ 中身 ＋ 下の案内 1 行） */
export let MAX_LINES: number = LAYOUTS.normal.maxLines;

/** 1 行の幅（半角 1、全角 2 で数える）。ふつうは全角 20 字 */
export let LINE_UNITS: number = LAYOUTS.normal.lineUnits;

/** ページの中身の行数（見出しと下の案内を除く） */
export let PAGE_BODY_LINES: number = MAX_LINES - 2;

/**
 * 1 画面の量を切り替える。どこからでも同じ量で組めるよう、モジュールの値を書き換える
 * （ES モジュールの export は、読む側にも書き換えた値が見える）
 */
export function applyLayout(dense: boolean): void {
  const layout = dense ? LAYOUTS.dense : LAYOUTS.normal;
  MAX_LINES = layout.maxLines;
  LINE_UNITS = layout.lineUnits;
  PAGE_BODY_LINES = layout.maxLines - 2;
}

/** いまの 1 画面の量（作り置きの文を、量が変わったら作り直すのに使う） */
export function layoutKey(): string {
  return `${MAX_LINES}x${LINE_UNITS}`;
}

/** 長い文を 1 回で送る行数。前の画面の最後の 1 行を、次の画面の一番上にも出す（送りすぎていないと分かるように） */
export function pageStep(): number {
  return Math.max(1, PAGE_BODY_LINES - 1);
}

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

/** 長い文の画面の数（[pageStep] ずつ送るとき） */
export function docPagesOf(lineCount: number): number {
  if (lineCount <= PAGE_BODY_LINES) return 1;
  return 1 + Math.ceil((lineCount - PAGE_BODY_LINES) / pageStep());
}

/** 全角 1 字の幅（px）。1 行の幅の数え方（半角 1、全角 2）の 1 は 10px にあたる */
const FULL_WIDTH_PX = 20;

/**
 * 英数字（空白〜~）の幅（px）。G2 の字は英数字の幅がまちまち（「1」や空白は細い）なので、右寄せのときだけ使う。
 * 公式シミュレーターで、1 字を 20 回並べて測った（2026-12-16）。全角の字・記号は、どれも 20px だった
 */
const ASCII_PX = [
  5, 4, 6, 14, 12, 14, 15, 4, 6, 6, 8, 10, 5, 10, 5, 5,
  12, 7, 11, 12, 12, 12, 12, 12, 12, 12, 4, 5, 10, 10, 10, 12,
  17, 13, 12, 11, 12, 10, 10, 12, 12, 5, 8, 12, 9, 16, 12, 12,
  12, 12, 12, 11, 10, 12, 13, 16, 13, 13, 12, 7, 5, 7, 10, 9,
  5, 11, 11, 10, 11, 10, 7, 11, 11, 5, 5, 9, 4, 16, 11, 10,
  11, 11, 11, 10, 6, 11, 11, 15, 11, 11, 9, 8, 4, 8, 16,
];

/** そのほかの、全角の幅でない字（px） */
const OTHER_PX: Record<string, number> = { '…': 10, '—': 15 };

/** 表示の幅（px）。右寄せに使う */
export function displayPx(text: string): number {
  let px = 0;
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (code >= 0x20 && code <= 0x7e) px += ASCII_PX[code - 0x20];
    else px += OTHER_PX[char] ?? charUnits(char) * (FULL_WIDTH_PX / 2);
  }
  return px;
}

/**
 * 行を右に寄せる（前に空白を足す）。G2 の SDK には右寄せがないので、全角の空白（20px）と半角の空白（約 5px）で埋める。
 * width は 1 行の幅（半角 1、全角 2）。行の幅は、英数字の字ごとの幅で数える（[displayPx]）
 */
export function alignRight(line: string, width = LINE_UNITS): string {
  const pad = width * (FULL_WIDTH_PX / 2) - displayPx(line);
  if (line === '' || pad <= 0) return line;
  const full = Math.floor(pad / FULL_WIDTH_PX);
  const spaces = Math.round((pad - full * FULL_WIDTH_PX) / ASCII_PX[0]);
  return `${'　'.repeat(full)}${' '.repeat(spaces)}${line}`;
}

/** ページの数 */
export function pagesOf(lineCount: number): number {
  return Math.max(1, Math.ceil(lineCount / PAGE_BODY_LINES));
}
