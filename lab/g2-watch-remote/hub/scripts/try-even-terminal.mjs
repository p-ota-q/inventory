#!/usr/bin/env node
// Even Terminal の新しい版を、PC の本体に入れずに試す（README の「Even Terminal を上げるとき」）。
// 本物の設定・合言葉・セッションには触れない。
//
// 1. 一時フォルダーに、指定した版を npm で入れる（npm install -g はしない）
// 2. 試し用の HOME フォルダーに、0.10 の形の設定（仮の合言葉）を置く。上げたときの設定の移し替えも試せる
// 3. その版を、試し用の HOME で、127.0.0.1 の空いている番号だけで起動する（スマホや LAN からは届かない）
// 4. PC 側の API の確かめ（pc-server-main.js --check-even-terminal）を、試し用の HOME とその版の PATH で動かす
// 5. 止める。一時フォルダーは残す（場所を出す。--clean で消す）
//
// 使い方（hub で）:
//   npm run build:pc
//   node scripts/try-even-terminal.mjs <版 | latest> [--clean]
//
// 0.10 には --host がなく、設定でも PC の中だけに絞れない（lan・tailscale・interface・expose だけ）。
// LAN に出さないように、試せるのは 0.20 から（入れたあと、起動する前に断る）。

import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const version = args.find((arg) => !arg.startsWith('--'));
const clean = args.includes('--clean');
if (!version || !/^(latest|next|\d+\.\d+\.\d+(-[\w.]+)?)$/.test(version)) {
  console.error('使い方: node scripts/try-even-terminal.mjs <版 | latest> [--clean]');
  process.exit(2);
}

const hub = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const checker = join(hub, 'dist-server', 'pc-server-main.js');
if (!existsSync(checker)) {
  console.error('先に npm run build:pc を動かす（dist-server/pc-server-main.js がない）');
  process.exit(2);
}

const win = process.platform === 'win32';
const root = mkdtempSync(join(tmpdir(), 'g2-try-et-'));
const prefix = join(root, 'pkg');
const home = join(root, 'home');
const work = join(root, 'work');
const etDir = join(home, '.even-terminal');
mkdirSync(prefix, { recursive: true });
mkdirSync(etDir, { recursive: true });
mkdirSync(work, { recursive: true });

console.log(`一時フォルダー: ${root}`);
console.log(`@evenrealities/even-terminal@${version} を入れる…`);
const npm = npmCommand();
if (!npm) {
  console.error('npm が見つからない（npm run try:et で動かす）');
  process.exit(2);
}
const installArgs = ['install', '--prefix', prefix, '--no-audit', '--no-fund', '--loglevel=error', `@evenrealities/even-terminal@${version}`];
const install = spawnSync(npm.command, [...npm.args, ...installArgs], { stdio: 'inherit' });
if (install.status !== 0) {
  console.error('入れられなかった');
  process.exit(1);
}

const pkgDir = join(prefix, 'node_modules', '@evenrealities', 'even-terminal');
const pkg = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));
const bin = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin?.['even-terminal'];
console.log(`入った版: ${pkg.version}`);
const [major, minor] = String(pkg.version).split('.').map(Number);
if (!(major > 0 || minor >= 20)) {
  console.error('0.20 より前の版は、PC の中だけで起動できないので試さない');
  removeRoot();
  process.exit(2);
}

/**
 * npm を shell なしで動かす形。Windows の npm は .cmd で shell が要るので、npm-cli.js を node で動かす。
 * npm run から動かすと npm_execpath に npm-cli.js が入る。なければ node の隣の npm を探す
 */
function npmCommand() {
  const candidates = [process.env.npm_execpath, join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js')];
  const cli = candidates.find((path) => path && /npm-cli\.js$/.test(path) && existsSync(path));
  if (cli) return { command: process.execPath, args: [cli] };
  return win ? null : { command: 'npm', args: [] };
}

/** 空いている番号 */
const port = await new Promise((done, fail) => {
  const server = createServer();
  server.once('error', fail);
  server.listen(0, '127.0.0.1', () => {
    const { port: free } = server.address();
    server.close(() => done(free));
  });
});

// 0.10 の形の設定（いまの PC と同じ形。仮の合言葉）。0.20 は起動したときに、合言葉を別のファイルへ移す
writeFileSync(
  join(etDir, 'config.json'),
  JSON.stringify({ version: 1, provider: 'claude', cwd: work, network: { mode: 'lan' }, port, token: randomBytes(16).toString('hex') }, null, 2),
);

/** 試し用の HOME を使わせる環境変数（本物の設定を選ぶものは外す） */
function isolatedEnv(extra = {}) {
  const env = { ...process.env };
  // Windows の環境変数は大文字と小文字を区別しない（Path と PATH が両方あると、どちらが効くかが並び順で決まる）
  const replaced = { USERPROFILE: home, HOME: home, ...extra };
  for (const key of Object.keys(env)) {
    if (Object.keys(replaced).some((name) => name.toUpperCase() === key.toUpperCase())) delete env[key];
  }
  Object.assign(env, replaced);
  const real = ['BRIDGE_TOKEN', 'DEFAULT_PROVIDER', 'EVEN_TERMINAL_PORT', 'PORT', 'PROJECT_DIR', 'G2_ET_URL', 'G2_ET_TOKEN', 'G2_ET_PORT', 'CLAUDE_CONFIG_DIR', 'CODEX_HOME'];
  for (const name of real) delete env[name];
  return env;
}

console.log(`試し用の HOME で起動する（127.0.0.1:${port} だけ）…`);
const server = spawn(process.execPath, [join(pkgDir, bin), '--host', '127.0.0.1', '--port', String(port)], {
  cwd: work,
  env: isolatedEnv(),
  stdio: ['ignore', 'pipe', 'pipe'],
});
let output = '';
server.stdout.on('data', (chunk) => (output += chunk));
server.stderr.on('data', (chunk) => (output += chunk));
let exited = false;
const serverExit = new Promise((done) => server.once('exit', done));
serverExit.then(() => (exited = true));

/** 起動した Even Terminal を止める。Windows は子プロセス（provider のサーバー）ごと止める */
async function stopServer() {
  if (exited) return;
  if (win) spawnSync('taskkill', ['/T', '/F', '/PID', String(server.pid)], { stdio: 'ignore' });
  else server.kill('SIGTERM');
  await Promise.race([serverExit, new Promise((done) => setTimeout(done, 5_000))]);
  if (!exited) console.error(`止まらなかった（PID ${server.pid}）`);
}

/** 一時フォルダーを消す（止めたばかりのプロセスがファイルを離すまで、少し待って試し直す） */
function removeRoot() {
  try {
    rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
    console.log('一時フォルダーを消した');
    return true;
  } catch (error) {
    console.error(`一時フォルダーを消せなかった（手で消す）: ${root}（${error.code ?? error}）`);
    return false;
  }
}

async function waitForServer() {
  for (let i = 0; i < 60 && !exited; i++) {
    try {
      await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(1_000) });
      // 動いている間の記録を書き終えるまで、少し待つ
      await new Promise((done) => setTimeout(done, 1_000));
      return true;
    } catch {
      await new Promise((done) => setTimeout(done, 500));
    }
  }
  return false;
}

let code = 1;
try {
  if (!(await waitForServer())) {
    console.error('起動しなかった。Even Terminal の表示の最後（合言葉は伏せた）:');
    console.error(output.replace(/[0-9a-f]{32,}/gi, '<合言葉>').split('\n').slice(-15).join('\n'));
  } else {
    const files = readdirSync(etDir).sort();
    console.log(`試し用の HOME の Even Terminal のフォルダー: ${files.join('・')}`);
    if (files.includes('config.json.v1.bak')) console.log('→ 設定を新しい形に移した（元の設定は config.json.v1.bak）');
    console.log('');
    console.log('PC 側の API の確かめ:');
    const binDir = join(prefix, 'node_modules', '.bin');
    const check = spawnSync(process.execPath, [checker, '--check-even-terminal'], {
      env: isolatedEnv({ PATH: `${binDir}${delimiter}${process.env.PATH ?? ''}` }),
      stdio: 'inherit',
    });
    code = check.status ?? 1;
  }
} finally {
  await stopServer();
  if (clean) {
    removeRoot();
  } else {
    console.log(`一時フォルダーは残した（消すなら --clean を付けて試すか、手で消す）: ${root}`);
  }
}
process.exit(code);
