// 流れをグラフとして見る（開始の画面・たどり着ける画面・最短の道）。

import type { Flow, FlowLink } from './flow.ts';

/** 開始の画面。書いていなければ最初の画面から始める */
export function effectiveStarts(flow: Flow): string[] {
  if (flow.starts.length > 0) {
    return flow.starts;
  }
  return flow.screens.length > 0 ? [flow.screens[0].key] : [];
}

/**
 * 開始の画面から、つながりをたどって最初に着く道（つながりの並び）を画面ごとに返す。
 * 開始の画面は空の道。たどり着けない画面は入らない。
 * 「戻る」は行き先が決まらないので、たどらない。
 */
export function shortestPaths(flow: Flow): Map<string, FlowLink[]> {
  const paths = new Map<string, FlowLink[]>();
  const queue: string[] = [];
  for (const key of effectiveStarts(flow)) {
    if (!paths.has(key)) {
      paths.set(key, []);
      queue.push(key);
    }
  }
  while (queue.length > 0) {
    const key = queue.shift() as string;
    const base = paths.get(key) ?? [];
    for (const link of flow.links) {
      if (link.from !== key || link.to === null || paths.has(link.to)) {
        continue;
      }
      paths.set(link.to, [...base, link]);
      queue.push(link.to);
    }
  }
  return paths;
}
