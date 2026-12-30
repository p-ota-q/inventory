// プロトタイプの元の Markdown を調べ、作る前に直したほうがよい所を知らせる。

import { effectiveStarts, shortestPaths } from './graph.ts';
import { sectionFor } from './spec.ts';
import type { Spec } from './spec.ts';

/** error: 直さないと形が崩れる、warning: たぶん間違い、info: 確かめるとよい */
export type Level = 'error' | 'warning' | 'info';

export interface Finding {
  level: Level;
  /** ファイルの行の番号（ファイル全体のことなら null） */
  line: number | null;
  message: string;
}

export function checkSpec(spec: Spec): Finding[] {
  const findings: Finding[] = [];
  const { flow } = spec;

  if (spec.flowLine === null) {
    findings.push({
      level: 'error',
      line: null,
      message: '流れのコードブロック（```flow）がありません',
    });
    return findings;
  }

  for (const issue of spec.flowIssues) {
    findings.push({ level: 'error', line: issue.line, message: issue.message });
  }

  if (flow.screens.length === 0) {
    findings.push({ level: 'error', line: spec.flowLine, message: '流れに画面が 1 つもありません' });
    return findings;
  }

  const nameOf = (key: string): string => flow.screens.find((s) => s.key === key)?.name ?? key;

  if (flow.starts.length === 0) {
    findings.push({
      level: 'warning',
      line: spec.flowLine,
      message: `開始（[*] --> 画面）がないので、最初の画面「${nameOf(effectiveStarts(flow)[0])}」から始めます`,
    });
  }

  // 中身の見出しが流れの画面に合うか
  const known = new Set<string>();
  for (const screen of flow.screens) {
    known.add(screen.name);
    known.add(screen.key);
  }
  const seen = new Set<string>();
  for (const section of spec.sections) {
    if (!known.has(section.name)) {
      findings.push({
        level: 'error',
        line: section.line,
        message: `「${section.name}」は流れにない画面です（名前の書き間違いかもしれません）`,
      });
      continue;
    }
    const screen = flow.screens.find((s) => s.name === section.name || s.key === section.name);
    const id = screen?.key ?? section.name;
    if (seen.has(id)) {
      findings.push({
        level: 'warning',
        line: section.line,
        message: `「${section.name}」の中身が 2 回あります。最初のものを使います`,
      });
    }
    seen.add(id);
  }

  const reachable = shortestPaths(flow);
  for (const screen of flow.screens) {
    const section = sectionFor(spec, screen.key);
    const line = section?.line ?? spec.flowLine;
    if (!reachable.has(screen.key)) {
      findings.push({
        level: 'warning',
        line,
        message: `「${screen.name}」には開始の画面からたどり着けません`,
      });
    }
    const out = flow.links.filter((l) => l.from === screen.key);
    if (out.length === 0) {
      findings.push({
        level: 'info',
        line,
        message: `「${screen.name}」は行き止まりです（終わりの画面なら問題ありません）`,
      });
    }
    if (section === undefined) {
      findings.push({
        level: 'info',
        line: spec.flowLine,
        message: `「${screen.name}」の中身（## ${screen.name}）がありません。ボタンだけの画面になります`,
      });
    }
    // 同じ画面に、同じ文言で行き先の違うボタンがある
    const byLabel = new Map<string, string>();
    for (const link of out) {
      if (link.label === '') {
        continue;
      }
      const target = `${link.kind}:${link.to ?? ''}`;
      const prev = byLabel.get(link.label);
      if (prev !== undefined && prev !== target) {
        findings.push({
          level: 'warning',
          line,
          message: `「${screen.name}」に「${link.label}」というボタンが 2 つあり、行き先が違います`,
        });
      }
      byLabel.set(link.label, target);
    }
  }

  return findings;
}

/** `ファイル:行: レベル: 内容` の形にする（エディタで飛べる形） */
export function formatFindings(file: string, findings: Finding[]): string {
  const label: Record<Level, string> = { error: 'エラー', warning: '注意', info: '情報' };
  return findings
    .map((f) => `${file}${f.line === null ? '' : `:${f.line}`}: ${label[f.level]}: ${f.message}`)
    .join('\n');
}
