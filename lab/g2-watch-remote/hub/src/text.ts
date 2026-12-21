/**
 * G2 の画面（576×288）に収める文の組み方。
 *
 * 中身が画面に収まっていないと、スワイプが「端に着いた」ときにしか届かなくなる。
 * 1 画面の行数と 1 行の幅は、設定の「1 画面の量」で決まる（[LAYOUTS]）。長い文はこちらで折り返す。
 * G2 の字の大きさは SDK から変えられない（決まった大きさの字で、枠に何行・何字入れるかだけを決められる）。
 */

/**
 * 1 画面の量。設定の「1 画面の量」で切り替える（[applyLayout]）。
 * - ふつう: 7 行・全角 20 字。実機で確かめた量
 * - 多め: 9 行・全角 24 字
 * - 最大: 10 行・全角 27 字。公式シミュレーターで測った上限（2026-12-20）。
 *   行は 1 行 27px ほどで、余白 8px の枠（576×288）に 10 行まで入り、11 行目は下で切れた。
 *   1 行の幅は 560px（全角 28 字）で、行の終わりにぶら下げる句読点の分（全角 1 字）を残した
 */
export const LAYOUTS = {
  normal: { maxLines: 7, lineUnits: 40 },
  dense: { maxLines: 9, lineUnits: 48 },
  max: { maxLines: 10, lineUnits: 54 },
} as const;

export type LayoutName = keyof typeof LAYOUTS;

/** 設定で選べる順（決定で次へ回す） */
export const LAYOUT_NAMES: readonly LayoutName[] = ['normal', 'dense', 'max'];

/**
 * 1 回に送れる文の大きさ（UTF-8 のバイト数）。画面を作るときも、書き換えるときも 999 バイトまで。
 * 超えると、画面が書き換わらない（公式シミュレーターで確かめた、2026-12-20）。
 * 全角は 3 バイトなので、10 行・全角 27 字（810 バイト）なら収まるが、絵文字（4 バイト）が多いと超える
 */
export const MAX_CONTENT_BYTES = 999;

/** 1 画面の行数の上限（見出し 1 行 ＋ 中身。メニューは一番下に最後の操作も出す） */
export let MAX_LINES: number = LAYOUTS.normal.maxLines;

/** 1 行の幅（半角 1、全角 2 で数える）。ふつうは全角 20 字 */
export let LINE_UNITS: number = LAYOUTS.normal.lineUnits;

/**
 * ページの中身の行数（見出しを除く）。
 * 読む画面の一番下には、操作の案内を置かない（一度に読める量を 1 行増やす、本人の判断、2026-12-20）。
 * 承認待ちなどの知らせは、あるときだけ一番下の行に重ねて出す（render.ts の renderPage）。
 * 長い文（doc）は見出しも置かないので、この値ではなく [MAX_LINES] 行を使う
 */
export let PAGE_BODY_LINES: number = MAX_LINES - 1;

/**
 * 1 画面の量を切り替える。どこからでも同じ量で組めるよう、モジュールの値を書き換える
 * （ES モジュールの export は、読む側にも書き換えた値が見える）
 */
export function applyLayout(name: LayoutName): void {
  const layout = LAYOUTS[name];
  MAX_LINES = layout.maxLines;
  LINE_UNITS = layout.lineUnits;
  PAGE_BODY_LINES = layout.maxLines - 1;
}

/** いまの 1 画面の量（作り置きの文を、量が変わったら作り直すのに使う） */
export function layoutKey(): string {
  return `${MAX_LINES}x${LINE_UNITS}`;
}

/**
 * 長い文を 1 回で送る行数。前の画面の最後の 1 行を、次の画面の一番上にも出す（送りすぎていないと分かるように）。
 * 長い文は見出しの行を置かず、画面の行をすべて中身に使う（本人の判断、2026-12-20）
 */
export function pageStep(): number {
  return Math.max(1, MAX_LINES - 1);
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

/**
 * 決まった幅に収まるよう、文を行に分ける（改行は残す）。
 * - 幅は、画面での字の幅（px）で数える。maxUnits の 1 は 10px（全角 1 字が 2）。
 *   英数字は字ごとに幅が違う（「i」は 5px、「M」は 16px）ので、[charPx] の幅で数える
 * - 行の頭に来てはいけない記号は、前の行の終わりにぶら下げる（はみ出すのは全角 1 字まで。
 *   1 行は画面の幅より短くしてあるので、はみ出しても画面には収まる）
 * - 英数字の単語（コードを含む）の途中では、なるべく切らない。行の後ろ半分に空白があれば、そこで折り返す
 * - 折り返した行の頭の空白は捨てる
 */
export function wrapText(text: string, maxUnits = LINE_UNITS): string[] {
  const maxPx = maxUnits * UNIT_PX;
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    let px = 0;
    for (const char of paragraph) {
      const width = charPx(char);
      if (px + width > maxPx) {
        if (line && NO_LINE_START.has(char)) {
          lines.push(line + char);
          line = '';
          px = 0;
          continue;
        }
        if (char === ' ') {
          lines.push(line);
          line = '';
          px = 0;
          continue;
        }
        const space = isAsciiWordChar(char) && isAsciiWordChar(line.at(-1)) ? line.lastIndexOf(' ') : -1;
        const rest = space >= 0 ? line.slice(space + 1) : '';
        if (space >= 0 && line.slice(0, space).trim() && displayPx(rest) <= maxPx / 2) {
          lines.push(line.slice(0, space));
          line = rest;
          px = displayPx(rest);
        } else {
          lines.push(line);
          line = '';
          px = 0;
        }
      }
      line += char;
      px += width;
    }
    lines.push(line);
  }
  return lines;
}

/** 決まった幅（1 は 10px）を超える分は切って「..」を付ける */
export function truncate(text: string, maxUnits: number): string {
  const maxPx = (maxUnits - 2) * UNIT_PX;
  let px = 0;
  let result = '';
  for (const char of text.replace(/\n/g, ' ')) {
    const width = charPx(char);
    if (px + width > maxPx) return `${result}..`;
    result += char;
    px += width;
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
  return Math.max(0, lineCount - MAX_LINES);
}

/** 長い文の画面の数（[pageStep] ずつ送るとき） */
export function docPagesOf(lineCount: number): number {
  if (lineCount <= MAX_LINES) return 1;
  return 1 + Math.ceil((lineCount - MAX_LINES) / pageStep());
}

/** 全角 1 字の幅（px）。1 行の幅の数え方（半角 1、全角 2）の 1 は 10px にあたる */
const FULL_WIDTH_PX = 20;

/** 1 行の幅の数え方の 1 にあたる幅（px） */
const UNIT_PX = FULL_WIDTH_PX / 2;

/**
 * 英数字（空白〜~）の幅（px）。G2 の字は英数字の幅がまちまち（「1」や空白は細い）ので、折り返しと右寄せで使う。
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

/** 1 字の表示の幅（px） */
export function charPx(char: string): number {
  const code = char.codePointAt(0) ?? 0;
  if (code >= 0x20 && code <= 0x7e) return ASCII_PX[code - 0x20];
  return OTHER_PX[char] ?? charUnits(char) * UNIT_PX;
}

/** 表示の幅（px）。折り返しと右寄せに使う */
export function displayPx(text: string): number {
  let px = 0;
  for (const char of text) px += charPx(char);
  return px;
}

/** UTF-8 のバイト数 */
export function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

/**
 * 送れる大きさ（[MAX_CONTENT_BYTES]）に収める。
 * 超えたときは、最後の行（操作の案内・承認待ちの知らせ）を残し、その前の中身の終わりを切って「..」を付ける
 */
export function fitBytes(content: string, limit = MAX_CONTENT_BYTES): string {
  if (byteLength(content) <= limit) return content;
  const cut = content.lastIndexOf('\n');
  const last = cut >= 0 ? content.slice(cut) : '';
  const budget = limit - byteLength(last) - 2;
  let body = '';
  let bytes = 0;
  for (const char of cut >= 0 ? content.slice(0, cut) : content) {
    const size = byteLength(char);
    if (bytes + size > budget) break;
    body += char;
    bytes += size;
  }
  return `${body}..${last}`;
}

/**
 * 行を右に寄せる（前に空白を足す）。G2 の SDK には右寄せがないので、全角の空白（20px）と半角の空白（約 5px）で埋める。
 * width は 1 行の幅（半角 1、全角 2）。行の幅は、英数字の字ごとの幅で数える（[displayPx]）
 */
export function alignRight(line: string, width = LINE_UNITS): string {
  const pad = width * UNIT_PX - displayPx(line);
  if (line === '' || pad <= 0) return line;
  return `${spacesOf(pad)}${line}`;
}

/**
 * 行の右端に印（例: 何ページ目か）を置く。
 * 行が長いときは、印の前に全角 1 字分をあけて、行の終わりを隠す
 */
export function withRightMark(line: string, mark: string, width = LINE_UNITS): string {
  const right = width * UNIT_PX - displayPx(mark);
  let head = '';
  let px = 0;
  for (const char of line) {
    const next = px + charPx(char);
    if (next > right - FULL_WIDTH_PX) break;
    head += char;
    px = next;
  }
  return `${head}${spacesOf(right - px)}${mark}`;
}

/** 指定の幅（px）を、全角の空白（20px）と半角の空白（約 5px）で埋める */
function spacesOf(pad: number): string {
  if (pad <= 0) return '';
  const full = Math.floor(pad / FULL_WIDTH_PX);
  const spaces = Math.round((pad - full * FULL_WIDTH_PX) / ASCII_PX[0]);
  return `${'　'.repeat(full)}${' '.repeat(spaces)}`;
}

/** ページの数 */
export function pagesOf(lineCount: number): number {
  return Math.max(1, Math.ceil(lineCount / PAGE_BODY_LINES));
}
