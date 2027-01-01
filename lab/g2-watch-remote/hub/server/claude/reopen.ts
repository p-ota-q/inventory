import { spawn } from 'node:child_process';
import { readdir, readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { ApiError } from '../http.ts';
import { DEFAULT_PORT } from './even-terminal-compat.ts';

/**
 * いつもの Claude Code のセッションを、Even Terminal の下で開き直す（`even-terminal claude --resume`）。
 * 指示を送れるのは Even Terminal で動いているセッションだけなので、G2 から開き直せるようにする。
 *
 * - 同じセッションを、ほかのプロセス（ターミナルの claude・Claude のアプリから続けているもの）が開いていたら断る。
 *   2 つのプロセスが同じ会話に書き込むと、会話が壊れる
 * - 開き直すのは PC の新しい窓（Windows Terminal）。PC に戻ったら、その窓でそのまま続けられる
 */

export interface ReopenRequest {
  sessionId: string;
  /** セッションの作業フォルダ（会話の記録の cwd） */
  cwd: string;
  /** 窓の名前 */
  title: string;
  /** つなぐ Even Terminal の番号（決まりの 3456 でなければ、EVEN_TERMINAL_PORT で渡す。どの版も読む） */
  port?: number;
}

export type Launcher = (request: ReopenRequest) => Promise<void>;

/**
 * 開き直した結果。recent は、少し前に同じセッションを開き直していて、窓を開かなかったとき。
 * managed は、もう Even Terminal で動いていたとき（API が返す）
 */
export type ReopenResult = { launched: true } | { launched: false; reason: 'recent' | 'managed' };

/**
 * 続けて開き直さない時間。G2 で 2 回決定しても、窓が 2 つ開かないように。
 * 大きな会話は、開き直すと PC の窓に確認（Resume this conversation?）が出て止まることがある。
 * その間は Even Terminal に受け持たれず「読むだけ」のままなので、短いと 2 つ目の窓を開いてしまう
 */
export const RELAUNCH_GUARD_MS = 5 * 60_000;

export function claudeSessionsDir(): string {
  return join(process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude'), 'sessions');
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // 権限がなくて調べられないときは、動いているとみなす（安全な側）
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/**
 * いま動いている Claude Code のセッション。
 * Claude Code は、動いている間 `~/.claude/sessions/<PID>.json` にセッションの番号を書いておく。
 * プロセスが落ちるとファイルが残ることがあるので、プロセスが生きているものだけを数える
 */
export async function runningSessionIds(dir = claudeSessionsDir(), alive: (pid: number) => boolean = isAlive): Promise<Set<string>> {
  const ids = new Set<string>();
  let names: string[];
  try {
    names = await readdir(dir);
  } catch {
    return ids;
  }
  await Promise.all(
    names
      .filter((name) => name.endsWith('.json'))
      .map(async (name) => {
        try {
          const record = JSON.parse(await readFile(join(dir, name), 'utf8')) as { pid?: unknown; sessionId?: unknown };
          if (typeof record.sessionId === 'string' && typeof record.pid === 'number' && alive(record.pid)) ids.add(record.sessionId);
        } catch {
          // 書きかけ・壊れたファイルは飛ばす
        }
      }),
  );
  return ids;
}

/** 新しい窓で動かすコマンド。Even Terminal が 2 つ動いていても、PC 側の API が読んでいる方につなぐ */
export function reopenCommand(sessionId: string, port?: number): string {
  const select = port && port !== DEFAULT_PORT ? `$env:EVEN_TERMINAL_PORT = '${port}'; ` : '';
  return `${select}even-terminal claude --resume ${sessionId}`;
}

/**
 * Windows Terminal の新しい窓で `even-terminal claude --resume <セッション>` を動かす。
 * wt は引数の「;」でコマンドを区切るので、窓の名前と作業フォルダに「;」があるものは使わない
 * （番号を渡すときの「;」は、wt に区切られないよう「\;」にする）
 */
export const windowsTerminalLauncher: Launcher = async ({ sessionId, cwd, title, port }) => {
  if (process.platform !== 'win32') throw new ApiError(501, '開き直しは Windows の PC だけ');
  const child = spawn(
    'wt.exe',
    ['-w', 'new', '--title', title, '-d', cwd, 'pwsh', '-NoExit', '-Command', reopenCommand(sessionId, port).replaceAll(';', '\\;')],
    { detached: true, stdio: 'ignore' },
  );
  await new Promise<void>((resolve, reject) => {
    child.once('spawn', resolve);
    child.once('error', () => reject(new ApiError(500, 'Windows Terminal を開けない')));
  });
  child.unref();
};

/** 窓を開かずに、開いたことにする（偽の Even Terminal で確かめるとき。G2_REOPEN_LAUNCHER=dry-run） */
export const dryRunLauncher: Launcher = async ({ sessionId, cwd }) => {
  console.warn(`[g2-api] 開き直し（dry-run）: ${sessionId} @ ${cwd}`);
};

export function defaultLauncher(): Launcher {
  return process.env.G2_REOPEN_LAUNCHER === 'dry-run' ? dryRunLauncher : windowsTerminalLauncher;
}

/** wt の引数を区切る文字・引用符を除く */
function safeTitle(title: string): string {
  return title.replace(/[;"]/g, ' ').trim() || 'Claude Code (G2)';
}

async function checkDirectory(cwd: string): Promise<void> {
  if (/[;"]/.test(cwd)) throw new ApiError(409, '作業フォルダの名前に「;」か「"」がある（開き直せない）');
  const info = await stat(cwd).catch(() => null);
  if (!info?.isDirectory()) throw new ApiError(409, '作業フォルダがない');
}

export class SessionReopener {
  private readonly recent = new Map<string, number>();

  constructor(
    private readonly launcher: Launcher = defaultLauncher(),
    private readonly running: () => Promise<Set<string>> = () => runningSessionIds(),
    private readonly now: () => number = Date.now,
  ) {}

  /** 開き直す。少し前（[RELAUNCH_GUARD_MS]）に同じセッションを開き直していたら、窓は開かない */
  async reopen(request: ReopenRequest): Promise<ReopenResult> {
    const last = this.recent.get(request.sessionId);
    if (last !== undefined && this.now() - last < RELAUNCH_GUARD_MS) return { launched: false, reason: 'recent' };
    if ((await this.running()).has(request.sessionId)) {
      throw new ApiError(409, 'PC のほかの窓か Claude のアプリで開いている（閉じてから）');
    }
    await checkDirectory(request.cwd);
    await this.launcher({ ...request, title: safeTitle(request.title) });
    this.recent.set(request.sessionId, this.now());
    return { launched: true };
  }
}
