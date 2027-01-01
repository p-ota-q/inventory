import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import type { FetchFn } from '../fetch-text.ts';
import {
  errorCode,
  errorMessage,
  isTestedVersion,
  locateEvenTerminal,
  PROVIDER,
  requestBody,
  TESTED_VERSIONS,
  withProvider,
  type EvenTerminalEndpoint,
} from './even-terminal-compat.ts';

/**
 * Even Terminal と、PC 側の API の読み方が合っているかを確かめる。
 * Even Terminal を上げたあとに `npm run check:et`（PC 側の API を入れた PC では `node pc-server-main.js --check-even-terminal`）
 * で動かす。PC 側の API も、起動したときと Even Terminal につながり直したときに動かし、記録に出す。
 *
 * 確かめるのは、リモコンが使う呼び出しがそのまま通るか（合言葉・provider・承認の答えの形）。
 * ありえないセッションの番号で問い合わせるので、本物のセッションには触れない
 */

export type CheckLevel = 'ok' | 'warn' | 'error';

export interface CheckLine {
  level: CheckLevel;
  text: string;
}

export interface CheckResult {
  ok: boolean;
  lines: CheckLine[];
  /** 入れてある Even Terminal の版（分からなければ null） */
  version: string | null;
}

/** ありえないセッションの番号（問い合わせが、どのセッションにも当たらないように） */
export const PROBE_SESSION_ID = '00000000-0000-4000-8000-000000000000';

const PACKAGE = '@evenrealities/even-terminal';

function packageVersion(path: string): string | null {
  try {
    const data = JSON.parse(readFileSync(path, 'utf8')) as { name?: unknown; version?: unknown };
    return data.name === PACKAGE && typeof data.version === 'string' ? data.version : null;
  } catch {
    return null;
  }
}

/**
 * 入れてある Even Terminal の版。PATH にある even-terminal から、パッケージの package.json を探す。
 * - Windows の npm: <フォルダ>\even-terminal.cmd と <フォルダ>\node_modules\@evenrealities\even-terminal
 *   （フォルダで入れたときは node_modules\.bin\even-terminal.cmd と node_modules\@evenrealities\even-terminal）
 * - ほか: even-terminal のリンクの先から、上のフォルダへたどる
 */
export function installedVersion(env: Record<string, string | undefined> = process.env, platform: NodeJS.Platform = process.platform): string | null {
  const dirs = (env.PATH ?? env.Path ?? '').split(delimiter).filter(Boolean);
  for (const dir of dirs) {
    const bin = join(dir, platform === 'win32' ? 'even-terminal.cmd' : 'even-terminal');
    if (!existsSync(bin)) continue;
    const candidates = [join(dir, 'node_modules', PACKAGE, 'package.json'), join(dir, '..', PACKAGE, 'package.json')];
    if (platform !== 'win32') {
      try {
        let at = dirname(realpathSync(bin));
        for (let i = 0; i < 4; i++, at = dirname(at)) candidates.push(join(at, 'package.json'));
      } catch {
        // リンクが切れている
      }
    }
    for (const candidate of candidates) {
      const version = packageVersion(candidate);
      if (version) return version;
    }
  }
  return null;
}

/** 確かめていない系列の版なら、その知らせ（G2 の一覧に出す） */
export function versionNotice(version: string | null): string | null {
  return version && !isTestedVersion(version) ? `Even Terminal ${version} は未確認の版` : null;
}

const SOURCE_LABELS: Record<EvenTerminalEndpoint['source'], string> = {
  env: '環境変数',
  running: '動いている間の記録',
  saved: '保存した設定',
  default: '決まりの番号',
};

export interface CheckOptions {
  locate?: () => EvenTerminalEndpoint;
  fetchFn?: FetchFn;
  version?: () => string | null;
}

async function request(
  fetchFn: FetchFn,
  url: string,
  init: { token?: string; method?: string; body?: unknown } = {},
): Promise<{ status: number; body: unknown } | null> {
  try {
    const response = await fetchFn(url, {
      method: init.method ?? 'GET',
      headers: {
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
        ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(5_000),
    });
    return { status: response.status, body: await response.json().catch(() => null) };
  } catch {
    return null;
  }
}

function detail(body: unknown): string {
  const message = errorMessage(body);
  return message ? `: ${message}` : '';
}

export async function checkEvenTerminal(options: CheckOptions = {}): Promise<CheckResult> {
  const lines: CheckLine[] = [];
  const add = (level: CheckLevel, text: string) => lines.push({ level, text });
  let version: string | null = null;
  try {
    version = (options.version ?? installedVersion)();
    await runChecks(options, add, version);
  } catch (error) {
    // 答えの形が大きく変わっても、PC 側の API ごと落ちないようにする
    add('error', `確かめの途中で止まった（${error instanceof Error ? error.message : String(error)}）`);
  }
  return { ok: lines.every((line) => line.level !== 'error'), lines, version };
}

/** 確かめを順に進める（止めるところまで来たら、そこで戻る） */
async function runChecks(options: CheckOptions, add: (level: CheckLevel, text: string) => void, version: string | null): Promise<void> {
  const fetchFn = options.fetchFn ?? fetch;

  if (!version) add('warn', '入れてある版が分からない（PATH に even-terminal がない）');
  else if (isTestedVersion(version)) add('ok', `入れてある版: ${version}（確かめた版: ${TESTED_VERSIONS.join('・')}）`);
  else add('warn', `入れてある版: ${version} はまだ確かめていない系列（確かめた版: ${TESTED_VERSIONS.join('・')}）。README の「Even Terminal を上げるとき」を見る`);

  const endpoint = (options.locate ?? (() => locateEvenTerminal()))();
  const layout = endpoint.layout ? `・${endpoint.layout} の形` : '';
  add(endpoint.source === 'default' ? 'warn' : 'ok', `つなぎ先: ${endpoint.baseUrl}（${SOURCE_LABELS[endpoint.source]}${layout}）`);
  if (endpoint.running > 1) add('warn', `動いている Even Terminal が ${endpoint.running} つある。claude を使えるもののうち、新しく起動した方を使う（G2_ET_PORT で選べる）`);

  const health = await request(fetchFn, `${endpoint.baseUrl}/health`);
  if (!health) {
    add('error', 'Even Terminal が動いていない（先に Even Terminal を起動する）');
    return;
  }
  if (health.status === 200) add('ok', '動いている（/health に答えた）');
  else if (health.status === 404) add('ok', '動いている（/health はない。0.10 の形）');
  else add('warn', `/health の答えが予想と違う（HTTP ${health.status}）`);

  const token = endpoint.token;
  if (!token) {
    add('error', '合言葉が見つからない（Even Terminal を一度起動して、動いている間の記録か設定を作る）');
    return;
  }

  const providers = await request(fetchFn, `${endpoint.baseUrl}/api/providers`, { token });
  if (providers?.status === 401) {
    add('error', `合言葉が違う${detail(providers.body)}（Even Terminal を起動し直したら、少し待ってからもう一度）`);
    return;
  }
  if (providers?.status === 200) {
    const body = (providers.body ?? {}) as { providers?: unknown; preferredProvider?: unknown };
    const ids = providerIds(body.providers);
    if (!ids) add('warn', '/api/providers の答えの形が予想と違う（使える provider は確かめない）');
    else if (!ids.includes(PROVIDER)) add('error', `Even Terminal が ${PROVIDER} を使えない（使えるもの: ${ids.join('・') || 'なし'}。PC で claude --version が動くかを確かめる）`);
    else add('ok', `使える provider: ${ids.join('・')}`);
    const preferred = body.preferredProvider;
    if (typeof preferred === 'string' && preferred !== PROVIDER) {
      add('warn', `既定の provider が ${preferred}（リモコンは ${PROVIDER} を明示するので動く。G2 の Terminal Mode で新しく始めると ${preferred} になる。even-terminal config provider ${PROVIDER} で直る）`);
    }
  }

  const status = await request(fetchFn, `${endpoint.baseUrl}/api${withProvider(`/status?sessionId=${PROBE_SESSION_ID}`)}`, { token });
  if (!status) {
    add('error', '状態の問い合わせが届かない');
    return;
  }
  if (status.status === 404) add('ok', `provider=${PROVIDER} の状態の問い合わせが通る`);
  else if (status.status === 401) add('error', `合言葉が違う${errorCode(status.body) ? `（${errorCode(status.body)}）` : ''}`);
  else if (status.status === 400) add('error', `状態の問い合わせを断られた${detail(status.body)}`);
  else add('warn', `状態の問い合わせの答えが予想と違う（HTTP ${status.status}${detail(status.body)}）`);

  // 承認の答えの形が通るか（ありえないセッションなので、0.20 は 404、0.10 は 400 で断られるのが正しい）
  const answer = await request(fetchFn, `${endpoint.baseUrl}/api/permission-response`, {
    token,
    method: 'POST',
    body: requestBody({ sessionId: PROBE_SESSION_ID, decision: 'deny' }, 'g2-check'),
  });
  if (!answer) add('error', '承認の答えが届かない');
  else add(...answerLevel(answer.status, errorMessage(answer.body)));
}

/** /api/providers の providers を名前の並びにする（形が分からなければ null） */
function providerIds(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const ids = value.map((item) => (typeof item === 'string' ? item : item && typeof item === 'object' ? (item as { id?: unknown }).id : null));
  return ids.every((id): id is string => typeof id === 'string') ? ids : null;
}

/**
 * ありえないセッションへの承認の答えが、形は受け付けたうえで断られたか。
 * 0.20 は 404（読み込んでいない）か 409（待ちがない）、0.10 は 400 で「待ちがない」と答える。
 * それ以外の 400 は、答えの形そのものを断ったかもしれない
 */
export function answerLevel(status: number, message: string | null): [CheckLevel, string] {
  const shown = `HTTP ${status}${message ? `: ${message}` : ''}`;
  if (status === 404 || status === 409) return ['ok', '承認の答えの形を受け付ける'];
  if (status === 400 && message && /not offered|no permission request is pending/i.test(message)) return ['ok', '承認の答えの形を受け付ける'];
  if (status === 400 && message && /unsupported provider/i.test(message)) return ['error', `承認の答えの provider を断られた（${shown}）`];
  if (status === 400) return ['warn', `承認の答えを、形のせいで断ったのかもしれない（${shown}）。実機で承認に答えられるかを確かめる`];
  return ['error', `承認の答えの形が通らない（${shown}）`];
}

/** 確かめの結果を 1 行ずつの文にする */
export function formatCheck(result: CheckResult): string[] {
  const marks: Record<CheckLevel, string> = { ok: 'OK  ', warn: '注意', error: 'だめ' };
  return [...result.lines.map((line) => `${marks[line.level]} ${line.text}`), result.ok ? '→ リモコンから使える' : '→ リモコンから使えない（上の「だめ」を直す）'];
}
