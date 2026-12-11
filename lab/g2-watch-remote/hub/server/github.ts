import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { TtlCache, type FetchFn } from './fetch-text.ts';
import { ApiError } from './http.ts';

/**
 * GitHub のリポジトリのコード・ブランチ・PR を読む（読むだけ。書き込みはしない）。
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

/** ブランチの名前。空なら既定のブランチ。Git で使えない文字・「..」は受け付けない */
export function checkRef(ref: string | null): string | null {
  const value = (ref ?? '').trim();
  if (!value) return null;
  if (value.length > 200 || !/^[^\s~^:?*[\\]+$/.test(value) || value.includes('..') || value.includes('@{') || /^[-/]/.test(value)) {
    throw new ApiError(400, 'ref');
  }
  return value;
}

export function checkNumber(value: string | null): number {
  const number = Number(value);
  if (!Number.isInteger(number) || number <= 0) throw new ApiError(400, 'number');
  return number;
}

export interface Branch {
  name: string;
  /** 最後のコミットの時刻（ミリ秒） */
  committedAt: number | null;
  /** 最後のコミットのメッセージの 1 行目 */
  message: string;
}

export type PullState = 'open' | 'closed' | 'merged';

export interface PullSummary {
  number: number;
  title: string;
  state: PullState;
  draft: boolean;
  author: string;
  updatedAt: number | null;
  head: string;
  base: string;
}

export interface PullFile {
  path: string;
  /** 名前を変えたときの、前の道 */
  previousPath?: string;
  status: string;
  additions: number;
  deletions: number;
  /** 差分（unified diff の @@ から先）。バイナリ・大きすぎるときは null */
  patch: string | null;
}

/** CI（GitHub の Checks）の結果の数 */
export interface CheckSummary {
  total: number;
  success: number;
  failure: number;
  pending: number;
  /** 失敗したものの名前 */
  failed: string[];
}

export interface PullDetail extends PullSummary {
  repo: string;
  body: string;
  /** コードを読むときのリポジトリと、その時点のコミット（フォークのリポジトリが消えていれば repo は null） */
  headRepo: string | null;
  headSha: string;
  additions: number;
  deletions: number;
  changedFiles: number;
  files: PullFile[];
  checks: CheckSummary | null;
}

/** 1 つのファイルの差分の上限（G2 で読める量を大きく超える分は切る） */
const MAX_PATCH_CHARS = 20_000;

/** ブランチの一覧に出す数の上限 */
const MAX_BRANCHES = 100;

const FAILED_CONCLUSIONS = new Set(['failure', 'timed_out', 'cancelled', 'action_required', 'startup_failure', 'stale']);

/** CI の結果（check runs）を数える。終わっていないものは実行中 */
export function summarizeChecks(runs: readonly Record<string, unknown>[]): CheckSummary {
  const summary: CheckSummary = { total: runs.length, success: 0, failure: 0, pending: 0, failed: [] };
  for (const run of runs) {
    if (run.status !== 'completed') summary.pending += 1;
    else if (FAILED_CONCLUSIONS.has(String(run.conclusion))) {
      summary.failure += 1;
      summary.failed.push(String(run.name));
    } else summary.success += 1;
  }
  return summary;
}

function pullState(raw: Record<string, unknown>): PullState {
  if (raw.merged_at) return 'merged';
  return raw.state === 'open' ? 'open' : 'closed';
}

function pullSummary(raw: Record<string, unknown>): PullSummary {
  const head = (raw.head ?? {}) as Record<string, unknown>;
  const base = (raw.base ?? {}) as Record<string, unknown>;
  const user = (raw.user ?? {}) as Record<string, unknown>;
  return {
    number: Number(raw.number),
    title: String(raw.title ?? ''),
    state: pullState(raw),
    draft: raw.draft === true,
    author: String(user.login ?? ''),
    updatedAt: typeof raw.updated_at === 'string' ? Date.parse(raw.updated_at) : null,
    head: String(head.ref ?? ''),
    base: String(base.ref ?? ''),
  };
}

function withRef(path: string, ref: string | null): string {
  return ref ? `${path}?ref=${encodeURIComponent(ref)}` : path;
}

export class GitHubService {
  private readonly cache = new TtlCache<unknown>(5 * 60_000, 300);
  /** PR・ブランチは動くもの（CI の結果など）なので、短く覚える */
  private readonly liveCache = new TtlCache<unknown>(30_000, 100);

  constructor(
    private readonly token: TokenProvider = ghCliToken(),
    private readonly fetchFn: FetchFn = fetch,
  ) {}

  private async request(path: string, accept = 'application/vnd.github+json', init: { method?: string; body?: string } = {}): Promise<Response> {
    const token = await this.token();
    const headers: Record<string, string> = {
      Accept: accept,
      'User-Agent': 'G2WatchRemote/0.1',
      'X-GitHub-Api-Version': '2022-11-28',
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (init.body) headers['Content-Type'] = 'application/json';
    let response: Response;
    try {
      response = await this.fetchFn(`${API}${path}`, { ...init, headers, signal: AbortSignal.timeout(15_000) });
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

  private json<T>(path: string, cache: TtlCache<unknown> = this.cache): Promise<T> {
    return cache.get(path, async () => (await this.request(path)).json()) as Promise<T>;
  }

  private async requireToken(): Promise<void> {
    if (!(await this.token())) throw new ApiError(400, 'PC の gh にログインしていません（gh auth login）');
  }

  /** mine: 自分のリポジトリ（最近 push した順）、starred: スターを付けたリポジトリ */
  async repos(kind: string): Promise<{ repos: Repo[] }> {
    await this.requireToken();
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

  /** フォルダの中身（フォルダが先、名前の順）。ref: ブランチの名前かコミット（なければ既定のブランチ） */
  async tree(
    repoParam: string | null,
    pathParam: string | null,
    refParam: string | null = null,
  ): Promise<{ repo: string; path: string; ref: string | null; entries: TreeEntry[] }> {
    const repo = checkRepo(repoParam);
    const path = checkPath(pathParam);
    const ref = checkRef(refParam);
    const raw = await this.json<unknown>(withRef(`/repos/${repo}/contents/${encodePath(path)}`, ref));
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
    return { repo, path, ref, entries };
  }

  /** ファイルの中身（文字のファイルだけ） */
  async file(repoParam: string | null, pathParam: string | null, refParam: string | null = null): Promise<SourceFile> {
    const repo = checkRepo(repoParam);
    const path = checkPath(pathParam);
    const ref = checkRef(refParam);
    if (!path) throw new ApiError(400, 'path');
    return this.cache.get(`raw:${repo}@${ref ?? ''}/${path}`, async () => {
      const response = await this.request(withRef(`/repos/${repo}/contents/${encodePath(path)}`, ref), 'application/vnd.github.raw');
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.length > MAX_FILE_BYTES) {
        return { repo, path, text: null, size: bytes.length, note: '大きすぎて読めません' };
      }
      if (isBinary(bytes)) return { repo, path, text: null, size: bytes.length, note: '文字のファイルではありません' };
      return { repo, path, text: new TextDecoder().decode(bytes), size: bytes.length };
    }) as Promise<SourceFile>;
  }

  /**
   * ブランチの一覧（最後のコミットが新しい順）。Claude Code が作ったブランチを見つけやすいように。
   * REST ではコミットの時刻が取れないので、GraphQL で読む（鍵が要る）
   */
  async branches(repoParam: string | null): Promise<{ repo: string; defaultBranch: string; total: number; branches: Branch[] }> {
    const repo = checkRepo(repoParam);
    await this.requireToken();
    const [owner, name] = repo.split('/');
    const query = `query($owner: String!, $name: String!) {
      repository(owner: $owner, name: $name) {
        defaultBranchRef { name }
        refs(refPrefix: "refs/heads/", first: ${MAX_BRANCHES}) {
          totalCount
          nodes { name target { ... on Commit { committedDate messageHeadline } } }
        }
      }
    }`;
    const raw = (await this.liveCache.get(`branches:${repo}`, async () => {
      const response = await this.request('/graphql', 'application/json', { method: 'POST', body: JSON.stringify({ query, variables: { owner, name } }) });
      return response.json();
    })) as { data?: { repository?: Record<string, any> | null }; errors?: { message?: string }[] };
    const repository = raw.data?.repository;
    if (!repository) throw new ApiError(404, raw.errors?.[0]?.message ?? '見つかりません');
    const branches: Branch[] = (repository.refs?.nodes ?? []).map((node: Record<string, any>) => ({
      name: String(node.name),
      committedAt: typeof node.target?.committedDate === 'string' ? Date.parse(node.target.committedDate) : null,
      message: String(node.target?.messageHeadline ?? ''),
    }));
    branches.sort((a, b) => (b.committedAt ?? 0) - (a.committedAt ?? 0));
    return { repo, defaultBranch: String(repository.defaultBranchRef?.name ?? ''), total: Number(repository.refs?.totalCount ?? branches.length), branches };
  }

  /** PR の一覧（開いているものも閉じたものも、更新が新しい順に 30 件） */
  async pulls(repoParam: string | null): Promise<{ repo: string; pulls: PullSummary[] }> {
    const repo = checkRepo(repoParam);
    const raw = await this.json<Record<string, unknown>[]>(`/repos/${repo}/pulls?state=all&sort=updated&direction=desc&per_page=30`, this.liveCache);
    return { repo, pulls: raw.map(pullSummary) };
  }

  /** PR の中身（説明・変更されたファイルの差分・CI の結果） */
  async pull(repoParam: string | null, numberParam: string | null): Promise<PullDetail> {
    const repo = checkRepo(repoParam);
    const number = checkNumber(numberParam);
    const [raw, files] = await Promise.all([
      this.json<Record<string, unknown>>(`/repos/${repo}/pulls/${number}`, this.liveCache),
      this.json<Record<string, unknown>[]>(`/repos/${repo}/pulls/${number}/files?per_page=100`, this.liveCache),
    ]);
    const head = (raw.head ?? {}) as Record<string, unknown>;
    const headSha = String(head.sha ?? '');
    // CI の結果は読めなくても（権限がないなど）、PR は読めるようにする
    const checks = headSha
      ? await this.json<{ check_runs?: Record<string, unknown>[] }>(`/repos/${repo}/commits/${headSha}/check-runs?per_page=100`, this.liveCache)
          .then((body) => summarizeChecks(body.check_runs ?? []))
          .catch(() => null)
      : null;
    return {
      ...pullSummary(raw),
      repo,
      body: typeof raw.body === 'string' ? raw.body : '',
      headRepo: typeof (head.repo as Record<string, unknown> | null)?.full_name === 'string' ? String((head.repo as Record<string, unknown>).full_name) : null,
      headSha,
      additions: Number(raw.additions ?? 0),
      deletions: Number(raw.deletions ?? 0),
      changedFiles: Number(raw.changed_files ?? files.length),
      files: files.map((file) => {
        const patch = typeof file.patch === 'string' ? file.patch : null;
        return {
          path: String(file.filename),
          ...(typeof file.previous_filename === 'string' ? { previousPath: file.previous_filename } : {}),
          status: String(file.status ?? ''),
          additions: Number(file.additions ?? 0),
          deletions: Number(file.deletions ?? 0),
          patch: patch && patch.length > MAX_PATCH_CHARS ? `${patch.slice(0, MAX_PATCH_CHARS)}\n…（長いので、ここまで）` : patch,
        };
      }),
      checks,
    };
  }
}
