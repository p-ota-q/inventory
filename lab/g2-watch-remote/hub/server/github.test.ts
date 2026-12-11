import { describe, expect, it } from 'vitest';
import { checkPath, checkRepo, GitHubService } from './github.ts';

describe('入力の確かめ', () => {
  it('リポジトリは「持ち主/名前」だけ、道は「..」を受け付けない', () => {
    expect(checkRepo('p-ota-q/inventory')).toBe('p-ota-q/inventory');
    expect(() => checkRepo('a/b/c')).toThrow();
    expect(() => checkRepo(null)).toThrow();
    expect(checkPath('/src/main.ts/')).toBe('src/main.ts');
    expect(checkPath(null)).toBe('');
    expect(() => checkPath('src/../../x')).toThrow();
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

  it('自分のリポジトリは gh のログインが要る', async () => {
    const { github } = service(() => Response.json([]), null);
    await expect(github.repos('mine')).rejects.toMatchObject({ status: 400 });
  });

  it('回数の上限は、分かる言葉で返す', async () => {
    const { github } = service(() => new Response('', { status: 403 }));
    await expect(github.tree('o/r', '')).rejects.toThrow('回数の上限');
  });
});
