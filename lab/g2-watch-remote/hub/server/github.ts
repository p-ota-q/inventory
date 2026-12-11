import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { TtlCache, type FetchFn } from './fetch-text.ts';
import { ApiError } from './http.ts';

/**
 * GitHub のリポジトリのコードを読む（読むだけ。書き込みはしない）。
 *
 * 鍵は、PC の GitHub CLI（`gh auth token`）のものを使い、PC の外には出さない。
 * gh がなければ、鍵なし（公開リポジトリだけ、1 時間に 60 回まで）で読む。
 */

export interface Repo {
  fullName: string;
  description: string;
  private: boolean;
  pushedAt: number | null;
}

export interface TreeEntry {
  name: string;
  path: string;
  type: 'dir' | 'file';
  size: number;
}

export interface SourceFile {
  repo: string;
  path: string;
  /** ファイルの中身。読めない（大きすぎる・バイナリ）ときは null */
  text: string | null;
  size: number;
  note?: string;
}

const API = 'https://api.github.com';

/** 読むファイルの大きさの上限（G2 で読める量を大きく超える分は読まない） */
const MAX_FILE_BYTES = 400 * 1024;

const REPO_PATTERN = /^[\w.-]+\/[\w.-]+$/;

export type TokenProvider = () => Promise<string | null>;

/** `gh auth token` の鍵を 1 回だけ読む（失敗したら鍵なし） */
export function ghCliToken(): TokenProvider {
  let cached: Promise<string | null> | null = null;
  return () => {
    cached ??= promisify(execFile)('gh', ['auth', 'token'], { timeout: 5_000, windowsHide: true })
      .then(({ stdout }) => stdout.trim() || null)
      .catch(() => null);
    return cached;
  };
}

export function checkRepo(repo: string | null): string {
  if (!repo || !REPO_PATTERN.test(repo)) throw new ApiError(400, 'repo');
  return repo;
}

/** リポジトリの中の道。「..」や先頭の「/」は受け付けない */
export function checkPath(path: string | null): string {
  const value = (path ?? '').replace(/^\/+|\/+$/g, '');
  if (value.split('/').some((part) => part === '..' || part === '.')) throw new ApiError(400, 'path');
  return value;
}

function encodePath(path: string): string {
  return path.split('/').filter(Boolean).map(encodeURIComponent).join('/');
}

/** 中身に NUL があればバイナリとみなす */
function isBinary(bytes: Uint8Array): boolean {
  return bytes.subarray(0, 8000).includes(0);
}

export class GitHubService {
  private readonly cache = new TtlCache<unknown>(5 * 60_000, 300);

  constructor(
    private readonly token: TokenProvider = ghCliToken(),
    private readonly fetchFn: FetchFn = fetch,
  ) {}

  private async request(path: string, accept = 'application/vnd.github+json'): Promise<Response> {
    const token = await this.token();
    const headers: Record<string, string> = {
      Accept: accept,
      'User-Agent': 'G2WatchRemote/0.1',
      'X-GitHub-Api-Version': '2022-11-28',
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    let response: Response;
    try {
      response = await this.fetchFn(`${API}${path}`, { headers, signal: AbortSignal.timeout(15_000) });
    } catch (error) {
      throw new ApiError(502, `GitHub に届きません（${error instanceof Error ? error.message : String(error)}）`);
    }
    if (response.status === 404) throw new ApiError(404, '見つかりません');
    if (response.status === 403 || response.status === 429) {
      throw new ApiError(502, token ? 'GitHub の回数の上限です' : 'GitHub の回数の上限です（PC で gh auth login すると増える）');
    }
    if (!response.ok) throw new ApiError(502, `GitHub が答えません（HTTP ${response.status}）`);
    return response;
  }

  private json<T>(path: string): Promise<T> {
    return this.cache.get(path, async () => (await this.request(path)).json()) as Promise<T>;
  }

  /** mine: 自分のリポジトリ（最近 push した順）、starred: スターを付けたリポジトリ */
  async repos(kind: string): Promise<{ repos: Repo[] }> {
    const token = await this.token();
    if (!token) throw new ApiError(400, 'PC の gh にログインしていません（gh auth login）');
    const path =
      kind === 'starred' ? '/user/starred?per_page=40&sort=updated' : '/user/repos?per_page=40&sort=pushed&affiliation=owner';
    const raw = await this.json<Record<string, unknown>[]>(path);
    return {
      repos: raw.map((repo) => ({
        fullName: String(repo.full_name),
        description: typeof repo.description === 'string' ? repo.description : '',
        private: repo.private === true,
        pushedAt: typeof repo.pushed_at === 'string' ? Date.parse(repo.pushed_at) : null,
      })),
    };
  }

  /** フォルダの中身（フォルダが先、名前の順） */
  async tree(repoParam: string | null, pathParam: string | null): Promise<{ repo: string; path: string; entries: TreeEntry[] }> {
    const repo = checkRepo(repoParam);
    const path = checkPath(pathParam);
    const raw = await this.json<unknown>(`/repos/${repo}/contents/${encodePath(path)}`);
    if (!Array.isArray(raw)) throw new ApiError(400, 'フォルダではありません');
    const entries = (raw as Record<string, unknown>[])
      .filter((entry) => entry.type === 'dir' || entry.type === 'file')
      .map((entry) => ({
        name: String(entry.name),
        path: String(entry.path),
        type: entry.type as 'dir' | 'file',
        size: Number(entry.size ?? 0),
      }))
      .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'dir' ? -1 : 1));
    return { repo, path, entries };
  }

  /** ファイルの中身（文字のファイルだけ） */
  async file(repoParam: string | null, pathParam: string | null): Promise<SourceFile> {
    const repo = checkRepo(repoParam);
    const path = checkPath(pathParam);
    if (!path) throw new ApiError(400, 'path');
    return this.cache.get(`raw:${repo}/${path}`, async () => {
      const response = await this.request(`/repos/${repo}/contents/${encodePath(path)}`, 'application/vnd.github.raw');
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.length > MAX_FILE_BYTES) {
        return { repo, path, text: null, size: bytes.length, note: '大きすぎて読めません' };
      }
      if (isBinary(bytes)) return { repo, path, text: null, size: bytes.length, note: '文字のファイルではありません' };
      return { repo, path, text: new TextDecoder().decode(bytes), size: bytes.length };
    }) as Promise<SourceFile>;
  }
}
