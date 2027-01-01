import type { PcApi } from './pc-api';

/**
 * PC 側の API から読むデータ（ニュース・ドキュメント・GitHub・Claude Code）。
 *
 * 画面ごとに要るデータを「キー」で呼ぶ（例: `news:zenn`、`gh:tree:owner/repo:src`、ブランチを指定するときは `gh:tree:owner/repo@ブランチ:src`）。
 * 読んだものは AppState.data にキーごとに入れ、読み直しの間も前の中身を出しておく。
 */

export type Loadable<T = unknown> =
  | { status: 'loading'; at: number; value?: T }
  | { status: 'ok'; at: number; value: T }
  | { status: 'error'; at: number; message: string; value?: T };

// ── API の答えの形（hub/server と合わせる） ─────────────────

export interface FeedList {
  feeds: { id: string; title: string }[];
}

export interface FeedItem {
  title: string;
  url: string;
  publishedAt: number | null;
  summary: string;
  site: string;
}

export interface FeedData {
  title: string;
  items: FeedItem[];
}

export interface ArticleData {
  title: string;
  site: string;
  url: string;
  text: string;
}

export interface RepoList {
  repos: { fullName: string; description: string; private: boolean; pushedAt: number | null }[];
}

export interface TreeData {
  repo: string;
  path: string;
  /** ブランチ（またはコミット）。null は既定のブランチ */
  ref?: string | null;
  entries: { name: string; path: string; type: 'dir' | 'file'; size: number }[];
}

export interface BranchList {
  repo: string;
  defaultBranch: string;
  total: number;
  branches: { name: string; committedAt: number | null; message: string }[];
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

export interface PullList {
  repo: string;
  pulls: PullSummary[];
}

export interface PullFile {
  path: string;
  previousPath?: string;
  status: string;
  additions: number;
  deletions: number;
  patch: string | null;
}

export interface CheckSummary {
  total: number;
  success: number;
  failure: number;
  pending: number;
  failed: string[];
}

export interface PullData extends PullSummary {
  repo: string;
  body: string;
  headRepo: string | null;
  headSha: string;
  additions: number;
  deletions: number;
  changedFiles: number;
  files: PullFile[];
  checks: CheckSummary | null;
}

export interface DocLink {
  title: string;
  path: string;
}

export type DocTreeNode = DocLink | { title: string; children: DocTreeNode[] };

export interface DocsIndex {
  title: string;
  sections: { title: string; links: DocLink[]; groups: { title: string; links: DocLink[] }[] }[];
  tree: DocTreeNode[];
}

export interface DocsPageData {
  title: string;
  path: string;
  url: string;
  text: string;
}

export interface FileData {
  repo: string;
  path: string;
  text: string | null;
  size: number;
  note?: string;
}

interface PendingBase {
  toolUseId?: string;
  /** この時刻を過ぎると、Even Terminal が自動で答える（承認は「許可しない」、質問は「スキップ」） */
  expiresAt?: number | null;
}

export interface PermissionPending extends PendingBase {
  kind: 'permission';
  toolName: string;
  description: string;
  detail: string;
  options: { key: string; text: string }[];
  /** ツールに渡す値の全体（Bash のコマンド、Edit の差分など） */
  input?: string;
}

export interface QuestionPending extends PendingBase {
  kind: 'question';
  questions: {
    question: string;
    header: string;
    multiSelect: boolean;
    options: { label: string; description: string }[];
  }[];
}

export type PendingAction = PermissionPending | QuestionPending;

export interface LiveState {
  connected: boolean;
  managed: boolean;
  state: string;
  pending: PendingAction | null;
}

export interface SessionInfo {
  id: string;
  project: string;
  title: string;
  updatedAt: number;
  sizeBytes: number;
  live: LiveState | null;
}

export interface SessionList {
  evenTerminal: 'connected' | 'disconnected';
  /** Even Terminal の困りごと（つながらない理由や、確かめていない版）。PC 側の API が古ければない */
  evenTerminalNote?: string;
  sessions: SessionInfo[];
  /** 何件目からか（古いセッションのページ） */
  offset?: number;
  /** 記録の全部の数 */
  total?: number;
}

export type EntryKind = 'user' | 'assistant' | 'tool' | 'error' | 'note';

export interface Entry {
  kind: EntryKind;
  text: string;
  at: number | null;
}

/** セッションの中身（読み足していく） */
export interface SessionData {
  entries: Entry[];
  live: LiveState;
}

// ── キー ─────────────────────────────────────────

export const SESSIONS_KEY = 'cc:sessions';

/** 一覧の 1 ページの件数（hub/server と合わせる） */
export const SESSION_PAGE_SIZE = 30;

/** 古いセッションの一覧（offset 件目から） */
export const sessionsPageKey = (offset: number) => (offset === 0 ? SESSIONS_KEY : `cc:sessions:${offset}`);

export const sessionKey = (id: string) => `cc:session:${id}`;
export const feedKey = (id: string) => `news:${id}`;
export const articleKey = (url: string) => `article:${url}`;
export const reposKey = (kind: 'mine' | 'starred') => `gh:repos:${kind}`;
/** リポジトリとブランチ（`owner/repo@ブランチ`。リポジトリの名前には @ が使えないので、最初の @ で分けられる） */
const repoRef = (repo: string, ref?: string | null) => (ref ? `${repo}@${ref}` : repo);
export const treeKey = (repo: string, path: string, ref?: string | null) => `gh:tree:${repoRef(repo, ref)}:${path}`;
export const fileKey = (repo: string, path: string, ref?: string | null) => `gh:file:${repoRef(repo, ref)}:${path}`;
export const branchesKey = (repo: string) => `gh:branches:${repo}`;
export const pullsKey = (repo: string) => `gh:pulls:${repo}`;
export const pullKey = (repo: string, number: number) => `gh:pull:${repo}:${number}`;

export const DOCS_KEY = 'docs';
export const docsPageKey = (path: string) => `docs:page:${path}`;

/**
 * `gh:tree:owner/repo@ブランチ:path` の後ろを、リポジトリ・ブランチ・道に分ける
 * （Git のブランチの名前には「:」が使えないので、最初の「:」で道と分けられる）
 */
export function splitRepoPath(rest: string): { repo: string; ref: string | null; path: string } {
  const colon = rest.indexOf(':');
  const head = colon < 0 ? rest : rest.slice(0, colon);
  const path = colon < 0 ? '' : rest.slice(colon + 1);
  const at = head.indexOf('@');
  return at < 0 ? { repo: head, ref: null, path } : { repo: head.slice(0, at), ref: head.slice(at + 1), path };
}

/** キーの前の部分（`cc:session:` など）を除いた残り。合わなければ null */
export function after(key: string, prefix: string): string | null {
  return key.startsWith(prefix) ? key.slice(prefix.length) : null;
}

// ── 読み込み ─────────────────────────────────────────

const q = encodeURIComponent;

/**
 * キーのデータを PC から読む。
 * Claude のセッションは、前に読んだ分（previous）があれば、その続きだけを読む
 */
export async function loadKey(api: PcApi, key: string, previous?: unknown): Promise<unknown> {
  if (key === 'news') return api.get<FeedList>('/news/feeds');
  if (key === DOCS_KEY) return api.get<DocsIndex>('/docs/index');
  if (key === SESSIONS_KEY) return api.get<SessionList>('/claude/sessions');

  let rest: string | null;
  if ((rest = after(key, 'cc:sessions:')) !== null) return api.get<SessionList>(`/claude/sessions?offset=${q(rest)}`);
  if ((rest = after(key, 'news:')) !== null) return api.get<FeedData>(`/news/feeds/${q(rest)}`);
  if ((rest = after(key, 'article:')) !== null) return api.get<ArticleData>(`/news/article?url=${q(rest)}`);
  if ((rest = after(key, 'gh:repos:')) !== null) return api.get<RepoList>(`/github/repos?kind=${q(rest)}`);
  if ((rest = after(key, 'docs:page:')) !== null) return api.get<DocsPageData>(`/docs/page?path=${q(rest)}`);
  if ((rest = after(key, 'gh:tree:')) !== null) {
    const { repo, ref, path } = splitRepoPath(rest);
    return api.get<TreeData>(`/github/tree?repo=${q(repo)}&path=${q(path)}${ref ? `&ref=${q(ref)}` : ''}`);
  }
  if ((rest = after(key, 'gh:file:')) !== null) {
    const { repo, ref, path } = splitRepoPath(rest);
    return api.get<FileData>(`/github/file?repo=${q(repo)}&path=${q(path)}${ref ? `&ref=${q(ref)}` : ''}`);
  }
  if ((rest = after(key, 'gh:branches:')) !== null) return api.get<BranchList>(`/github/branches?repo=${q(rest)}`);
  if ((rest = after(key, 'gh:pulls:')) !== null) return api.get<PullList>(`/github/pulls?repo=${q(rest)}`);
  if ((rest = after(key, 'gh:pull:')) !== null) {
    const { repo, path } = splitRepoPath(rest);
    return api.get<PullData>(`/github/pull?repo=${q(repo)}&number=${q(path)}`);
  }
  if ((rest = after(key, 'cc:session:')) !== null) return loadSession(api, rest, previous as SessionData | undefined);
  throw new Error(`知らないキー: ${key}`);
}

interface SessionResponse {
  total: number;
  start: number;
  entries: Entry[];
  live: LiveState;
}

async function loadSession(api: PcApi, id: string, previous?: SessionData): Promise<SessionData> {
  const known = previous?.entries.length ?? 0;
  const response = await api.get<SessionResponse>(`/claude/sessions/${q(id)}?after=${known}`);
  if (response.start === known && response.total >= known) {
    // 何も増えていなければ、同じ配列のまま返す（表示の作り直しを省ける）
    const entries = response.entries.length === 0 && previous ? previous.entries : [...(previous?.entries ?? []), ...response.entries];
    return { entries, live: response.live };
  }
  // 記録が作り直された（短くなった）ときは、はじめから読み直す
  const full = await api.get<SessionResponse>(`/claude/sessions/${q(id)}?after=0`);
  return { entries: full.entries, live: full.live };
}

/**
 * 画面に出ている間、読み直す間隔（ミリ秒）。null は読み直さない（開き直したときも前のものを使う）
 */
export function refreshInterval(key: string): number | null {
  if (key.startsWith('cc:session:')) return 2_000;
  if (key === SESSIONS_KEY) return CLAUDE_WATCH_MS;
  if (key === DOCS_KEY || key.startsWith('news:') || key.startsWith('gh:repos:')) return 10 * 60_000;
  // PR は CI の結果が変わるので、開いている間は読み直す
  if (key.startsWith('gh:pull:')) return 30_000;
  if (key.startsWith('gh:pulls:') || key.startsWith('gh:branches:')) return 60_000;
  return null;
}

/**
 * Claude Code の承認待ちを見張る間隔（どの画面でも）。
 * Even Terminal は承認を 60 秒しか待たないので、気づくまでの時間を短くしておく
 */
export const CLAUDE_WATCH_MS = 3_000;

/** 失敗したあと、もう一度読むまでの間 */
export const RETRY_MS = 5_000;

/** いま読み直すべきか */
export function shouldLoad(key: string, current: Loadable | undefined, now: number): boolean {
  if (!current) return true;
  if (current.status === 'loading') return false;
  if (current.status === 'error') return now - current.at >= RETRY_MS;
  const interval = refreshInterval(key);
  return interval !== null && now - current.at >= interval;
}
