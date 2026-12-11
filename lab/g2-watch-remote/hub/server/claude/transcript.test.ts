import { describe, expect, it } from 'vitest';
import { cleanPrompt, collectTitleHints, describeTool, entriesFromLine, formatToolInput, parseLine, titleFrom, type TitleHints } from './transcript.ts';

const T = '2026-12-11T01:02:03.000Z';
const AT = Date.parse(T);

const line = (record: Record<string, unknown>) => JSON.stringify({ timestamp: T, ...record });

describe('entriesFromLine', () => {
  it('指示（文字だけ）を読む', () => {
    expect(entriesFromLine(line({ type: 'user', message: { role: 'user', content: 'テストを足して' } }))).toEqual([
      { kind: 'user', text: 'テストを足して', at: AT },
    ]);
  });

  it('返事とツールの呼び出しを読み、考えている途中は落とす', () => {
    const record = line({
      type: 'assistant',
      message: {
        content: [
          { type: 'thinking', thinking: '...' },
          { type: 'text', text: '直します。' },
          { type: 'tool_use', name: 'Edit', input: { file_path: 'C:\\dev\\inv\\hub\\src\\main.ts' } },
        ],
      },
    });
    expect(entriesFromLine(record)).toEqual([
      { kind: 'assistant', text: '直します。', at: AT },
      { kind: 'tool', text: 'Edit: src/main.ts', at: AT },
    ]);
  });

  it('ツールの結果は、エラーのときだけ 1 行で出す', () => {
    const record = line({
      type: 'user',
      message: {
        content: [
          { type: 'tool_result', content: '中身はとても長い' },
          { type: 'tool_result', is_error: true, content: '<tool_use_error>File not found\nmore</tool_use_error>' },
        ],
      },
    });
    expect(entriesFromLine(record)).toEqual([{ kind: 'error', text: 'エラー: File not found', at: AT }]);
  });

  it('サブエージェント・メタ情報・要約・記録用の行は読まない', () => {
    expect(entriesFromLine(line({ type: 'user', isSidechain: true, message: { content: 'x' } }))).toEqual([]);
    expect(entriesFromLine(line({ type: 'user', isMeta: true, message: { content: 'x' } }))).toEqual([]);
    expect(entriesFromLine(line({ type: 'user', isCompactSummary: true, message: { content: 'x' } }))).toEqual([]);
    expect(entriesFromLine(line({ type: 'attachment' }))).toEqual([]);
    expect(entriesFromLine('{壊れた行')).toEqual([]);
  });

  it('要約の区切りは、1 行の案内にする', () => {
    expect(entriesFromLine(line({ type: 'system', subtype: 'compact_boundary' }))).toEqual([
      { kind: 'note', text: '（ここで会話を要約して、続けた）', at: AT },
    ]);
  });

  it('画像つきの指示は「（画像）」と出す', () => {
    const record = line({
      type: 'user',
      message: { content: [{ type: 'image', source: {} }, { type: 'text', text: 'これを見て' }] },
    });
    expect(entriesFromLine(record)).toEqual([{ kind: 'user', text: '（画像）\nこれを見て', at: AT }]);
  });
});

describe('cleanPrompt', () => {
  it('Claude Code が足した部分を除き、コマンドは「/名前 引数」にする', () => {
    expect(cleanPrompt('直して<system-reminder>内部の案内</system-reminder>')).toBe('直して');
    expect(cleanPrompt('<command-name>/review</command-name><command-args>12</command-args>')).toBe('/review 12');
    expect(cleanPrompt('<bash-input>git status</bash-input>')).toBe('! git status');
  });
});

describe('describeTool', () => {
  it('ツールごとに、要る部分だけを 1 行で出す', () => {
    expect(describeTool('Bash', { command: 'npm test\nnpm run build' })).toBe('Bash: npm test');
    expect(describeTool('Grep', { pattern: 'TODO' })).toBe('Grep: TODO');
    expect(describeTool('TodoWrite', { todos: [] })).toBe('TodoWrite: TODO を更新');
    expect(describeTool('mcp__x__y', { query: 'abc' })).toBe('mcp__x__y: abc');
    expect(describeTool('Bash', { command: 'x'.repeat(300) }).length).toBeLessThan(200);
  });
});

describe('titleFrom', () => {
  it('付けた名前 → 自動の名前 → 最初の指示 の順に選ぶ', () => {
    const hints: TitleHints = {};
    collectTitleHints(line({ type: 'user', cwd: 'C:\\dev\\inv', message: { content: '最初の指示\n2 行目' } }), hints);
    expect(titleFrom(hints)).toBe('最初の指示');
    expect(hints.cwd).toBe('C:\\dev\\inv');
    collectTitleHints(JSON.stringify({ type: 'ai-title', aiTitle: '自動の名前' }), hints);
    expect(titleFrom(hints)).toBe('自動の名前');
    collectTitleHints(JSON.stringify({ type: 'custom-title', customTitle: '付けた名前' }), hints);
    expect(titleFrom(hints)).toBe('付けた名前');
  });
});

describe('parseLine', () => {
  it('ツールの呼び出しを、id と時刻と中身つきで取り出す（承認の中身に使う）', () => {
    const line = JSON.stringify({
      type: 'assistant',
      timestamp: '2026-12-11T00:00:05Z',
      message: { content: [{ type: 'tool_use', id: 'toolu_1', name: 'Bash', input: { command: 'npm test' } }] },
    });
    expect(parseLine(line).toolUses).toEqual([
      { id: 'toolu_1', name: 'Bash', input: { command: 'npm test' }, at: Date.parse('2026-12-11T00:00:05Z') },
    ]);
    expect(parseLine(JSON.stringify({ type: 'user', message: { content: 'こんにちは' } })).toolUses).toEqual([]);
  });
});

describe('formatToolInput', () => {
  it('Bash は説明とコマンド全体、Edit は消す行と足す行を出す', () => {
    expect(formatToolInput('Bash', { command: 'git add .\ngit commit -m "x"', description: 'コミット' })).toBe(
      '（コミット）\ngit add .\ngit commit -m "x"',
    );
    expect(formatToolInput('Edit', { file_path: 'C:\\dev\\a.ts', old_string: 'const a = 1;', new_string: 'const a = 2;\nconst b = 3;' })).toBe(
      'ファイル: C:\\dev\\a.ts\n- const a = 1;\n+ const a = 2;\n+ const b = 3;',
    );
    expect(formatToolInput('Write', { file_path: 'b.md', content: '# 見出し\n本文' })).toBe('ファイル: b.md（2 行を書く）\n# 見出し\n本文');
    expect(formatToolInput('Other', { x: 1 })).toBe('{\n  "x": 1\n}');
  });

  it('長すぎる中身は切る', () => {
    expect(formatToolInput('Bash', { command: 'a'.repeat(30_000) }).length).toBeLessThan(20_100);
  });
});
