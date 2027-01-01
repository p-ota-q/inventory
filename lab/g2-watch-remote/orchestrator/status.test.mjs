// status.mjs のテスト。動かし方: node --test lab/g2-watch-remote/orchestrator/
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ago, formatCloudSession, formatPcSession, lastTurn, summarizeLedger } from './status.mjs';

const line = (record) => JSON.stringify(record);

describe('lastTurn', () => {
  it('最後の指示と、そのあとの最後の返事を取り出す', () => {
    const lines = [
      line({ type: 'user', message: { content: '前の指示' } }),
      line({ type: 'assistant', message: { content: [{ type: 'text', text: '前の返事' }] } }),
      line({ type: 'user', message: { content: [{ type: 'text', text: '<system-reminder>x</system-reminder>テストを足して' }] } }),
      line({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Bash' }] } }),
      line({ type: 'user', message: { content: [{ type: 'tool_result', content: 'ok' }] } }),
      line({ type: 'assistant', message: { content: [{ type: 'text', text: '足しました' }] } }),
      '壊れた行',
    ];
    assert.deepEqual(lastTurn(lines), { prompt: 'テストを足して', reply: '足しました' });
  });

  it('新しい指示のあとに返事がまだなければ、返事は空', () => {
    const lines = [
      line({ type: 'assistant', message: { content: [{ type: 'text', text: '前の返事' }] } }),
      line({ type: 'user', message: { content: '次の指示' } }),
    ];
    assert.deepEqual(lastTurn(lines), { prompt: '次の指示', reply: '' });
  });

  it('スラッシュコマンドは名前だけにする', () => {
    const lines = [line({ type: 'user', message: { content: '<command-name>/compact</command-name><command-args></command-args>' } })];
    assert.equal(lastTurn(lines).prompt, '/compact');
  });
});

describe('formatPcSession', () => {
  it('1 件を 1 行にする', () => {
    const now = Date.parse('2027-01-02T10:00:00Z');
    const text = formatPcSession(
      { name: 'orchestrator', status: 'busy', cwd: '/work/inv/lab/g2-watch-remote/orchestrator' },
      { prompt: 'PR の様子を教えて', reply: 'PR は 2 件です。どちらも CI は通っています。' },
      now - 3 * 60_000,
      now,
    );
    assert.equal(text, '・orchestrator｜作業中｜orchestrator｜指示: PR の様子を教えて｜返事: PR は 2 件です。どちらも CI は通っています。｜3 分前');
  });

  it('時間の言い方', () => {
    const now = 10 * 24 * 3_600_000;
    assert.equal(ago(now - 30_000, now), 'いま');
    assert.equal(ago(now - 2 * 3_600_000, now), '2 時間前');
    assert.equal(ago(now - 3 * 24 * 3_600_000, now), '3 日前');
  });
});

describe('summarizeLedger', () => {
  it('セッションごとにまとめ、新しく動いた順に並べる', () => {
    const lines = [
      line({ at: '2027-01-02T01:00:00Z', kind: 'create', sessionId: 'session_AAA111', name: 'typo', text: '誤字', repo: 'inv', ok: true }),
      line({ at: '2027-01-02T02:00:00Z', kind: 'create', sessionId: 'session_BBB222', name: null, text: 'テストを足す', repo: 'inv', ok: true }),
      line({ at: '2027-01-02T03:00:00Z', kind: 'send', sessionId: 'session_AAA111', text: '続けて', ok: true }),
      line({ at: '2027-01-02T04:00:00Z', kind: 'create', sessionId: null, text: '?', ok: false }),
    ];
    const { sessions, unknown } = summarizeLedger(lines);
    assert.deepEqual(sessions.map((s) => s.id), ['session_AAA111', 'session_BBB222']);
    assert.equal(sessions[0].sends, 1);
    assert.equal(sessions[0].title, 'typo');
    assert.equal(unknown, 1);
    assert.match(formatCloudSession(sessions[0]), /^・typo｜…AAA111｜inv｜立てた .+｜指示 1 回/);
  });
});
