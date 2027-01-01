import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RELAUNCH_GUARD_MS, reopenCommand, runningSessionIds, SessionReopener, type ReopenRequest } from './reopen.ts';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';

describe('いつものセッションを Even Terminal で開き直す', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'g2-reopen-'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('動いているセッションは、プロセスが生きているものだけ数える', async () => {
    const sessions = join(dir, 'sessions');
    mkdirSync(sessions);
    writeFileSync(join(sessions, '100.json'), JSON.stringify({ pid: 100, sessionId: A, cwd: 'C:\\dev\\inv' }));
    // プロセスが落ちて残ったファイル
    writeFileSync(join(sessions, '200.json'), JSON.stringify({ pid: 200, sessionId: B }));
    writeFileSync(join(sessions, '300.json'), '{書きかけ');
    writeFileSync(join(sessions, '100.abc.key'), 'x');
    expect(await runningSessionIds(sessions, (pid) => pid === 100)).toEqual(new Set([A]));
    expect(await runningSessionIds(join(dir, 'ない'))).toEqual(new Set());
  });

  function reopener(running: string[] = []) {
    const launched: ReopenRequest[] = [];
    let now = 1_000_000;
    const target = new SessionReopener(
      async (request) => {
        launched.push(request);
      },
      async () => new Set(running),
      () => now,
    );
    return { target, launched, advance: (ms: number) => (now += ms) };
  }

  it('窓を開く。5 分以内にもう一度頼まれても、2 つ目の窓は開かない', async () => {
    const { target, launched, advance } = reopener();
    await expect(target.reopen({ sessionId: A, cwd: dir, title: 'inv (G2)' })).resolves.toEqual({ launched: true });
    advance(RELAUNCH_GUARD_MS - 1);
    await expect(target.reopen({ sessionId: A, cwd: dir, title: 'inv (G2)' })).resolves.toEqual({ launched: false, reason: 'recent' });
    advance(1);
    await expect(target.reopen({ sessionId: A, cwd: dir, title: 'inv (G2)' })).resolves.toEqual({ launched: true });
    expect(launched).toHaveLength(2);
  });

  it('ほかで開いているセッション・ない作業フォルダ・wt が区切る文字は断る', async () => {
    const { target, launched } = reopener([A]);
    await expect(target.reopen({ sessionId: A, cwd: dir, title: 't' })).rejects.toMatchObject({ status: 409 });
    await expect(target.reopen({ sessionId: B, cwd: join(dir, 'ない'), title: 't' })).rejects.toMatchObject({ status: 409 });
    await expect(target.reopen({ sessionId: B, cwd: `${dir};calc`, title: 't' })).rejects.toMatchObject({ status: 409 });
    expect(launched).toEqual([]);
  });

  it('窓の名前から、wt が区切る文字を除く', async () => {
    const { target, launched } = reopener();
    await target.reopen({ sessionId: A, cwd: dir, title: 'a;b"c (G2)' });
    expect(launched[0].title).toBe('a b c (G2)');
  });
});

describe('開き直す窓のコマンド', () => {
  it('Even Terminal が決まりの番号でなければ、EVEN_TERMINAL_PORT で選ぶ', () => {
    expect(reopenCommand('abc')).toBe('even-terminal claude --resume abc');
    expect(reopenCommand('abc', 3456)).toBe('even-terminal claude --resume abc');
    expect(reopenCommand('abc', 3460)).toBe("$env:EVEN_TERMINAL_PORT = '3460'; even-terminal claude --resume abc");
  });
});
