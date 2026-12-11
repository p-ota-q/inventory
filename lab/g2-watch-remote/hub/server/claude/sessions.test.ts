import { appendFileSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ClaudeSessions } from './sessions.ts';

const OLD = '11111111-1111-4111-8111-111111111111';
const NEW = '22222222-2222-4222-8222-222222222222';

const user = (text: string, cwd = 'C:\\dev\\inv') =>
  `${JSON.stringify({ type: 'user', cwd, timestamp: '2026-12-11T00:00:00Z', message: { role: 'user', content: text } })}\n`;
const assistant = (text: string) =>
  `${JSON.stringify({ type: 'assistant', timestamp: '2026-12-11T00:00:01Z', message: { content: [{ type: 'text', text }] } })}\n`;

describe('ClaudeSessions', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'g2-claude-'));
    mkdirSync(join(dir, 'C--dev-inv'));
    mkdirSync(join(dir, 'C--dev-other'));
    writeFileSync(join(dir, 'C--dev-inv', `${OLD}.jsonl`), user('古い作業') + assistant('はい'));
    writeFileSync(join(dir, 'C--dev-other', `${NEW}.jsonl`), user('新しい作業', 'C:\\dev\\other'));
    // サブエージェントの記録など、名前がセッションの番号でないものは一覧に出さない
    writeFileSync(join(dir, 'C--dev-inv', 'agent-abc.jsonl'), user('サブエージェント'));
    utimesSync(join(dir, 'C--dev-inv', `${OLD}.jsonl`), new Date('2026-12-10'), new Date('2026-12-10'));
    utimesSync(join(dir, 'C--dev-other', `${NEW}.jsonl`), new Date('2026-12-11'), new Date('2026-12-11'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('新しい順に、作業フォルダと名前を出す', async () => {
    const list = await new ClaudeSessions(dir).list();
    expect(list.map(({ id, project, title }) => ({ id, project, title }))).toEqual([
      { id: NEW, project: 'other', title: '新しい作業' },
      { id: OLD, project: 'inv', title: '古い作業' },
    ]);
  });

  it('2 回目からは、書き足された分だけを読み足す（途中で切れた行は次に回す）', async () => {
    const sessions = new ClaudeSessions(dir);
    const path = join(dir, 'C--dev-inv', `${OLD}.jsonl`);
    expect((await sessions.entries(OLD)).map((entry) => entry.text)).toEqual(['古い作業', 'はい']);

    const next = assistant('続きです');
    appendFileSync(path, next.slice(0, 20));
    expect((await sessions.entries(OLD)).map((entry) => entry.text)).toEqual(['古い作業', 'はい']);

    appendFileSync(path, next.slice(20));
    expect((await sessions.entries(OLD)).map((entry) => entry.text)).toEqual(['古い作業', 'はい', '続きです']);
  });

  it('一覧は、何件目からでも読める（古いセッションまでたどれる）', async () => {
    const sessions = new ClaudeSessions(dir);
    expect(await sessions.page(0, 1)).toMatchObject({ total: 2, sessions: [{ id: NEW }] });
    expect(await sessions.page(1, 1)).toMatchObject({ total: 2, sessions: [{ id: OLD }] });
    expect((await sessions.page(2, 1)).sessions).toEqual([]);
  });

  it('最近のツールの呼び出しを、id で引ける（承認の中身）', async () => {
    const sessions = new ClaudeSessions(dir);
    const tool = JSON.stringify({
      type: 'assistant',
      timestamp: '2026-12-11T00:00:02Z',
      message: { content: [{ type: 'tool_use', id: 'toolu_9', name: 'Bash', input: { command: 'git push' } }] },
    });
    appendFileSync(join(dir, 'C--dev-inv', `${OLD}.jsonl`), `${tool}\n`);
    expect(await sessions.toolUse(OLD, 'toolu_9')).toMatchObject({ name: 'Bash', input: { command: 'git push' } });
    expect(await sessions.toolUse(OLD, 'toolu_x')).toBeNull();
  });

  it('おかしな番号・ない番号は断る', async () => {
    const sessions = new ClaudeSessions(dir);
    await expect(sessions.entries('../../etc/passwd')).rejects.toMatchObject({ status: 400 });
    await expect(sessions.entries('33333333-3333-4333-8333-333333333333')).rejects.toMatchObject({ status: 404 });
  });
});
