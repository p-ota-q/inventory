#!/usr/bin/env node
// Claude Code の画面を、本物の会話を出さずに確かめるための作り物（README の画像を撮るのに使う）。
//
// - 作り物の会話の記録を <出力先>/projects/C--dev-demo-app/ に書く（CLAUDE_CONFIG_DIR に渡す）
// - Even Terminal の代わりに、承認を 1 件待っているふりをするサーバーを 127.0.0.1:3499 で動かす
//   （本物と同じく、60 秒で「許可しない」になる。0.20 と同じく、待ちに requestId を付け、違う requestId の答えは 409 で断る。
//   POST /demo/rearm で、承認待ちを作り直す。
//   POST /demo/rearm?tool=edit なら、ファイルの書き換えの承認待ち。
//   POST /api/prompt の指示は、会話の記録に書き足し、2 秒後に作り物の返事を書く）
// - Even Terminal が知らない「読むだけ」のセッション（demo-notes）も 1 つ書く。
//   POST /demo/adopt?sessionId=<番号> で、Even Terminal で開き直したことにする
//   （PC 側の API を G2_REOPEN_LAUNCHER=dry-run で動かすと、窓は開かない）
//
// 使い方:
//   node scripts/demo-claude.mjs <出力先のフォルダ>
//   （別の窓で）CLAUDE_CONFIG_DIR=<出力先> G2_ET_URL=http://127.0.0.1:3499 G2_ET_TOKEN=demo G2_REOPEN_LAUNCHER=dry-run npm run dev

import { createServer } from 'node:http';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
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
// ツールの呼び出しの id は、起動ごとに変える（本物と同じく、前の起動の id と重ならないように）
const RUN = Date.now().toString(36);
let toolCount = 0;
const toolRecord = (name, input, timestamp, id = `toolu_demo_${RUN}_${++toolCount}`) => ({
  type: 'assistant',
  timestamp,
  message: { content: [{ type: 'tool_use', id, name, input }] },
});
const tool = (name, input) => toolRecord(name, input, at());

const records = [
  { type: 'custom-title', customTitle: 'ログイン画面のテスト' },
  user('ログイン画面に、パスワードを間違えたときのテストを足して'),
  say('ログイン画面のテストを確認します。'),
  tool('Read', { file_path: 'C:\\dev\\demo-app\\src\\login.test.ts' }),
  tool('Grep', { pattern: 'invalidPassword' }),
  say('パスワードが違うときの表示を確かめるテストがありません。次の 2 件を足します。\n1. エラーの文が出る\n2. 5 回間違えると、しばらくログインできない'),
  tool('Edit', {
    file_path: 'C:\\dev\\demo-app\\src\\login.test.ts',
    old_string: "  it('ログインできる', async () => {",
    new_string: "  it('パスワードが違うと、エラーの文が出る', async () => {\n    await login('demo', 'wrong');\n    expect(screen.getByRole('alert')).toHaveTextContent('パスワードが違います');\n  });\n\n  it('ログインできる', async () => {",
  }),
  tool('Bash', { command: 'npm test -- login' }),
  say('テストは 12 件すべて通りました。'),
  user('いいね。コミットして push して'),
  say('変更をコミットして、main に push します。'),
  tool('Bash', { command: 'git add src/login.test.ts && git commit -m "test: パスワードを間違えたときのテストを足す"' }),
];

const dir = join(out, 'projects', 'C--dev-demo-app');
const file = join(dir, `${SESSION_ID}.jsonl`);
mkdirSync(dir, { recursive: true });
writeFileSync(file, records.map((record) => JSON.stringify(record)).join('\n') + '\n');
console.log(`作り物の会話: ${file}`);

// ── 読むだけのセッション（Even Terminal が知らない。開き直すと指示を送れる） ──
const NOTES_ID = '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d';
// 開き直すときに作業フォルダがいるので、出力先の中に作る
const notesCwd = join(out, 'demo-notes');
mkdirSync(notesCwd, { recursive: true });
const note = (text) => ({ type: 'user', cwd: notesCwd, timestamp: at(), message: { role: 'user', content: text } });
const notesRecords = [
  { type: 'custom-title', customTitle: 'README の見直し' },
  note('README の「動かし方」を読みやすくして'),
  say('「動かし方」を読みました。\n\n手順が 1 つの段落に詰まっているので、番号付きの手順に分けます。'),
  tool('Edit', { file_path: join(notesCwd, 'README.md'), old_string: '入れて開く', new_string: '1. 入れる\n2. 開く' }),
  say('手順を 3 つに分けました。'),
];
const notesDir = join(out, 'projects', 'C--dev-demo-notes');
const notesFile = join(notesDir, `${NOTES_ID}.jsonl`);
mkdirSync(notesDir, { recursive: true });
writeFileSync(notesFile, notesRecords.map((record) => JSON.stringify(record)).join('\n') + '\n');
/** Even Terminal で開き直したことにしたセッション（POST /demo/adopt） */
const adopted = new Set();

// ── Even Terminal のふり ──
const TIMEOUT_MS = 60_000;
let messageId = 1;
let messages = [{ id: messageId, type: 'status', state: 'busy' }];
let pending = false;
/** いま待っている承認の番号（0.20 の requestId） */
let requestId = null;
let timer = null;

const EDIT_INPUT = {
  file_path: 'C:\\dev\\demo-app\\src\\login.ts',
  old_string: "  if (user.password !== password) {\n    throw new Error('error');\n  }",
  new_string: "  if (user.password !== password) {\n    user.failedCount += 1;\n    throw new LoginError('パスワードが違います');\n  }",
};

/**
 * 承認待ちを作る（会話の記録にも、いまの時刻でツールの呼び出しを書き足す）。
 * tool: bash（git push）か edit（ファイルの書き換え）
 */
function rearm(tool = 'bash') {
  const toolUseId = `toolu_demo_${RUN}_${++toolCount}`;
  const record =
    tool === 'edit'
      ? toolRecord('Edit', EDIT_INPUT, new Date().toISOString(), toolUseId)
      : toolRecord('Bash', { command: 'git push origin main', description: 'main に push する' }, new Date().toISOString(), toolUseId);
  appendFileSync(file, `${JSON.stringify(record)}\n`);
  const request =
    tool === 'edit'
      ? { ...permission, toolName: 'Edit', description: 'Edit login.ts +4 lines', detail: EDIT_INPUT.file_path }
      : permission;
  requestId = `req-demo-${RUN}-${toolCount}`;
  messages.push({ id: ++messageId, ...request, requestId, toolUseId });
  pending = true;
  clearTimeout(timer);
  // 本物と同じく、60 秒で「許可しない」になる
  timer = setTimeout(() => finish('denied'), TIMEOUT_MS);
}

function finish(decision) {
  if (!pending) return;
  pending = false;
  clearTimeout(timer);
  messages.push({ id: ++messageId, type: 'permission_result', requestId, decision });
  console.log(`承認待ちが終わった: ${decision}`);
}

/** 指示を受け取ったふり（本物は Claude Code に渡す。ここでは会話の記録に書き、少しして返事を書く） */
function receivePrompt(text, target = { file, cwd }) {
  const now = () => new Date().toISOString();
  appendFileSync(target.file, `${JSON.stringify({ type: 'user', cwd: target.cwd, timestamp: now(), message: { role: 'user', content: text } })}\n`);
  setTimeout(() => {
    const reply = { type: 'assistant', timestamp: now(), message: { content: [{ type: 'text', text: `（デモ）指示を受け取りました: ${text}` }] } };
    appendFileSync(target.file, `${JSON.stringify(reply)}\n`);
  }, 2_000);
}

const permission = {
  type: 'permission_request',
  toolName: 'Bash',
  description: 'Bash main に push する',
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
    if (adopted.has(sessionId)) return json(res, 200, { state: 'idle', sessionId });
    if (sessionId !== SESSION_ID) return json(res, 404, { error: 'Session not found' });
    return json(res, 200, { state: pending ? 'awaiting' : 'busy', sessionId });
  }
  if (url.pathname === '/api/messages') {
    if (sessionId !== SESSION_ID) return json(res, 200, { messages: [], state: 'idle', sessionId });
    return json(res, 200, { messages, state: pending ? 'awaiting' : 'busy', sessionId });
  }
  if (req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      console.log(`${url.pathname} ${body}`);
      if (url.pathname === '/demo/rearm') rearm(url.searchParams.get('tool') ?? 'bash');
      if (url.pathname === '/demo/adopt') adopted.add(url.searchParams.get('sessionId'));
      if (url.pathname === '/api/prompt') {
        const { text, sessionId: target } = JSON.parse(body || '{}');
        if (target === NOTES_ID && adopted.has(target)) {
          receivePrompt(String(text), { file: notesFile, cwd: notesCwd });
          return json(res, 202, { ok: true, sessionId: target, provider: 'claude' });
        }
        if (target !== SESSION_ID) return json(res, 404, { error: `Claude session not found: ${target}` });
        receivePrompt(String(text));
        return json(res, 202, { ok: true, sessionId: target, provider: 'claude' });
      }
      if (url.pathname === '/api/permission-response') {
        if (!pending) return json(res, 400, { error: 'no permission request is pending' });
        const { decision, requestId: answered } = JSON.parse(body || '{}');
        if (answered !== undefined && answered !== requestId) return json(res, 409, { error: 'No matching pending Claude request' });
        finish(decision === 'deny' ? 'denied' : 'allowed');
      }
      json(res, 200, { ok: true });
    });
    return;
  }
  json(res, 404, { error: 'not_found' });
}).listen(PORT, '127.0.0.1', () => {
  rearm();
  console.log(`Even Terminal のふり: http://127.0.0.1:${PORT}（合言葉 ${TOKEN}）`);
});
