/**
 * G2 の画面（576×288）に収める文の組み方。
 * lab/g2-watch-remote/hub/src/text.ts と同じ決まり（全角 20 字 × 7 行）を、ここで使う分だけ持つ。
 */

/** 1 画面の行数（見出し 1 行 ＋ 中身 5 行 ＋ 下の案内 1 行） */
export const BODY_LINES = 5;

/** 1 行の幅（半角 1、全角 2 で数える）。全角なら 20 字 */
export const LINE_UNITS = 40;

/** 表示の幅（半角 1、全角 2） */
export function charUnits(char: string): number {
  const code = char.codePointAt(0) ?? 0;
  return code < 0x7f || (code >= 0xff61 && code <= 0xff9f) ? 1 : 2;
}

/** 行の頭に来てはいけない記号は、前の行の終わりにぶら下げる */
const NO_LINE_START = new Set(Array.from('、。，．）」』】〕〉》！？・：；'));

/** 決まった幅で折り返す（改行は残す。空行は詰める） */
export function wrapText(text: string, maxUnits = LINE_UNITS): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    if (!paragraph.trim()) continue;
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
        lines.push(line);
        line = '';
        units = 0;
        if (char === ' ') continue;
      }
      line += char;
      units += width;
    }
    if (line) lines.push(line);
  }
  return lines;
}

/** 1 行に収まらなければ、末尾を … にする */
export function truncate(text: string, maxUnits = LINE_UNITS): string {
  let units = 0;
  let out = '';
  for (const char of text.replace(/\s+/g, ' ')) {
    const width = charUnits(char);
    if (units + width > maxUnits - 2) return `${out}…`;
    out += char;
    units += width;
  }
  return out;
}

/** 最後の数行（話している途中の文字を、新しい側から見せる） */
export function lastLines(text: string, count = BODY_LINES): string[] {
  return wrapText(text).slice(-count);
}
