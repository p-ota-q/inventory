// 流れの文字（Figma の Flow Sketch の書き出しなど）から、.flow.md のたたき台を作る。
// 流れはそのまま ```flow に入れ、画面ごとに見出しと、その画面から出るつながりのボタンを置く。

import { displayLabel, flowSource, parseFlow } from './flow.ts';
import type { ParseIssue } from './flow.ts';

export type SkeletonResult =
  | { ok: true; markdown: string; screens: number; links: number }
  | { ok: false; issues: ParseIssue[]; message: string };

const DEFAULT_SUMMARY = '流れの文字から作ったたたき台。各画面の中身（入力欄・表・メモ）は、これから書き足す。';

/**
 * 流れの文字から .flow.md を作る。
 * 渡した文字が .flow.md なら、その流れのコードブロックだけを使う。
 * 読めない行があれば作らない（行の番号は渡した文字での番号）。
 */
export function skeletonFromFlow(text: string, title: string): SkeletonResult {
  const source = flowSource(text);
  const { flow, issues } = parseFlow(source.text);
  if (issues.length > 0) {
    const lines = issues.map((issue) => ({ ...issue, line: issue.line + source.lineOffset }));
    return { ok: false, issues: lines, message: '流れに読めない行があります' };
  }
  if (flow.screens.length === 0) {
    return { ok: false, issues: [], message: '流れに画面が 1 つもありません' };
  }
  const body = source.text.replace(/^\s*\n/, '').replace(/\s+$/, '');
  const out: string[] = [`# ${oneLine(title)}`, '', DEFAULT_SUMMARY, '', '```flow', body, '```'];
  for (const screen of flow.screens) {
    out.push('', `## ${screen.name}`);
    const buttons = flow.links.filter((l) => l.from === screen.key).map((l) => `(${displayLabel(l, flow)})`);
    if (buttons.length > 0) {
      out.push('', ...buttons);
    }
  }
  return { ok: true, markdown: `${out.join('\n')}\n`, screens: flow.screens.length, links: flow.links.length };
}

function oneLine(text: string): string {
  return text.replace(/\s*\r?\n\s*/g, ' ').trim();
}
