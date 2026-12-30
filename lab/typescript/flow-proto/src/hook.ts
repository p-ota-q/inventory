// Claude Code の PostToolUse フック。
// `*.flow.md` を書き換えたら check を走らせ、エラーと注意があれば Claude に返す（終了コード 2）。
// 標準入力のイベントの JSON から、書き換えたファイルの場所だけを読む。

import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { checkSpec, formatFindings } from './check.ts';
import { parseSpec } from './spec.ts';

export interface HookResult {
  code: number;
  stderr: string;
}

/** フックの入力（JSON の文字列）から結果を作る。ファイルの読み込みは外から渡す */
export function runHook(input: string, read: (path: string) => string): HookResult {
  let event: unknown;
  try {
    event = JSON.parse(input);
  } catch {
    return { code: 0, stderr: '' };
  }
  const path = filePathOf(event);
  if (path === null || !/\.flow\.md$/i.test(path)) {
    return { code: 0, stderr: '' };
  }
  let text: string;
  try {
    text = read(path);
  } catch {
    return { code: 0, stderr: '' };
  }
  const findings = checkSpec(parseSpec(text)).filter((f) => f.level !== 'info');
  if (findings.length === 0) {
    return { code: 0, stderr: '' };
  }
  return {
    code: 2,
    stderr: `flow-proto check で直したほうがよい所があります:\n${formatFindings(path, findings)}\n`,
  };
}

function filePathOf(event: unknown): string | null {
  if (typeof event !== 'object' || event === null) {
    return null;
  }
  const input = (event as { tool_input?: unknown }).tool_input;
  if (typeof input !== 'object' || input === null) {
    return null;
  }
  const path = (input as { file_path?: unknown }).file_path;
  return typeof path === 'string' ? path : null;
}

if (process.argv[1] !== undefined && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) {
  const input = readFileSync(0, 'utf8');
  const result = runHook(input, (path) => readFileSync(path, 'utf8'));
  if (result.stderr !== '') {
    process.stderr.write(result.stderr);
  }
  process.exitCode = result.code;
}
