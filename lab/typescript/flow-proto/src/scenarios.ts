// つながりごとに、受け入れ条件とテストのシナリオのたたき台（Given / When / Then）を作る。
// 人が読んで直す前提の下書き。決まっていないことは「確かめること」に並べる。

import { displayLabel } from './flow.ts';
import type { FlowLink } from './flow.ts';
import { shortestPaths } from './graph.ts';
import { sectionFor } from './spec.ts';
import type { Spec } from './spec.ts';

export function toScenarios(spec: Spec): string {
  const { flow } = spec;
  const nameOf = (key: string | null): string => flow.screens.find((s) => s.key === key)?.name ?? key ?? '';
  const paths = shortestPaths(flow);
  const out: string[] = [];

  out.push(`# ${spec.title === '' ? '画面の流れ' : spec.title}: シナリオのたたき台`);
  out.push('');
  out.push('流れの文字から機械で作った下書き。');
  out.push('文言と条件は人が確かめて直す。');

  // 開始の画面から近い順に並べる（たどり着けない画面は最後）
  const order = [...flow.screens].sort((a, b) => {
    const pa = paths.get(a.key)?.length ?? Number.MAX_SAFE_INTEGER;
    const pb = paths.get(b.key)?.length ?? Number.MAX_SAFE_INTEGER;
    return pa - pb;
  });

  let count = 0;
  for (const screen of order) {
    const links = flow.links.filter((l) => l.from === screen.key);
    if (links.length === 0) {
      continue;
    }
    out.push('');
    out.push(`## ${screen.name}`);
    const path = paths.get(screen.key);
    for (const link of links) {
      count++;
      const label = displayLabel(link, flow);
      out.push('');
      out.push(`### ${count}. ${screen.name}で「${label}」`);
      out.push('');
      out.push(`- Given: 「${screen.name}」を開いている`);
      if (path !== undefined && path.length > 0) {
        out.push(`  （開き方: ${describePath(path, nameOf, flow)}）`);
      } else if (path === undefined) {
        out.push('  （開始の画面からたどり着けない。流れを確かめる）');
      }
      out.push(`- When: 「${label}」を押す`);
      out.push(`- Then: ${thenText(link, nameOf)}`);
    }
    const section = sectionFor(spec, screen.key);
    const open = section?.notes.filter((n) => n.kind === 'open') ?? [];
    if (open.length > 0) {
      out.push('');
      out.push('確かめること（未決）');
      out.push('');
      for (const note of open) {
        out.push(`- ${note.text}`);
      }
    }
  }

  const globalOpen = spec.notes.filter((n) => n.kind === 'open');
  if (globalOpen.length > 0) {
    out.push('');
    out.push('## 全体で確かめること（未決）');
    out.push('');
    for (const note of globalOpen) {
      out.push(`- ${note.text}`);
    }
  }

  return `${out.join('\n')}\n`;
}

function thenText(link: FlowLink, nameOf: (key: string | null) => string): string {
  switch (link.kind) {
    case 'back':
      return '前の画面に戻る';
    case 'overlay':
      return `「${nameOf(link.to)}」が上に重なって開く`;
    default:
      return `「${nameOf(link.to)}」が開く`;
  }
}

function describePath(
  path: FlowLink[],
  nameOf: (key: string | null) => string,
  flow: Spec['flow'],
): string {
  const steps = path.map((link) => `「${displayLabel(link, flow)}」`);
  return `${nameOf(path[0].from)}から${steps.join('→')}`;
}
