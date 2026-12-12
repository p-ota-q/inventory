// プロトタイプの元になる Markdown（流れ＋画面ごとの中身＋未決のメモ）を読む。
// 外部の Markdown のライブラリは使わず、決まった少しの書き方だけを読む。

import { parseFlow } from './flow.ts';
import type { Flow, ParseIssue } from './flow.ts';

/** 画面の中身の 1 かたまり */
export type Block =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'table'; header: string[] | null; rows: string[][] }
  | { type: 'input'; label: string; multiline: boolean }
  | { type: 'select'; label: string; options: string[] }
  | { type: 'checkbox'; label: string }
  | { type: 'button'; label: string }
  | { type: 'image'; alt: string }
  | { type: 'code'; text: string };

/** open: 決まっていないこと（未決）、memo: 補足 */
export type NoteKind = 'open' | 'memo';

export interface Note {
  kind: NoteKind;
  text: string;
  line: number;
}

/** `## 画面の名前` から次の `##` までのかたまり */
export interface Section {
  name: string;
  line: number;
  blocks: Block[];
  notes: Note[];
}

export interface Spec {
  title: string;
  /** タイトルと最初の `##` の間の段落 */
  summary: string[];
  flow: Flow;
  /** 流れのコードブロックの開始の行（無ければ null） */
  flowLine: number | null;
  /** 流れの読めなかった行。行の番号はファイル全体での番号 */
  flowIssues: ParseIssue[];
  sections: Section[];
  /** どの画面にも属さない未決・メモ */
  notes: Note[];
}

const FLOW_FENCE = /^```\s*flow\s*$/;
const FENCE = /^```/;

/** Markdown を読む。読めない書き方は段落として扱い、失敗はしない */
export function parseSpec(text: string): Spec {
  const lines = text.split(/\r?\n/);
  let title = '';
  const summary: string[] = [];
  const globalNotes: Note[] = [];
  const sections: Section[] = [];
  let flowText: string | null = null;
  let flowLine: number | null = null;

  let current: Section | null = null;
  let paragraph: string[] = [];
  let list: string[] | null = null;
  let table: { header: string[] | null; rows: string[][]; sawSeparator: boolean } | null = null;

  const flushText = (): void => {
    if (paragraph.length > 0) {
      const joined = joinLines(paragraph);
      if (current === null) {
        summary.push(joined);
      } else {
        current.blocks.push({ type: 'paragraph', text: joined });
      }
      paragraph = [];
    }
    if (list !== null) {
      if (current !== null) {
        current.blocks.push({ type: 'list', items: list });
      } else {
        summary.push(...list);
      }
      list = null;
    }
    if (table !== null) {
      if (current !== null) {
        current.blocks.push({ type: 'table', header: table.header, rows: table.rows });
      }
      table = null;
    }
  };

  let i = 0;
  while (i < lines.length) {
    const lineNo = i + 1;
    const raw = lines[i];
    const line = raw.trim();

    // コードブロック
    if (FENCE.test(line)) {
      flushText();
      const isFlow = FLOW_FENCE.test(line) && flowText === null;
      const body: string[] = [];
      i++;
      while (i < lines.length && !FENCE.test(lines[i].trim())) {
        body.push(lines[i]);
        i++;
      }
      i++; // 閉じの ```
      if (isFlow) {
        flowText = body.join('\n');
        flowLine = lineNo;
      } else if (current !== null) {
        current.blocks.push({ type: 'code', text: body.join('\n') });
      }
      continue;
    }

    if (line === '') {
      flushText();
      i++;
      continue;
    }

    const h1 = /^#\s+(.+)$/.exec(line);
    if (h1 && title === '' && current === null) {
      flushText();
      title = h1[1].trim();
      i++;
      continue;
    }

    const h2 = /^##\s+(.+)$/.exec(line);
    if (h2) {
      flushText();
      current = { name: h2[1].trim(), line: lineNo, blocks: [], notes: [] };
      sections.push(current);
      i++;
      continue;
    }

    const note = /^>\s*(未決|メモ)\s*[:：]\s*(.*)$/.exec(line) ?? /^>\s*()(.*)$/.exec(line);
    if (note) {
      flushText();
      const kind: NoteKind = note[1] === '未決' ? 'open' : 'memo';
      const item: Note = { kind, text: note[2].trim(), line: lineNo };
      if (item.text !== '') {
        (current?.notes ?? globalNotes).push(item);
      }
      i++;
      continue;
    }

    if (current === null) {
      // 最初の `##` より前は、説明の段落とリストだけを読む
      const bullet = /^[-*]\s+(.*)$/.exec(line);
      if (bullet) {
        if (paragraph.length > 0) {
          flushText();
        }
        list = list ?? [];
        list.push(bullet[1].trim());
      } else if (!/^#{3,}\s/.test(line)) {
        paragraph.push(line);
      }
      i++;
      continue;
    }

    const block = parseLineBlock(line);
    if (block !== null) {
      flushText();
      current.blocks.push(block);
      i++;
      continue;
    }

    if (line.startsWith('|')) {
      if (paragraph.length > 0 || list !== null) {
        flushText();
      }
      table = table ?? { header: null, rows: [], sawSeparator: false };
      const cells = splitRow(line);
      if (cells.every((c) => /^:?-{1,}:?$/.test(c))) {
        // 区切りの行の前の 1 行を見出しにする
        if (!table.sawSeparator && table.header === null && table.rows.length === 1) {
          table.header = table.rows.pop() ?? null;
        }
        table.sawSeparator = true;
      } else {
        table.rows.push(cells);
      }
      i++;
      continue;
    }

    const bullet = /^[-*]\s+(.*)$/.exec(line);
    if (bullet) {
      if (paragraph.length > 0 || table !== null) {
        flushText();
      }
      list = list ?? [];
      list.push(bullet[1].trim());
      i++;
      continue;
    }

    if (list !== null || table !== null) {
      flushText();
    }
    paragraph.push(line);
    i++;
  }
  flushText();

  const parsed = flowText === null ? null : parseFlow(flowText);
  const flowIssues = (parsed?.issues ?? []).map((issue) => ({
    line: issue.line + (flowLine ?? 0),
    message: issue.message,
  }));

  return {
    title,
    summary,
    flow: parsed?.flow ?? { screens: [], links: [], starts: [] },
    flowLine,
    flowIssues,
    sections,
    notes: globalNotes,
  };
}

/** 1 行で 1 つになる部品（入力欄・ボタン・画像など） */
function parseLineBlock(line: string): Block | null {
  const heading = /^#{3,}\s+(.+)$/.exec(line);
  if (heading) {
    return { type: 'heading', text: heading[1].trim() };
  }
  const field = /^\[(入力|複数行|選択|チェック)\s*[:：]\s*(.+)\]$/.exec(line);
  if (field) {
    const body = field[2].trim();
    switch (field[1]) {
      case '入力':
        return { type: 'input', label: body, multiline: false };
      case '複数行':
        return { type: 'input', label: body, multiline: true };
      case 'チェック':
        return { type: 'checkbox', label: body };
      default: {
        const [label, ...options] = body.split('|').map((s) => s.trim());
        return { type: 'select', label, options: options.filter((o) => o !== '') };
      }
    }
  }
  const image = /^!\[([^\]]*)\]$/.exec(line);
  if (image) {
    return { type: 'image', alt: image[1].trim() };
  }
  const button = /^\(([^()]+)\)$/.exec(line) ?? /^（([^（）]+)）$/.exec(line);
  if (button) {
    return { type: 'button', label: button[1].trim() };
  }
  return null;
}

/** 段落の行をつなぐ。日本語の文のあいだには空白を入れない */
function joinLines(lines: string[]): string {
  return lines.reduce((acc, line) => {
    if (acc === '') {
      return line;
    }
    const asciiEdge = /[\x21-\x7e]$/.test(acc) && /^[\x21-\x7e]/.test(line);
    return asciiEdge ? `${acc} ${line}` : `${acc}${line}`;
  }, '');
}

function splitRow(line: string): string[] {
  let body = line.trim();
  if (body.startsWith('|')) {
    body = body.slice(1);
  }
  if (body.endsWith('|')) {
    body = body.slice(0, -1);
  }
  return body.split('|').map((c) => c.trim());
}

/** 流れの画面に合う中身を探す（名前でも key でもよい） */
export function sectionFor(spec: Spec, key: string): Section | undefined {
  const screen = spec.flow.screens.find((s) => s.key === key);
  if (screen === undefined) {
    return undefined;
  }
  return spec.sections.find((s) => s.name === screen.name) ?? spec.sections.find((s) => s.name === screen.key);
}
