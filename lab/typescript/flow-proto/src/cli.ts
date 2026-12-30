#!/usr/bin/env node
// flow-proto のコマンド。Node の型の取り除き（22.18 以上）で、ビルドせずに動く。
//
//   node src/cli.ts build  <ファイル.flow.md> [-o 出力.html] [--frame phone|wide]
//   node src/cli.ts check  <ファイル.flow.md> [--strict]
//   node src/cli.ts scenarios <ファイル.flow.md> [-o 出力.md]
//   node src/cli.ts init   [ファイル.flow.md] [--from 流れの文字] [--title 名前]
//   node src/cli.ts gallery <フォルダー> -o <出力フォルダー> [--strict] [--source-base URL] [--home URL]

import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { checkSpec, formatFindings } from './check.ts';
import type { Finding } from './check.ts';
import { readEntries, writeGallery } from './gallery.ts';
import { renderHtml } from './render.ts';
import type { Frame } from './render.ts';
import { toScenarios } from './scenarios.ts';
import { skeletonFromFlow } from './skeleton.ts';
import { parseSpec } from './spec.ts';

const USAGE = `使い方:
  flow-proto build <ファイル.flow.md> [-o 出力.html] [--frame phone|wide]
      1 つで動く HTML を作る（出力を省くと、同じ場所に .html で作る）
  flow-proto check <ファイル.flow.md> [--strict]
      直したほうがよい所を知らせる（エラーがあれば終了コード 1、--strict なら注意でも 1）
  flow-proto scenarios <ファイル.flow.md> [-o 出力.md]
      つながりごとの Given / When / Then のたたき台を書き出す（出力を省くと画面に出す）
  flow-proto init [ファイル.flow.md] [--from 流れの文字のファイル] [--title 名前]
      書き方の見本を置く（既定は prototype.flow.md。あれば上書きしない）
      --from を付けると、流れの文字（Figma の Flow Sketch の書き出しなど）から、
      画面ごとの見出しとボタンを置いたたたき台を作る（- なら標準入力から読む）
  flow-proto gallery <フォルダー> -o <出力フォルダー> [--strict] [--source-base URL] [--home URL]
      フォルダーの *.flow.md を全部 HTML にし、一覧のページ（index.html）を作る
      （エラーがあれば作らない。--strict か環境変数 SITE_STRICT=1 なら注意でも作らない）`;

export interface CliIo {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

const defaultIo: CliIo = {
  stdout: (text) => process.stdout.write(text),
  stderr: (text) => process.stderr.write(text),
};

/** 終了コードを返す（テストしやすいよう process.exit は呼ばない） */
export function runCli(argv: string[], io: CliIo = defaultIo): number {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        out: { type: 'string', short: 'o' },
        frame: { type: 'string' },
        strict: { type: 'boolean' },
        'source-base': { type: 'string' },
        home: { type: 'string' },
        from: { type: 'string' },
        title: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
      },
    });
  } catch (error) {
    io.stderr(`${(error as Error).message}\n\n${USAGE}\n`);
    return 2;
  }
  const { values, positionals } = parsed;
  const [command, file] = positionals;
  if (values.help === true || command === undefined) {
    io.stdout(`${USAGE}\n`);
    return command === undefined && values.help !== true ? 2 : 0;
  }

  if (command === 'init') {
    const target = file ?? 'prototype.flow.md';
    if (existsSync(target)) {
      io.stderr(`${target} はもうあるので、上書きしません\n`);
      return 1;
    }
    if (values.from !== undefined) {
      return runInitFrom(target, values.from, values.title, io);
    }
    writeFileSync(target, readExample(), 'utf8');
    io.stdout(`${target} に見本を置きました\n`);
    return 0;
  }

  if (command === 'gallery') {
    return runGallery(file, values, io);
  }

  if (!['build', 'check', 'scenarios'].includes(command)) {
    io.stderr(`知らないコマンドです: ${command}\n\n${USAGE}\n`);
    return 2;
  }
  if (file === undefined) {
    io.stderr(`ファイルを指定してください\n\n${USAGE}\n`);
    return 2;
  }
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    io.stderr(`${file} を読めません\n`);
    return 1;
  }
  const spec = parseSpec(text);
  const findings = checkSpec(spec);
  const errors = findings.filter((f) => f.level === 'error');

  if (command === 'check') {
    if (findings.length === 0) {
      io.stdout(`${file}: 問題は見つかりませんでした\n`);
      return 0;
    }
    io.stdout(`${formatFindings(file, findings)}\n${summaryLine(findings)}\n`);
    const failed = errors.length > 0 || (values.strict === true && findings.some((f) => f.level === 'warning'));
    return failed ? 1 : 0;
  }

  if (command === 'scenarios') {
    const md = toScenarios(spec);
    if (values.out === undefined) {
      io.stdout(md);
    } else {
      writeFileSync(values.out, md, 'utf8');
      io.stdout(`${values.out} に書き出しました\n`);
    }
    return 0;
  }

  // build
  if (errors.length > 0) {
    io.stderr(`${formatFindings(file, errors)}\nエラーがあるので作りませんでした\n`);
    return 1;
  }
  const frame = values.frame ?? 'wide';
  if (frame !== 'phone' && frame !== 'wide') {
    io.stderr(`--frame は phone か wide です: ${frame}\n`);
    return 2;
  }
  const out = values.out ?? join(dirname(file), `${basename(file).replace(/(\.flow)?\.md$/i, '')}.html`);
  writeFileSync(out, renderHtml(spec, { frame: frame as Frame }), 'utf8');
  const warnings = findings.filter((f) => f.level === 'warning');
  if (warnings.length > 0) {
    io.stderr(`${formatFindings(file, warnings)}\n`);
  }
  io.stdout(`${out} を作りました（画面 ${spec.flow.screens.length}・つながり ${spec.flow.links.length}）\n`);
  return 0;
}

function runGallery(
  dir: string | undefined,
  values: { out?: string; strict?: boolean; 'source-base'?: string; home?: string },
  io: CliIo,
): number {
  if (dir === undefined || values.out === undefined) {
    io.stderr(`フォルダーと -o（出力先）を指定してください\n\n${USAGE}\n`);
    return 2;
  }
  let entries;
  try {
    entries = readEntries(dir);
  } catch (error) {
    io.stderr(`${(error as Error).message}\n`);
    return 1;
  }
  if (entries.length === 0) {
    io.stderr(`${dir} に .flow.md がありません\n`);
    return 1;
  }
  const strict = values.strict === true || process.env.SITE_STRICT === '1';
  let failed = false;
  for (const entry of entries) {
    const bad = entry.findings.filter((f) => f.level === 'error' || (strict && f.level === 'warning'));
    if (bad.length > 0) {
      io.stderr(`${formatFindings(join(dir, entry.file), bad)}\n`);
      failed = true;
    }
  }
  if (failed) {
    io.stderr('直す所があるので、一覧を作りませんでした\n');
    return 1;
  }
  const result = writeGallery(entries, values.out, { sourceBase: values['source-base'], homeHref: values.home });
  io.stdout(`${values.out} に見本 ${entries.length} 件と一覧を作りました（ファイル ${result.files.length}）\n`);
  return 0;
}

function runInitFrom(target: string, from: string, title: string | undefined, io: CliIo): number {
  let text: string;
  try {
    text = readFileSync(from === '-' ? 0 : from, 'utf8');
  } catch {
    io.stderr(`${from} を読めません\n`);
    return 1;
  }
  const name = title ?? basename(target).replace(/(\.flow)?\.md$/i, '');
  const result = skeletonFromFlow(text, name);
  if (!result.ok) {
    const errors: Finding[] = result.issues.map((issue) => ({ level: 'error', line: issue.line, message: issue.message }));
    const head = errors.length > 0 ? `${formatFindings(from, errors)}\n` : '';
    io.stderr(`${head}${result.message}。作りませんでした\n`);
    return 1;
  }
  writeFileSync(target, result.markdown, 'utf8');
  io.stdout(`${target} にたたき台を置きました（画面 ${result.screens}・つながり ${result.links}）\n`);
  return 0;
}

function summaryLine(findings: Finding[]): string {
  const count = (level: Finding['level']): number => findings.filter((f) => f.level === level).length;
  return `エラー ${count('error')}・注意 ${count('warning')}・情報 ${count('info')}`;
}

function readExample(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  return readFileSync(join(here, '..', 'examples', 'lending.flow.md'), 'utf8');
}

// 直接動かしたときだけ実行する（テストから import したときは動かさない）
// npm の bin のようにリンクから動かしたときも、元のファイルの場所で比べる
if (process.argv[1] !== undefined && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) {
  process.exitCode = runCli(process.argv.slice(2));
}
