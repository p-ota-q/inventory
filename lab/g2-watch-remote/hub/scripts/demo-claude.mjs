#!/usr/bin/env node
// Claude Code の画面を、本物の会話を出さずに確かめるための作り物（README の画像を撮るのに使う）。
//
// - 作り物の会話の記録を <出力先>/projects/C--dev-demo-app/ に書く（CLAUDE_CONFIG_DIR に渡す）
// - Even Terminal の代わりに、承認を 1 件待っているふりをするサーバーを 127.0.0.1:3499 で動かす
//
// 使い方:
//   node scripts/demo-claude.mjs <出力先のフォルダ>
//   （別の窓で）CLAUDE_CONFIG_DIR=<出力先> G2_ET_URL=http://127.0.0.1:3499 G2_ET_TOKEN=demo npm run dev

import { createServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2];
if (!out) {
  console.error('使い方: node scripts/demo-claude.mjs <出力先のフォルダ>');
  process.exit(1);
}

const SESSION_ID = '0d5e7c1a-2b3c-4d5e-8f60-718293a4b5c6';
const PORT = 3499;
const TOKEN = 'demo';

const start = Date.parse('2026-12-11T09:00:00+09:00');
let minute = 0;
const at = () => new Date(start + minute++ * 60_000).toISOString();
const cwd = 'C:\\dev\\demo-app';

const user = (text) => ({ type: 'user', cwd, timestamp: at(), message: { role: 'user', content: text } });
const say = (text) => ({ type: 'assistant', timestamp: at(), message: { content: [{ type: 'text', text }] } });
const tool = (name, input) => ({ type: 'assistant', timestamp: at(), message: { content: [{ type: 'tool_use', name, input } ] } });

const records = [
  { type: 'custom-title', customTitle: 'ログイン画面のテスト' },
  user('ログイン画面に、パスワードを間違えたときのテストを足して'),
  say('ログイン画面のテストを確認します。'),
  tool('Read', { file_path: 'C:\\dev\\demo-app\\src\\login.test.ts' }),
  tool('Grep', { pattern: 'invalidPassword' }),
  say('パスワードが違うときの表示を確かめるテストがありません。次の 2 件を足します。\n1. エラーの文が出る\n2. 5 回間違えると、しばらくログインできない'),
  tool('Edit', { file_path: 'C:\\dev\\demo-app\\src\\login.test.ts' }),
  tool('Bash', { command: 'npm test -- login' }),
  say('テストは 12 件すべて通りました。'),
  user('いいね。コミットして push して'),
  say('変更をコミットして、main に push します。'),
  tool('Bash', { command: 'git add src/login.test.ts && git commit -m "test: パスワードを間違えたときのテストを足す"' }),
  tool('Bash', { command: 'git push origin main' }),
];

const dir = join(out, 'projects', 'C--dev-demo-app');
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, `${SESSION_ID}.jsonl`), records.map((record) => JSON.stringify(record)).join('\n') + '\n');
console.log(`作り物の会話: ${join(dir, `${SESSION_ID}.jsonl`)}`);

// ── Even Terminal のふり ──
let pending = true;
const permission = {
  type: 'permission_request',
  toolName: 'Bash',
  description: 'git push origin main',
  detail: 'git push origin main',
  options: [
    { text: 'Yes', key: 'allow' },
    { text: "Yes, and don't ask again", key: 'allowAlways' },
    { text: 'No', key: 'deny' },
  ],
};

const json = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};

createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.headers.authorization !== `Bearer ${TOKEN}`) return json(res, 401, { error: 'auth' });
  const sessionId = url.searchParams.get('sessionId');
  if (url.pathname === '/api/status') {
    if (sessionId !== SESSION_ID) return json(res, 404, { error: 'Session not found' });
    return json(res, 200, { state: pending ? 'awaiting' : 'busy', sessionId });
  }
  if (url.pathname === '/api/messages') {
    const messages = [{ id: 1, type: 'status', state: 'busy' }];
    if (pending) messages.push({ id: 2, ...permission });
    else messages.push({ id: 2, ...permission }, { id: 3, type: 'permission_result', decision: 'allowed' });
    return json(res, 200, { messages, state: pending ? 'awaiting' : 'busy', sessionId });
  }
  if (req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      console.log(`${url.pathname} ${body}`);
      if (url.pathname === '/api/permission-response') pending = false;
      json(res, 200, { ok: true });
    });
    return;
  }
  json(res, 404, { error: 'not_found' });
}).listen(PORT, '127.0.0.1', () => console.log(`Even Terminal のふり: http://127.0.0.1:${PORT}（合言葉 ${TOKEN}）`));
