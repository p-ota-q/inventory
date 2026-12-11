import { describe, expect, it } from 'vitest';
import { checkPath, checkRef, checkRepo, GitHubService, summarizeChecks } from './github.ts';

describe('入力の確かめ', () => {
  it('リポジトリは「持ち主/名前」だけ、道は「..」を受け付けない', () => {
    expect(checkRepo('p-ota-q/inventory')).toBe('p-ota-q/inventory');
    expect(() => checkRepo('a/b/c')).toThrow();
    expect(() => checkRepo(null)).toThrow();
    expect(checkPath('/src/main.ts/')).toBe('src/main.ts');
    expect(checkPath(null)).toBe('');
    expect(() => checkPath('src/../../x')).toThrow();
  });

  it('ブランチの名前は、Git で使える形だけ（空なら既定のブランチ）', () => {
    expect(checkRef('claude/fix-login')).toBe('claude/fix-login');
    expect(checkRef('')).toBeNull();
    expect(checkRef(null)).toBeNull();
    for (const ref of ['a..b', 'a b', 'a:b', '-x', '/x', 'a@{1}', 'a~1']) expect(() => checkRef(ref)).toThrow();
  });
});

describe('summarizeChecks', () => {
  it('成功・失敗・実行中を数え、失敗した名前を残す', () => {
    expect(
      summarizeChecks([
        { name: 'test', status: 'completed', conclusion: 'success' },
        { name: 'lint', status: 'completed', conclusion: 'skipped' },
        { name: 'e2e', status: 'completed', conclusion: 'failure' },
        { name: 'build', status: 'in_progress', conclusion: null },
      ]),
    ).toEqual({ total: 4, success: 2, failure: 1, pending: 1, failed: ['e2e'] });
  });
});

describe('GitHubService', () => {
  function service(handler: (url: string, headers: Headers) => Response, token: string | null = 'gh-token') {
    const urls: string[] = [];
    const github = new GitHubService(
      async () => token,
      async (input, init) => {
        urls.push(String(input));
        return handler(String(input), new Headers(init?.headers));
      },
    );
    return { github, urls };
  }

  it('フォルダの中身は、フォルダが先・名前の順', async () => {
    const { github, urls } = service((_, headers) => {
      expect(headers.get('Authorization')).toBe('Bearer gh-token');
      return Response.json([
        { name: 'b.ts', path: 'src/b.ts', type: 'file', size: 10 },
        { name: 'lib', path: 'src/lib', type: 'dir', size: 0 },
        { name: 'a.ts', path: 'src/a.ts', type: 'file', size: 5 },
        { name: 'sub', path: 'src/sub', type: 'submodule', size: 0 },
      ]);
    });
    const tree = await github.tree('o/r', 'src');
    expect(tree.entries.map((entry) => entry.name)).toEqual(['lib', 'a.ts', 'b.ts']);
    expect(urls).toEqual(['https://api.github.com/repos/o/r/contents/src']);
  });

  it('ファイルは文字のものだけ読む', async () => {
    const { github } = service((url) =>
      url.endsWith('logo.png') ? new Response(new Uint8Array([0x89, 0x50, 0, 0])) : new Response('const a = 1;\n'),
    );
    expect(await github.file('o/r', 'src/a.ts')).toEqual({ repo: 'o/r', path: 'src/a.ts', text: 'const a = 1;\n', size: 13 });
    expect(await github.file('o/r', 'logo.png')).toMatchObject({ text: null, note: '文字のファイルではありません' });
  });

  it('ブランチを指定して、フォルダ・ファイルを読む', async () => {
    const { github, urls } = service((url) => (url.includes('/contents/src?') ? Response.json([]) : new Response('x')));
    expect(await github.tree('o/r', 'src', 'claude/fix')).toMatchObject({ ref: 'claude/fix', entries: [] });
    await github.file('o/r', 'src/a.ts', 'claude/fix');
    expect(urls).toEqual([
      'https://api.github.com/repos/o/r/contents/src?ref=claude%2Ffix',
      'https://api.github.com/repos/o/r/contents/src/a.ts?ref=claude%2Ffix',
    ]);
  });

  it('ブランチは、最後のコミットが新しい順', async () => {
    const { github, urls } = service(() =>
      Response.json({
        data: {
          repository: {
            defaultBranchRef: { name: 'main' },
            refs: {
              totalCount: 3,
              nodes: [
                { name: 'a-old', target: { committedDate: '2026-12-01T00:00:00Z', messageHeadline: '古い' } },
                { name: 'claude/new', target: { committedDate: '2026-12-12T00:00:00Z', messageHeadline: '新しい' } },
                { name: 'main', target: { committedDate: '2026-12-10T00:00:00Z', messageHeadline: 'マージ' } },
              ],
            },
          },
        },
      }),
    );
    const result = await github.branches('o/r');
    expect(result).toMatchObject({ repo: 'o/r', defaultBranch: 'main', total: 3 });
    expect(result.branches.map((branch) => branch.name)).toEqual(['claude/new', 'main', 'a-old']);
    expect(urls).toEqual(['https://api.github.com/graphql']);
  });

  it('PR は、マージ済み・閉じた・開いているを分け、差分と CI の結果も読む', async () => {
    const pull = (number: number, extra: Record<string, unknown>) => ({
      number,
      title: `PR ${number}`,
      state: 'closed',
      merged_at: null,
      draft: false,
      user: { login: 'me' },
      updated_at: '2026-12-12T00:00:00Z',
      head: { ref: 'claude/fix', sha: 'abc123', repo: { full_name: 'o/r' } },
      base: { ref: 'main' },
      ...extra,
    });
    const { github } = service((url) => {
      if (url.includes('/pulls?')) return Response.json([pull(3, { state: 'open', draft: true }), pull(2, { merged_at: '2026-12-11T00:00:00Z' }), pull(1, {})]);
      if (url.endsWith('/pulls/3')) return Response.json(pull(3, { state: 'open', body: '説明', additions: 5, deletions: 1, changed_files: 2 }));
      if (url.includes('/pulls/3/files')) {
        return Response.json([
          { filename: 'src/a.ts', status: 'modified', additions: 4, deletions: 1, patch: '@@ -1 +1 @@\n-a\n+b' },
          { filename: 'logo.png', previous_filename: 'old.png', status: 'renamed', additions: 1, deletions: 0 },
        ]);
      }
      if (url.includes('/commits/abc123/check-runs')) return Response.json({ check_runs: [{ name: 'test', status: 'completed', conclusion: 'success' }] });
      return new Response('', { status: 404 });
    });
    const { pulls } = await github.pulls('o/r');
    expect(pulls.map((p) => [p.number, p.state, p.draft])).toEqual([
      [3, 'open', true],
      [2, 'merged', false],
      [1, 'closed', false],
    ]);
    const detail = await github.pull('o/r', '3');
    expect(detail).toMatchObject({ number: 3, body: '説明', headRepo: 'o/r', headSha: 'abc123', additions: 5, changedFiles: 2 });
    expect(detail.files).toEqual([
      { path: 'src/a.ts', status: 'modified', additions: 4, deletions: 1, patch: '@@ -1 +1 @@\n-a\n+b' },
      { path: 'logo.png', previousPath: 'old.png', status: 'renamed', additions: 1, deletions: 0, patch: null },
    ]);
    expect(detail.checks).toEqual({ total: 1, success: 1, failure: 0, pending: 0, failed: [] });
    await expect(github.pull('o/r', 'abc')).rejects.toMatchObject({ status: 400 });
  });

  it('CI の結果が読めなくても、PR は読める', async () => {
    const { github } = service((url) => {
      if (url.includes('check-runs')) return new Response('', { status: 404 });
      if (url.includes('/files')) return Response.json([]);
      return Response.json({ number: 1, title: 't', state: 'open', head: { ref: 'x', sha: 's', repo: null }, base: { ref: 'main' } });
    });
    expect(await github.pull('o/r', '1')).toMatchObject({ checks: null, headRepo: null });
  });

  it('自分のリポジトリは gh のログインが要る', async () => {
    const { github } = service(() => Response.json([]), null);
    await expect(github.repos('mine')).rejects.toMatchObject({ status: 400 });
  });

  it('回数の上限は、分かる言葉で返す', async () => {
    const { github } = service(() => new Response('', { status: 403 }));
    await expect(github.tree('o/r', '')).rejects.toThrow('回数の上限');
  });
});
