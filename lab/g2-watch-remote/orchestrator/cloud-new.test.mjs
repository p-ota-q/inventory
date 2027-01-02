// cloud-new.mjs のテスト。動かし方: node --test lab/g2-watch-remote/orchestrator/
// 本物の PTY と claude は使わない（作り物の PTY で、集め方と閉じ方を確かめる）
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { checkRepo, claudeArgs, findSession, parseArgs, repoName, runInPty, stripAnsi, tail } from './cloud-new.mjs';

describe('parseArgs', () => {
  it('依頼の文・名前・フォルダーを読む', () => {
    assert.deepEqual(parseArgs(['-C', '../other', '-n', 'typo', 'README の誤字を直す']), { dir: '../other', name: 'typo', task: 'README の誤字を直す' });
    assert.deepEqual(parseArgs(['--name=typo', 'x']), { dir: null, name: 'typo', task: 'x' });
    assert.deepEqual(parseArgs(['x']), { dir: null, name: null, task: 'x' });
  });
  it('ほかの指定は受け付けない（claude に渡させない）', () => {
    for (const argv of [['--model', 'opus', 'x'], ['--dangerously-skip-permissions', 'x'], ['-p', 'x'], ['--cloud', 'x']]) {
      assert.ok(parseArgs(argv).error, argv.join(' '));
    }
  });
  it('依頼の文は 1 つだけで、空にしない', () => {
    assert.ok(parseArgs([]).error);
    assert.ok(parseArgs(['a', 'b']).error);
    assert.ok(parseArgs(['  ']).error);
    assert.ok(parseArgs(['-n']).error);
    assert.ok(parseArgs(['-n', 'x']).error);
  });
  it('セッションの ID だけなら、指示を足す形を案内する', () => {
    assert.match(parseArgs(['session_01ABC']).error, /claude -p/);
  });
});

describe('claudeArgs', () => {
  it('--cloud と -n だけを渡す', () => {
    assert.deepEqual(claudeArgs({ task: 'x', name: 'n' }), ['--cloud', 'x', '-n', 'n']);
    assert.deepEqual(claudeArgs({ task: 'x', name: null }), ['--cloud', 'x']);
  });
});

describe('出力を読む', () => {
  it('制御の文字を外す', () => {
    assert.equal(stripAnsi('\x1b[?25l\x1b[2J\x1b[Hok\x1b]0;title\x07\r\n'), 'ok\n');
  });
  it('URL の ID を先に読む', () => {
    const raw = '\x1b[32mCreated\x1b[m session_01AAAAAAAA\r\nhttps://claude.ai/code/session_01BBBBBBBB?from=cli\r\n';
    assert.deepEqual(findSession(raw), { id: 'session_01BBBBBBBB', url: 'https://claude.ai/code/session_01BBBBBBBB?from=cli' });
  });
  it('OSC 8 のリンクの中の URL も読む', () => {
    const raw = '\x1b]8;;https://claude.ai/code/session_01CCCCCCCC\x1b\\開く\x1b]8;;\x1b\\';
    assert.equal(findSession(raw).id, 'session_01CCCCCCCC');
  });
  it('依頼の文に出てくる ID は除く', () => {
    const task = 'session_01OLDOLDOLD の続き';
    assert.deepEqual(findSession(`> ${task}\r\n`, task), { id: null, url: null });
    assert.equal(findSession(`> ${task}\r\nhttps://claude.ai/code/session_01NEWNEWNEW\r\n`, task).id, 'session_01NEWNEWNEW');
  });
  it('ID がなければ null', () => {
    assert.deepEqual(findSession('Error: not signed in'), { id: null, url: null });
  });
  it('最後の数行だけを返す', () => {
    assert.equal(tail('a\r\n\r\nb\r\nc\r\n', 2), 'b\nc');
  });
  it('リモートの URL からリポジトリの名前を取る', () => {
    assert.equal(repoName('https://github.com/p/inventory.git', 'x'), 'inventory');
    assert.equal(repoName('git@github.com:p/inventory.git', 'x'), 'inventory');
    assert.equal(repoName('', 'orchestrator'), 'orchestrator');
  });
});

describe('checkRepo', () => {
  const run = (answers) => (_dir, args) => answers[args[0]] ?? { ok: false, out: '' };
  const clean = { 'rev-parse': { ok: true, out: 'true' }, status: { ok: true, out: '' }, branch: { ok: true, out: 'origin/main' } };
  it('きれいで push 済みなら通す', () => {
    assert.equal(checkRepo('/r', run(clean)), null);
  });
  it('リポジトリでない・変更がある・push していないときは止める', () => {
    assert.match(checkRepo('/r', run({ ...clean, 'rev-parse': { ok: false, out: '' } })), /git のリポジトリ/);
    assert.match(checkRepo('/r', run({ ...clean, status: { ok: true, out: 'M a.txt' } })), /コミットしていない変更/);
    assert.match(checkRepo('/r', run({ ...clean, branch: { ok: true, out: '' } })), /push されていません/);
  });
});

/** 作り物の PTY。write で出力を流し、exit で終わる */
function fakePty() {
  const state = { killed: 0, spawned: null };
  const pty = {
    spawn(file, args, options) {
      state.spawned = { file, args, options };
      let onData = () => {};
      let onExit = () => {};
      state.write = (d) => onData(d);
      state.exit = (code) => onExit({ exitCode: code });
      return {
        onData: (f) => (onData = f),
        onExit: (f) => (onExit = f),
        kill: () => state.killed++,
      };
    },
  };
  return { pty, state };
}

describe('runInPty', () => {
  it('ID が出たら、少し待って閉じる', async () => {
    const { pty, state } = fakePty();
    const done = runInPty(pty, 'claude', ['--cloud', 'x'], { cwd: '/r', afterIdMs: 10, timeoutMs: 1000 });
    state.write('https://claude.ai/code/session_01DDDDDDDD\r\n');
    const r = await done;
    assert.equal(r.reason, 'found');
    assert.equal(state.killed, 1);
    assert.deepEqual(state.spawned.args, ['--cloud', 'x']);
  });
  it('claude が終わったら、そこまでの出力を返す', async () => {
    const { pty, state } = fakePty();
    const done = runInPty(pty, 'claude', [], { afterIdMs: 1000, timeoutMs: 1000 });
    state.write('Error: x\r\n');
    state.exit(1);
    const r = await done;
    assert.equal(r.reason, 'exit');
    assert.equal(r.exitCode, 1);
    assert.match(r.raw, /Error/);
  });
  it('決まった時間で必ず閉じる', async () => {
    const { pty, state } = fakePty();
    const r = await runInPty(pty, 'claude', [], { afterIdMs: 1000, timeoutMs: 20 });
    assert.equal(r.reason, 'timeout');
    assert.equal(state.killed, 1);
  });
  it('依頼の文の ID では待ち始めない', async () => {
    const { pty, state } = fakePty();
    const task = 'session_01OLDOLDOLD の続き';
    const done = runInPty(pty, 'claude', [], { afterIdMs: 10, timeoutMs: 50, ignore: task });
    state.write(`> ${task}\r\n`);
    assert.equal((await done).reason, 'timeout');
  });
});
