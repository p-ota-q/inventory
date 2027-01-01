import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { answerLevel, checkEvenTerminal, installedVersion, versionNotice } from './even-terminal-check.ts';
import {
  errorCode,
  errorMessage,
  isTestedVersion,
  locateEvenTerminal,
  pendingFrom,
  requestBody,
  statusFrom,
  withProvider,
} from './even-terminal-compat.ts';
import { EvenTerminalClient, EvenTerminalLocator } from './even-terminal.ts';
import { FakeEvenTerminal, type FakeVersion } from './even-terminal-fake.ts';

const SESSION = '11111111-1111-4111-8111-111111111111';
const alive = () => true;

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'g2-et-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function writeJson(path: string, value: unknown): void {
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(path, JSON.stringify(value));
}

describe('つなぎ先と合言葉を探す', () => {
  it('環境変数が両方あれば、フォルダは読まない', () => {
    writeJson(join(dir, 'config.json'), { version: 1, port: 4000, token: 'saved' });
    expect(locateEvenTerminal({ dir, env: { G2_ET_URL: 'http://127.0.0.1:3499', G2_ET_TOKEN: 'demo' }, alive })).toMatchObject({
      baseUrl: 'http://127.0.0.1:3499',
      token: 'demo',
      source: 'env',
    });
  });

  it('0.20 の動いている間の記録（services）を読む', () => {
    new FakeEvenTerminal({ version: '0.20.2', port: 3460, token: 'new' }).writeLayout(dir);
    expect(locateEvenTerminal({ dir, env: {}, alive })).toEqual({
      baseUrl: 'http://127.0.0.1:3460',
      token: 'new',
      source: 'running',
      layout: '0.20',
      providers: ['claude'],
      running: 1,
    });
  });

  it('0.10 の動いている間の記録（instances）を読む', () => {
    new FakeEvenTerminal({ version: '0.10.5', token: 'old' }).writeLayout(dir);
    expect(locateEvenTerminal({ dir, env: {}, alive })).toMatchObject({ baseUrl: 'http://127.0.0.1:3456', token: 'old', source: 'running', layout: '0.10' });
  });

  it('止まった Even Terminal の記録（強制終了で残ったもの）は使わず、保存した設定を読む', () => {
    new FakeEvenTerminal({ version: '0.20.2', port: 3460, token: 'saved-020' }).writeLayout(dir);
    expect(locateEvenTerminal({ dir, env: {}, alive: () => false })).toMatchObject({
      baseUrl: 'http://127.0.0.1:3460',
      token: 'saved-020',
      source: 'saved',
      layout: '0.20',
    });
  });

  it('保存した設定: 0.10 は config.json の中、0.20 は隣の token', () => {
    writeJson(join(dir, 'config.json'), { version: 1, provider: 'claude', port: 3456, token: 'in-config' });
    expect(locateEvenTerminal({ dir, env: {}, alive })).toMatchObject({ token: 'in-config', source: 'saved', layout: '0.10' });
    writeJson(join(dir, 'config.json'), { version: 2, port: 3456 });
    writeFileSync(join(dir, 'token'), 'in-file\n');
    expect(locateEvenTerminal({ dir, env: {}, alive })).toMatchObject({ token: 'in-file', source: 'saved', layout: '0.20' });
  });

  it('何もなければ、決まりの番号で合言葉なし', () => {
    expect(locateEvenTerminal({ dir, env: {}, alive })).toMatchObject({ baseUrl: 'http://127.0.0.1:3456', token: null, source: 'default' });
  });

  it('2 つ動いていれば、claude を使えるものの中で新しく起動した方。番号を決めれば、その番号のもの', () => {
    new FakeEvenTerminal({ version: '0.10.5', port: 3456, pid: 1, token: 'a' }).writeLayout(dir, { startedAt: 1_000 });
    new FakeEvenTerminal({ version: '0.20.2', port: 3460, pid: 2, token: 'b' }).writeLayout(dir, { startedAt: 2_000 });
    writeJson(join(dir, 'services', '3-x.json'), { pid: 3, url: 'http://127.0.0.1:3470', cwd: 'C:\\', startedAt: 3_000, providers: ['codex'], token: 'c' });
    expect(locateEvenTerminal({ dir, env: {}, alive })).toMatchObject({ token: 'b', running: 3 });
    expect(locateEvenTerminal({ dir, env: { G2_ET_PORT: '3456' }, alive })).toMatchObject({ token: 'a', running: 1 });
    expect(locateEvenTerminal({ dir, env: { EVEN_TERMINAL_PORT: '3470' }, alive })).toMatchObject({ token: 'c', providers: ['codex'] });
  });

  it('PC の外を指す記録は使わない（合言葉を外へ送らない）', () => {
    writeJson(join(dir, 'services', '9-x.json'), { pid: 9, url: 'http://192.0.2.1:3456', cwd: 'C:\\', startedAt: 1, providers: ['claude'], token: 'leak' });
    expect(locateEvenTerminal({ dir, env: {}, alive }).token).toBeNull();
  });

  it('環境変数の片方だけなら、もう片方は探したものを使う', () => {
    new FakeEvenTerminal({ version: '0.20.2', token: 'found' }).writeLayout(dir);
    expect(locateEvenTerminal({ dir, env: { G2_ET_TOKEN: 'mine' }, alive })).toMatchObject({ baseUrl: 'http://127.0.0.1:3456', token: 'mine', source: 'env' });
  });
});

describe('呼び出しと答えの形', () => {
  it('いつも provider=claude を付ける。requestId は分かっているときだけ', () => {
    expect(withProvider('/status?sessionId=x')).toBe('/status?sessionId=x&provider=claude');
    expect(withProvider('/sessions')).toBe('/sessions?provider=claude');
    expect(requestBody({ sessionId: 'x', decision: 'allow' }, 'req-1')).toEqual({ sessionId: 'x', decision: 'allow', provider: 'claude', requestId: 'req-1' });
    expect(requestBody({ sessionId: 'x' })).toEqual({ sessionId: 'x', provider: 'claude' });
  });

  it('エラーは文字列の形（0.10・0.20）と、code と message の形（0.20）を読む', () => {
    expect(errorMessage({ error: 'Session not found' })).toBe('Session not found');
    expect(errorMessage({ error: { code: 'auth_failed', message: 'Unauthorized' } })).toBe('Unauthorized');
    expect(errorCode({ error: { code: 'auth_failed', message: 'Unauthorized' } })).toBe('auth_failed');
    expect(errorMessage('Not Found')).toBeNull();
  });

  it('readOnly（0.20）のセッションは、書けない', () => {
    expect(statusFrom({ state: 'idle', readOnly: true })).toEqual({ state: 'idle', readOnly: true });
    expect(statusFrom({ state: 'busy' })).toEqual({ state: 'busy', readOnly: false });
  });

  it('0.20 は requestId で待ちと答えを突き合わせる（別の待ちへの答えでは消えない）', () => {
    const request = { id: 3, type: 'permission_request', requestId: 'b', toolUseId: 'toolu_b', options: [] };
    expect(pendingFrom([request, { type: 'permission_result', requestId: 'a', decision: 'denied' }])).toMatchObject({ requestId: 'b' });
    expect(pendingFrom([request, { type: 'permission_result', requestId: 'b', decision: 'allowed' }])).toBeNull();
    // 0.10 は requestId がないので、答えが来たら消す
    expect(pendingFrom([{ ...request, requestId: undefined }, { type: 'permission_result', decision: 'allowed' }])).toBeNull();
  });

  it('確かめた系列の版かどうか', () => {
    expect(isTestedVersion('0.10.5')).toBe(true);
    expect(isTestedVersion('0.20.9')).toBe(true);
    expect(isTestedVersion('0.30.0')).toBe(false);
    expect(isTestedVersion('unknown')).toBe(false);
    expect(versionNotice('0.30.0')).toBe('Even Terminal 0.30.0 は未確認の版');
    expect(versionNotice('0.20.2')).toBeNull();
  });

  it('入れてある版を、PATH の even-terminal の隣の package.json から読む', () => {
    const bin = join(dir, 'npm');
    mkdirSync(bin, { recursive: true });
    writeFileSync(join(bin, 'even-terminal.cmd'), '');
    writeJson(join(bin, 'node_modules', '@evenrealities', 'even-terminal', 'package.json'), { name: '@evenrealities/even-terminal', version: '0.20.2' });
    expect(installedVersion({ PATH: [join(dir, 'none'), bin].join(delimiter) }, 'win32')).toBe('0.20.2');
    expect(installedVersion({ PATH: join(dir, 'none') }, 'win32')).toBeNull();
  });
});

/**
 * 版ごとの契約テスト。リモコンが使う流れを、版ごとの偽物に対して同じように通す。
 * 新しい版を確かめたら、偽物（even-terminal-fake.ts）に版を足し、ここの一覧に足す
 */
const VERSIONS: { name: string; version: FakeVersion; defaultProvider?: string }[] = [
  { name: '0.10.5', version: '0.10.5' },
  { name: '0.20.2（保存した provider が claude）', version: '0.20.2', defaultProvider: 'claude' },
  { name: '0.20.2（既定の provider が codex）', version: '0.20.2', defaultProvider: 'codex' },
];

describe.each(VERSIONS)('Even Terminal $name', ({ version, defaultProvider }) => {
  function setUp() {
    const fake = new FakeEvenTerminal({ version, defaultProvider });
    fake.writeLayout(dir);
    const locator = new EvenTerminalLocator(() => locateEvenTerminal({ dir, env: {}, alive }));
    const client = new EvenTerminalClient(locator, fake.fetch);
    return { fake, client };
  }

  it('置き場からつなぎ先を見つけ、承認待ちを読んで答える', async () => {
    const { fake, client } = setUp();
    fake.addSession(SESSION);
    fake.askPermission(SESSION, 'toolu_1');
    const live = await client.live(SESSION);
    expect(live).toMatchObject({ connected: true, managed: true, state: 'awaiting', pending: { kind: 'permission', toolUseId: 'toolu_1' } });
    expect(live.pending?.requestId ?? null).toBe(version === '0.20.2' ? 'req-1' : null);

    await client.respondPermission(SESSION, 'allow', live.pending);
    expect(fake.answers.at(-1)?.body).toMatchObject({ sessionId: SESSION, decision: 'allow', provider: 'claude' });
    expect((await client.live(SESSION)).pending).toBeNull();
    expect(client.status()).toEqual({ connected: true, problem: null });
  });

  it('見ていた承認が別の承認に変わっていたら、見ていない方には答えない', async () => {
    const { fake, client } = setUp();
    fake.askPermission(SESSION, 'toolu_old');
    const seen = (await client.live(SESSION)).pending;
    fake.askPermission(SESSION, 'toolu_new');
    if (version === '0.20.2') {
      // Even Terminal が requestId で断る
      await expect(client.respondPermission(SESSION, 'allow', seen)).rejects.toMatchObject({ status: 409 });
      expect(fake.answers).toEqual([]);
    } else {
      // 0.10 は待ちの番号がないので、PC 側の API が toolUseId で確かめる（api.test.ts）
      expect((await client.live(SESSION)).pending?.toolUseId).toBe('toolu_new');
    }
  });

  it('選択肢にない答えは送らない', async () => {
    const { fake, client } = setUp();
    fake.askPermission(SESSION, 'toolu_1', ['allow', 'deny']);
    const { pending } = await client.live(SESSION);
    await expect(client.respondPermission(SESSION, 'allowAlways', pending)).rejects.toMatchObject({ status: 409 });
    expect(fake.answers).toEqual([]);
  });

  it('質問に答え、中断・指示を送る', async () => {
    const { fake, client } = setUp();
    fake.askQuestion(SESSION, 'toolu_q');
    const { pending } = await client.live(SESSION);
    expect(pending).toMatchObject({ kind: 'question', toolUseId: 'toolu_q' });
    await client.respondQuestion(SESSION, JSON.stringify({ 'どちら？': 'A' }), pending);
    await client.interrupt(SESSION);
    await client.prompt(SESSION, '続けて');
    expect(fake.answers.map((answer) => [answer.path, answer.body.provider])).toEqual([
      ['/api/question-response', 'claude'],
      ['/api/interrupt', 'claude'],
      ['/api/prompt', 'claude'],
    ]);
  });

  it('作業の終わりを読む。受け持っていないセッションは、読むだけ', async () => {
    const { fake, client } = setUp();
    fake.addSession(SESSION);
    fake.finish(SESSION, 'できました');
    expect(await client.lastResult(SESSION)).toMatchObject({ success: true, text: 'できました' });
    const other = '22222222-2222-4222-8222-222222222222';
    expect(await client.live(other)).toEqual({ connected: true, managed: false, state: 'idle', pending: null });
    expect(await client.lastResult(other)).toBeNull();
  });

  it('起動し直して合言葉が変わっても、すぐ探し直してつながる', async () => {
    const { fake, client } = setUp();
    fake.addSession(SESSION);
    expect((await client.live(SESSION)).connected).toBe(true);
    fake.token = 'rotated';
    const changes: boolean[] = [];
    client.onChange = (health) => changes.push(health.connected);
    // 古い合言葉のまま 1 回は断られ、理由が分かる
    expect(await client.live(SESSION)).toMatchObject({ connected: false });
    expect(client.status().problem).toBe('Even Terminal の合言葉が違う');
    fake.writeLayout(dir);
    expect((await client.live(SESSION)).connected).toBe(true);
    expect(changes).toEqual([false, true]);
  });

  it('確かめ（check:et）が通る', async () => {
    const { fake } = setUp();
    const result = await checkEvenTerminal({ locate: () => locateEvenTerminal({ dir, env: {}, alive }), fetchFn: fake.fetch, version: () => version });
    expect(result.ok).toBe(true);
    const warnings = result.lines.filter((line) => line.level !== 'ok').map((line) => line.text);
    if (defaultProvider === 'codex') expect(warnings).toEqual([expect.stringContaining('既定の provider が codex')]);
    else expect(warnings).toEqual([]);
  });
});

describe('0.20 で provider を付けないと', () => {
  it('既定の codex に行き、Claude のセッションが見えない（だから、いつも明示する）', async () => {
    const fake = new FakeEvenTerminal({ version: '0.20.2', defaultProvider: 'codex' });
    fake.askPermission(SESSION, 'toolu_1');
    const headers = { Authorization: `Bearer ${fake.token}` };
    expect((await fake.fetch(`${fake.baseUrl}/api/status?sessionId=${SESSION}`, { headers })).status).toBe(404);
    expect((await fake.fetch(`${fake.baseUrl}/api/status?sessionId=${SESSION}&provider=claude`, { headers })).status).toBe(200);
  });
});

describe('確かめ（check:et）で分かる困りごと', () => {
  it('動いていない・合言葉がない・claude を使えない', async () => {
    const stopped = await checkEvenTerminal({ locate: () => locateEvenTerminal({ dir, env: {}, alive }), fetchFn: async () => Promise.reject(new TypeError('fetch failed')), version: () => '0.20.2' });
    expect(stopped.ok).toBe(false);
    expect(stopped.lines.at(-1)?.text).toContain('動いていない');

    const fake = new FakeEvenTerminal({ version: '0.20.2' });
    const noToken = await checkEvenTerminal({ locate: () => locateEvenTerminal({ dir, env: {}, alive }), fetchFn: fake.fetch, version: () => '0.20.2' });
    expect(noToken.lines.at(-1)).toMatchObject({ level: 'error', text: expect.stringContaining('合言葉が見つからない') });

    const noClaude: typeof fake.fetch = async (input, init) => {
      if (String(input).endsWith('/api/providers')) return new Response(JSON.stringify({ providers: [{ id: 'codex' }], preferredProvider: 'codex' }));
      return fake.fetch(input, init);
    };
    fake.writeLayout(dir);
    const result = await checkEvenTerminal({ locate: () => locateEvenTerminal({ dir, env: {}, alive }), fetchFn: noClaude, version: () => '0.30.0' });
    expect(result.ok).toBe(false);
    expect(result.lines.map((line) => line.level)).toContain('error');
    expect(result.lines[0]).toMatchObject({ level: 'warn', text: expect.stringContaining('0.30.0 はまだ確かめていない') });
  });
});

describe('版が変わって答えの形が変わったとき', () => {
  it('/api/providers の形が違っても、確かめは落ちずに続く', async () => {
    const fake = new FakeEvenTerminal({ version: '0.20.2' });
    fake.writeLayout(dir);
    for (const providers of [{ claude: {} }, [null], ['claude', 'codex']]) {
      const changed: typeof fake.fetch = async (input, init) => {
        if (String(input).endsWith('/api/providers')) return new Response(JSON.stringify({ providers }));
        return fake.fetch(input, init);
      };
      const result = await checkEvenTerminal({ locate: () => locateEvenTerminal({ dir, env: {}, alive }), fetchFn: changed, version: () => '0.20.2' });
      expect(result.ok).toBe(true);
      expect(result.lines.at(-1)?.text).toBe('承認の答えの形を受け付ける');
    }
  });

  it('確かめの途中で投げても、だめの行にして返す（PC 側の API を落とさない）', async () => {
    const result = await checkEvenTerminal({
      locate: () => {
        throw new Error('記録が読めない');
      },
      version: () => '0.20.2',
    });
    expect(result.ok).toBe(false);
    expect(result.lines.at(-1)).toMatchObject({ level: 'error', text: expect.stringContaining('記録が読めない') });
  });

  it('承認の答えの断り方で、形を受け付けたかを見分ける', () => {
    expect(answerLevel(404, 'Claude session not loaded')[0]).toBe('ok');
    expect(answerLevel(409, 'No matching pending Claude request')[0]).toBe('ok');
    expect(answerLevel(400, 'Permission decision was not offered or no permission request is pending')[0]).toBe('ok');
    expect(answerLevel(400, 'Unsupported provider "claude"')[0]).toBe('error');
    expect(answerLevel(400, 'requestId must be a string')[0]).toBe('warn');
    expect(answerLevel(500, null)[0]).toBe('error');
  });

  it('1 つのセッションだけの断り（500）では、全体のつながりを切れたにしない', async () => {
    const fake = new FakeEvenTerminal({ version: '0.20.2' });
    fake.writeLayout(dir);
    fake.addSession(SESSION);
    const broken = '22222222-2222-4222-8222-222222222222';
    const flaky: typeof fake.fetch = async (input, init) => {
      if (String(input).includes(broken)) return new Response(JSON.stringify({ error: 'boom' }), { status: 500 });
      return fake.fetch(input, init);
    };
    const client = new EvenTerminalClient(new EvenTerminalLocator(() => locateEvenTerminal({ dir, env: {}, alive })), flaky);
    const changes: boolean[] = [];
    client.onChange = (health) => changes.push(health.connected);
    await Promise.all([client.live(SESSION), client.live(broken), client.live(SESSION)]);
    expect(await client.live(broken)).toMatchObject({ connected: false });
    expect(client.status()).toEqual({ connected: true, problem: null });
    expect(changes).toEqual([true]);
  });

  it('問い合わせの形を断られた（400）ときは、理由を全体の困りごとにする', async () => {
    const fake = new FakeEvenTerminal({ version: '0.20.2' });
    fake.writeLayout(dir);
    const rejecting: typeof fake.fetch = async () => new Response(JSON.stringify({ error: 'Unsupported provider "claude"' }), { status: 400 });
    const client = new EvenTerminalClient(new EvenTerminalLocator(() => locateEvenTerminal({ dir, env: {}, alive })), rejecting);
    expect(await client.live(SESSION)).toMatchObject({ connected: false });
    expect(client.status().problem).toContain('Unsupported provider');
  });
});
