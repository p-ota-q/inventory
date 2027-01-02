#!/usr/bin/env node
/**
 * オーケストレーターが、セッションの様子を短く読むためのスクリプト。G2 の画面に合わせて 1 件 1 行で出す。
 *
 *   node status.mjs pc     PC の Claude Code のセッション（claude agents --json と、会話の記録の終わり）
 *   node status.mjs cloud  オーケストレーターが立てた・指示を足したクラウドのセッション（guard.mjs の記録）
 *
 * 会話の記録からは、最後の指示と最後の返事の文だけを取り出す（ツールの結果は出さない）。
 */
import { spawnSync } from 'node:child_process';
import { closeSync, existsSync, openSync, readdirSync, readFileSync, readSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ledgerPath } from './guard.mjs';

const TAIL_BYTES = 512 * 1024;

export function clip(text, max) {
  const flat = String(text ?? '').replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

/** 指示の文から、仕組みの差し込み（system-reminder など）を外す */
export function cleanPrompt(text) {
  const command = /<command-name>([^<]*)<\/command-name>/.exec(text)?.[1];
  if (command) return command.trim();
  return text
    .replace(/<(system-reminder|local-command-stdout|local-command-stderr|local-command-caveat|bash-stdout|bash-stderr)>[\s\S]*?<\/\1>/g, '')
    .replace(/<bash-input>([\s\S]*?)<\/bash-input>/g, '! $1')
    .trim();
}

/** 会話の記録の行から、最後の指示と最後の返事を取り出す */
export function lastTurn(lines) {
  let prompt = '';
  let reply = '';
  for (const line of lines) {
    let record;
    try {
      record = JSON.parse(line);
    } catch {
      continue;
    }
    const content = record?.message?.content;
    if (record.type === 'user' && !record.isMeta) {
      const texts = typeof content === 'string'
        ? [content]
        : Array.isArray(content)
          ? content.filter((b) => b?.type === 'text' && typeof b.text === 'string').map((b) => b.text)
          : [];
      const text = cleanPrompt(texts.join('\n'));
      if (text) {
        prompt = text;
        reply = '';
      }
    } else if (record.type === 'assistant' && Array.isArray(content)) {
      const text = content.filter((b) => b?.type === 'text' && typeof b.text === 'string').map((b) => b.text).join('\n').trim();
      if (text) reply = text;
    }
  }
  return { prompt, reply };
}

function readTail(path) {
  const size = statSync(path).size;
  const start = Math.max(0, size - TAIL_BYTES);
  const fd = openSync(path, 'r');
  try {
    const buffer = Buffer.alloc(size - start);
    readSync(fd, buffer, 0, buffer.length, start);
    const lines = buffer.toString('utf8').split('\n');
    if (start > 0) lines.shift();
    return lines;
  } finally {
    closeSync(fd);
  }
}

function findTranscript(projectsDir, sessionId) {
  let dirs = [];
  try {
    dirs = readdirSync(projectsDir);
  } catch {
    return null;
  }
  for (const dir of dirs) {
    const path = join(projectsDir, dir, `${sessionId}.jsonl`);
    if (existsSync(path)) return path;
  }
  return null;
}

export function ago(ms, now = Date.now()) {
  const minutes = Math.floor((now - ms) / 60_000);
  if (minutes < 1) return 'いま';
  if (minutes < 60) return `${minutes} 分前`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} 時間前`;
  return `${Math.round(hours / 24)} 日前`;
}

const STATE = { busy: '作業中', idle: '待ち', waiting: '返事待ち' };

export function formatPcSession(session, turn, updatedAt, now = Date.now()) {
  const name = clip(session.name || turn.prompt || session.sessionId, 20);
  const state = STATE[session.status] ?? session.status ?? '?';
  const parts = [`・${name}`, state, basename(session.cwd ?? '')];
  if (turn.prompt) parts.push(`指示: ${clip(turn.prompt, 24)}`);
  if (turn.reply) parts.push(`返事: ${clip(turn.reply, 40)}`);
  if (updatedAt) parts.push(ago(updatedAt, now));
  return parts.join('｜');
}

function pc() {
  const result = spawnSync('claude', ['agents', '--json'], { encoding: 'utf8', timeout: 60_000, windowsHide: true });
  if (result.status !== 0) {
    console.log(`PC のセッションを読めませんでした（claude agents --json: ${clip(result.stderr || result.error?.message, 80)}）`);
    process.exitCode = 1;
    return;
  }
  let sessions = [];
  try {
    sessions = JSON.parse(result.stdout);
  } catch {
    console.log('PC のセッションの一覧を読めませんでした');
    process.exitCode = 1;
    return;
  }
  const projectsDir = join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects');
  const rows = sessions.map((session) => {
    const path = session.sessionId ? findTranscript(projectsDir, session.sessionId) : null;
    let turn = { prompt: '', reply: '' };
    let updatedAt = session.startedAt ?? 0;
    if (path) {
      try {
        turn = lastTurn(readTail(path));
        updatedAt = statSync(path).mtimeMs;
      } catch {
        // 読めなければ、一覧の中身だけで出す
      }
    }
    return { session, turn, updatedAt };
  });
  rows.sort((a, b) => b.updatedAt - a.updatedAt);
  const busy = rows.filter((r) => r.session.status === 'busy').length;
  console.log(`PC のセッション ${rows.length} 件（作業中 ${busy}）`);
  for (const row of rows.slice(0, 15)) console.log(formatPcSession(row.session, row.turn, row.updatedAt));
}

/** 記録の行を、セッションごとにまとめる（新しい順） */
export function summarizeLedger(lines) {
  const sessions = new Map();
  let unknown = 0;
  for (const line of lines) {
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    if (!entry.sessionId) {
      unknown++;
      continue;
    }
    const s = sessions.get(entry.sessionId) ?? { id: entry.sessionId, sends: 0, createdAt: null, lastAt: entry.at, failed: 0 };
    if (entry.kind === 'create') {
      s.createdAt = entry.at;
      s.title = entry.name || entry.text;
      s.repo = entry.repo;
      s.url = entry.url;
    } else {
      s.sends++;
      s.title ??= entry.text;
    }
    if (!entry.ok) s.failed++;
    s.lastAt = entry.at;
    sessions.delete(entry.sessionId);
    sessions.set(entry.sessionId, s);
  }
  return { sessions: [...sessions.values()].reverse(), unknown };
}

function when(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '?' : `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function formatCloudSession(s) {
  const parts = [`・${clip(s.title ?? '(名前なし)', 20)}`, `…${s.id.slice(-6)}`];
  if (s.repo) parts.push(s.repo);
  parts.push(s.createdAt ? `立てた ${when(s.createdAt)}` : 'ほかで立てたもの');
  if (s.sends) parts.push(`指示 ${s.sends} 回（最後 ${when(s.lastAt)}）`);
  if (s.failed) parts.push(`失敗 ${s.failed}`);
  return parts.join('｜');
}

function cloud() {
  const path = ledgerPath();
  if (!existsSync(path)) {
    console.log('クラウドのセッションの記録はまだありません（オーケストレーターが立てた・指示を足したものだけ記録します）');
    return;
  }
  const { sessions, unknown } = summarizeLedger(readFileSync(path, 'utf8').split('\n').filter(Boolean));
  console.log(`クラウドのセッション ${sessions.length} 件（記録: ${path}）`);
  for (const s of sessions.slice(0, 10)) console.log(formatCloudSession(s));
  if (unknown) console.log(`（ID が分からなかった記録 ${unknown} 件。claude.ai/code で確かめてください）`);
}

function main() {
  const what = process.argv[2];
  if (what === 'pc') pc();
  else if (what === 'cloud') cloud();
  else {
    console.log('使い方: node status.mjs pc | cloud');
    process.exitCode = 2;
  }
}

const self = fileURLToPath(import.meta.url);
const invoked = process.argv[1] ? resolve(process.argv[1]) : '';
if (process.platform === 'win32' ? invoked.toLowerCase() === self.toLowerCase() : invoked === self) main();
