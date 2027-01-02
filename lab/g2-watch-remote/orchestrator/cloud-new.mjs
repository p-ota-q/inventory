#!/usr/bin/env node
/**
 * オーケストレーターが、新しいクラウドのセッションを立てるスクリプト。
 *
 *   node cloud-new.mjs [-C <フォルダー>] [-n <名前>] '<依頼>'
 *
 * claude --cloud '<依頼>' は、インタラクティブなターミナルでないと動かない
 * （Bash のツールからは「--cloud requires an interactive terminal」で止まる）。
 * そこで node-pty で PTY を作り、その中で claude --cloud を動かして、出力からセッションの ID と URL を読む。
 * ウィンドウは開かない。結果は 1 行の JSON で出す（{ ok, session_id, url, name, repo }）。
 * 記録（~/.g2-orchestrator/cloud-sessions.jsonl）は、フック（guard.mjs の PostToolUse）がこの JSON から書く。
 *
 * - claude に渡すのは --cloud と -n だけ（ほかの指定は受け付けない。権限を外す指定などを足させないため）
 * - node-pty は、Even Terminal と一緒に入っているものを使う（G2_ORCH_NODE_PTY で場所を変えられる）
 * - フォルダーは git のリポジトリで、コミットしていない変更がなく、HEAD のコミットが push 済みであること
 * - オーケストレーターの agent からだけ使う。ふだんのセッションの設定やフックには何も足さない
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, delimiter, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TIMEOUT_MS = 120_000;
// ID が出てから、claude が自分で終わるのを待つ時間
const AFTER_ID_MS = 10_000;

const USAGE = "使い方: node cloud-new.mjs [-C <フォルダー>] [-n <名前>] '<依頼>'";

/** 引数を読む。形が違えば { error } */
export function parseArgs(argv) {
  let dir = null;
  let name = null;
  const positionals = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-C' || a === '-n' || a === '--name') {
      const value = argv[++i];
      if (value === undefined || value === '') return { error: `${a} の値がありません。${USAGE}` };
      if (a === '-C') dir = value;
      else name = value;
    } else if (a.startsWith('--name=')) {
      name = a.slice('--name='.length);
    } else if (a.startsWith('-')) {
      return { error: `${a} は使えません。${USAGE}` };
    } else {
      positionals.push(a);
    }
  }
  if (positionals.length !== 1) return { error: `依頼の文は 1 つだけ渡してください。${USAGE}` };
  const task = positionals[0];
  if (!task.trim()) return { error: `依頼の文が空です。${USAGE}` };
  if (/^(https?:\/\/)?(claude\.ai\/code\/)?(session|cse)_[A-Za-z0-9_-]+$/.test(task.trim())) {
    return { error: "指示を足すときは「claude -p '…' --cloud <セッションの ID>」の形にします。" };
  }
  return { dir, name, task };
}

/** claude に渡す引数（--cloud と -n だけ） */
export function claudeArgs({ task, name }) {
  return name ? ['--cloud', task, '-n', name] : ['--cloud', task];
}

/** ターミナルの制御の文字を外す */
export function stripAnsi(text) {
  return String(text)
    .replace(/\x1b\][^\x07\x1b]*(\x07|\x1b\\)/g, '')
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/\x1b[()][A-Za-z0-9]/g, '')
    .replace(/\x1b[=>78]/g, '')
    .replace(/\r/g, '');
}

/**
 * 出力から、セッションの ID と URL を探す（OSC 8 のリンクの中も見るので、制御の文字を外す前の文も見る）。
 * 依頼の文（ignore）に出てくる ID は、画面に映った依頼の文なので除く。URL のある ID を先にする
 */
export function findSession(raw, ignore = '') {
  const skip = new Set(String(ignore).match(/\b(session|cse)_[A-Za-z0-9]+/g) ?? []);
  const ID = /\b(session|cse)_[A-Za-z0-9]{8,}\b/;
  for (const text of [stripAnsi(raw), String(raw)]) {
    for (const [url] of text.matchAll(/https:\/\/claude\.ai\/code\/(session|cse)_[A-Za-z0-9]+[^\s"'\x07\x1b)]*/g)) {
      const id = ID.exec(url)?.[0];
      if (id && !skip.has(id)) return { id, url };
    }
  }
  for (const text of [stripAnsi(raw), String(raw)]) {
    for (const [id] of text.matchAll(/\b(session|cse)_[A-Za-z0-9]{8,}\b/g)) {
      if (!skip.has(id)) return { id, url: null };
    }
  }
  return { id: null, url: null };
}

/** 最後の数行（うまくいかなかったときに、何が出ていたかを返す） */
export function tail(raw, lines = 6, max = 500) {
  const text = stripAnsi(raw)
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.trim())
    .slice(-lines)
    .join('\n');
  return text.length > max ? text.slice(-max) : text;
}

/** リモートの URL から、リポジトリの名前を取る */
export function repoName(remoteUrl, fallback) {
  const m = /([^/:]+?)(\.git)?\/?$/.exec(String(remoteUrl ?? '').trim());
  return m?.[1] || fallback;
}

function git(dir, args) {
  const result = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', timeout: 20_000, windowsHide: true });
  return { ok: result.status === 0, out: (result.stdout ?? '').trim() };
}

/** 立てる前の確かめ。だめなら理由の文 */
export function checkRepo(dir, run = git) {
  const inside = run(dir, ['rev-parse', '--is-inside-work-tree']);
  if (!inside.ok || inside.out !== 'true') return 'git のリポジトリの中で動かしてください。';
  const status = run(dir, ['status', '--porcelain', '--untracked-files=no']);
  if (!status.ok) return 'git の状態を読めませんでした。';
  if (status.out) return 'コミットしていない変更があります。Windows の claude --cloud は変更ごと上げることがあるので、きれいなフォルダーで立ててください。';
  const pushed = run(dir, ['branch', '-r', '--contains', 'HEAD']);
  if (!pushed.ok || !pushed.out) return 'HEAD のコミットが push されていません。claude --cloud は push 済みのコミットから立てます。';
  return null;
}

/** node-pty を読み込む。Even Terminal と一緒に入っているものを探す */
export function loadNodePty(env = process.env, platform = process.platform) {
  const require = createRequire(import.meta.url);
  const candidates = [];
  if (env.G2_ORCH_NODE_PTY) candidates.push(env.G2_ORCH_NODE_PTY);
  let globalRoot = null;
  if (platform === 'win32' && env.APPDATA) {
    globalRoot = join(env.APPDATA, 'npm', 'node_modules');
  } else {
    const npm = spawnSync('npm', ['root', '-g'], { encoding: 'utf8', timeout: 20_000 });
    if (npm.status === 0) globalRoot = npm.stdout.trim();
  }
  if (globalRoot) {
    candidates.push(join(globalRoot, '@evenrealities', 'even-terminal', 'node_modules', 'node-pty'));
    candidates.push(join(globalRoot, 'node-pty'));
  }
  for (const path of candidates) {
    if (!existsSync(path)) continue;
    try {
      return require(path);
    } catch {
      // 次の候補を見る
    }
  }
  try {
    return require('node-pty');
  } catch {
    return null;
  }
}

/** PATH から実行ファイルを探す（node-pty は PATH を探さないことがあるため） */
export function findExecutable(name, env = process.env, platform = process.platform) {
  const exts = platform === 'win32' ? ['.exe'] : [''];
  for (const dir of String(env.PATH ?? env.Path ?? '').split(delimiter)) {
    if (!dir) continue;
    for (const ext of exts) {
      const path = join(dir, name + ext);
      if (existsSync(path)) return path;
    }
  }
  return null;
}

/**
 * PTY の中でコマンドを動かし、出力を集める。
 * ID が見つかったら、少し待って終わらなければ閉じる。決まった時間で必ず閉じる
 */
export function runInPty(pty, file, args, { cwd, env = process.env, timeoutMs = TIMEOUT_MS, afterIdMs = AFTER_ID_MS, ignore = '' } = {}) {
  return new Promise((done) => {
    const child = pty.spawn(file, args, { name: 'xterm-256color', cols: 220, rows: 50, cwd, env });
    let raw = '';
    let finished = false;
    let afterIdTimer = null;
    const finish = (reason, exitCode) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      clearTimeout(afterIdTimer);
      try {
        child.kill();
      } catch {
        // もう終わっている
      }
      done({ raw, reason, exitCode });
    };
    const timer = setTimeout(() => finish('timeout', null), timeoutMs);
    child.onData((data) => {
      raw += data;
      if (!afterIdTimer && findSession(raw, ignore).id) afterIdTimer = setTimeout(() => finish('found', null), afterIdMs);
    });
    child.onExit(({ exitCode }) => finish('exit', exitCode));
  });
}

async function main() {
  const out = (result) => {
    process.stdout.write(`${JSON.stringify(result)}\n`);
    // Windows の ConPTY は、閉じたあとも待ち受けが残ることがあるので、自分で終わる
    process.exit(result.ok ? 0 : 1);
  };
  const args = parseArgs(process.argv.slice(2));
  if (args.error) return out({ ok: false, error: args.error });
  const dir = resolve(args.dir ?? process.cwd());
  const problem = checkRepo(dir);
  if (problem) return out({ ok: false, error: problem });
  const repo = repoName(git(dir, ['remote', 'get-url', 'origin']).out, basename(dir));
  const pty = loadNodePty();
  if (!pty) return out({ ok: false, error: 'node-pty が見つかりません（Even Terminal と一緒に入っているものを使います）。' });
  const claude = findExecutable('claude');
  if (!claude) return out({ ok: false, error: 'claude が PATH にありません。' });
  const { raw, reason, exitCode } = await runInPty(pty, claude, claudeArgs(args), { cwd: dir, ignore: args.task });
  const { id, url } = findSession(raw, args.task);
  if (id) return out({ ok: true, session_id: id, url, name: args.name, repo });
  const why = reason === 'timeout' ? `${TIMEOUT_MS / 1000} 秒たっても、セッションの ID が出ませんでした。` : `claude が終わりました（${exitCode}）が、セッションの ID が出ませんでした。`;
  return out({ ok: false, error: why, repo, tail: tail(raw) });
}

const self = fileURLToPath(import.meta.url);
const invoked = process.argv[1] ? resolve(process.argv[1]) : '';
if (process.platform === 'win32' ? invoked.toLowerCase() === self.toLowerCase() : invoked === self) main();
