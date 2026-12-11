import type { PcApi } from './pc-api';

/**
 * PC 側の API から読むデータ（ニュース・GitHub・Claude Code）。
 *
 * 画面ごとに要るデータを「キー」で呼ぶ（例: `news:zenn`、`gh:tree:owner/repo:src`）。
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
  entries: { name: string; path: string; type: 'dir' | 'file'; size: number }[];
}

export interface FileData {
  repo: string;
  path: string;
  text: string | null;
  size: number;
  note?: string;
}

export interface PermissionPending {
  kind: 'permission';
  toolName: string;
  description: string;
  detail: string;
  options: { key: string; text: string }[];
}

export interface QuestionPending {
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
  sessions: SessionInfo[];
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

export const sessionKey = (id: string) => `cc:session:${id}`;
export const feedKey = (id: string) => `news:${id}`;
export const articleKey = (url: string) => `article:${url}`;
export const reposKey = (kind: 'mine' | 'starred') => `gh:repos:${kind}`;
export const treeKey = (repo: string, path: string) => `gh:tree:${repo}:${path}`;
export const fileKey = (repo: string, path: string) => `gh:file:${repo}:${path}`;

/** `gh:tree:owner/repo:path` の後ろを、リポジトリと道に分ける */
export function splitRepoPath(rest: string): { repo: string; path: string } {
  const at = rest.indexOf(':');
  return at < 0 ? { repo: rest, path: '' } : { repo: rest.slice(0, at), path: rest.slice(at + 1) };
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
  if (key === SESSIONS_KEY) return api.get<SessionList>('/claude/sessions');

  let rest: string | null;
  if ((rest = after(key, 'news:')) !== null) return api.get<FeedData>(`/news/feeds/${q(rest)}`);
  if ((rest = after(key, 'article:')) !== null) return api.get<ArticleData>(`/news/article?url=${q(rest)}`);
  if ((rest = after(key, 'gh:repos:')) !== null) return api.get<RepoList>(`/github/repos?kind=${q(rest)}`);
  if ((rest = after(key, 'gh:tree:')) !== null) {
    const { repo, path } = splitRepoPath(rest);
    return api.get<TreeData>(`/github/tree?repo=${q(repo)}&path=${q(path)}`);
  }
  if ((rest = after(key, 'gh:file:')) !== null) {
    const { repo, path } = splitRepoPath(rest);
    return api.get<FileData>(`/github/file?repo=${q(repo)}&path=${q(path)}`);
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
  if (key === SESSIONS_KEY) return 5_000;
  if (key.startsWith('news:') || key.startsWith('gh:repos:')) return 10 * 60_000;
  return null;
}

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
