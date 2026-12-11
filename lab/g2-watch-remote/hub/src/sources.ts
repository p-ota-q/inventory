import {
  after,
  articleKey,
  feedKey,
  fileKey,
  SESSIONS_KEY,
  sessionKey,
  splitRepoPath,
  treeKey,
  type ArticleData,
  type Entry,
  type FeedData,
  type FeedList,
  type FileData,
  type Loadable,
  type PermissionPending,
  type QuestionPending,
  type RepoList,
  type SessionData,
  type SessionInfo,
  type SessionList,
  type TreeData,
} from './data';
import type { AppState, MenuItem, MenuNode, PageRef } from './menu';
import { dateTime, LINE_UNITS, maxTop, PAGE_BODY_LINES, pagesOf, truncate, wrapText } from './text';

/**
 * PC から読んだデータから、メニューの項目と、読む画面（ページ）の中身を作る。
 *
 * メニューの source（例: `news:zenn`）が、どのデータから項目を作るかを決める。
 * Claude Code の画面（`cc:session:<id>` など）は、同じセッションのデータから、いくつかの画面を作る。
 */

// ── データの取り出し ─────────────────────────────────

function loadable(state: AppState, key: string): Loadable | undefined {
  return state.data[key];
}

function valueOf<T>(state: AppState, key: string): T | undefined {
  return loadable(state, key)?.value as T | undefined;
}

/** まだ中身がないときに出す 1 行 */
function placeholder(state: AppState, key: string): string {
  const current = loadable(state, key);
  if (current?.status === 'error') return `読めない: ${current.message}`;
  return '読み込み中';
}

// ── キー ─────────────────────────────────────────

/** Claude の画面の source から、セッションの番号を取り出す */
function claudeSessionId(source: string): string | null {
  for (const prefix of ['cc:session:', 'cc:approve:', 'cc:question:', 'cc:turns:', 'cc:interrupt:', 'cc:read:']) {
    const rest = after(source, prefix);
    if (rest !== null) return rest;
  }
  return null;
}

/** メニューの source が使うデータのキー（通知は、ブリッジから読むので null） */
export function dataKeyOfSource(source: string): string | null {
  if (source === 'notifications') return null;
  const id = claudeSessionId(source);
  return id === null ? source : sessionKey(id);
}

/** ページが使うデータのキー */
export function dataKeyOfPage(page: PageRef): string | null {
  if (page.id !== 'doc' || !page.param) return null;
  const id = after(page.param, 'cc:read:');
  return id === null ? page.param : sessionKey(id);
}

/** いまの画面に要るデータのキー */
export function requiredKeys(state: AppState): string[] {
  const keys: string[] = [];
  const source = state.stack[state.stack.length - 1].menu.source;
  const fromMenu = source ? dataKeyOfSource(source) : null;
  if (fromMenu) keys.push(fromMenu);
  if (state.page) {
    const fromPage = dataKeyOfPage(state.page);
    if (fromPage && !keys.includes(fromPage)) keys.push(fromPage);
  }
  // Claude のセッションの画面では、一覧（名前・状態）も読む
  if (keys.some((key) => key.startsWith('cc:session:')) && !keys.includes(SESSIONS_KEY)) keys.push(SESSIONS_KEY);
  return keys;
}

// ── Claude Code ─────────────────────────────────────

function sessionInfo(state: AppState, id: string): SessionInfo | undefined {
  return valueOf<SessionList>(state, SESSIONS_KEY)?.sessions.find((session) => session.id === id);
}

function stateLabel(live: SessionData['live'] | null | undefined): string {
  if (!live || !live.connected) return 'ET なし';
  if (!live.managed) return '読むだけ';
  if (live.pending) return '承認待ち';
  if (live.state === 'busy') return '作業中';
  if (live.state === 'awaiting') return '承認待ち';
  return '待ち';
}

function sessionLabel(session: SessionInfo): string {
  const live = session.live;
  const mark = live?.pending || live?.state === 'awaiting' ? '[承認] ' : live?.state === 'busy' ? '[作業中] ' : '';
  return `${mark}${session.project ? `${session.project}: ` : ''}${session.title}`;
}

const PERMISSION_LABELS: Record<string, string> = {
  allow: '許可する',
  allowAlways: '今後も許可する',
  deny: '許可しない',
};

function permissionItems(id: string, pending: PermissionPending): MenuItem[] {
  return pending.options.map((option) => ({
    kind: 'action' as const,
    label: PERMISSION_LABELS[option.key] ?? option.text,
    action: { type: 'permission' as const, sessionId: id, decision: option.key },
    popAfter: 1,
  }));
}

function questionItems(id: string, pending: QuestionPending): MenuItem[] {
  const [first] = pending.questions;
  if (!first) return [];
  const key = first.question || first.header;
  return [
    ...first.options.map((option) => ({
      kind: 'action' as const,
      label: option.label,
      action: { type: 'question' as const, sessionId: id, answer: JSON.stringify({ [key]: option.label }) },
      popAfter: 1,
    })),
    {
      kind: 'action' as const,
      label: '答えない（スキップ）',
      action: { type: 'question' as const, sessionId: id, answer: 'skip' },
      popAfter: 1,
    },
  ];
}

function sessionMenu(id: string, data: SessionData): MenuItem[] {
  const items: MenuItem[] = [];
  const { live } = data;
  if (live.pending?.kind === 'permission') {
    items.push({
      kind: 'menu',
      label: `承認待ち: ${live.pending.toolName}`,
      menu: { title: '承認', items: [], source: `cc:approve:${id}` },
    });
  }
  if (live.pending?.kind === 'question') {
    items.push({ kind: 'menu', label: '質問に答える', menu: { title: '質問', items: [], source: `cc:question:${id}` } });
  }
  const prompts = data.entries.filter((entry) => entry.kind === 'user').length;
  items.push(
    { kind: 'page', label: '最新を読む', page: 'doc', param: `cc:read:${id}`, follow: true },
    { kind: 'menu', label: `指示から選ぶ（${prompts}）`, menu: { title: '指示の一覧', items: [], source: `cc:turns:${id}` } },
    { kind: 'page', label: '最初から読む', page: 'doc', param: `cc:read:${id}`, anchor: 0 },
  );
  if (live.managed && live.state !== 'idle') {
    items.push({ kind: 'menu', label: '中断する', menu: { title: '中断', items: [], source: `cc:interrupt:${id}` } });
  }
  return items;
}

/** 指示の一覧（新しい順）。選ぶと、その指示から読む */
function turnItems(id: string, entries: readonly Entry[]): MenuItem[] {
  const items: MenuItem[] = [];
  entries.forEach((entry, index) => {
    if (entry.kind !== 'user') return;
    const when = entry.at === null ? '' : `${dateTime(entry.at)} `;
    items.push({ kind: 'page', label: `${when}${entry.text.split('\n')[0]}`, page: 'doc', param: `cc:read:${id}`, anchor: index });
  });
  return items.reverse();
}

function claudeItems(source: string, state: AppState): MenuItem[] | null {
  const id = claudeSessionId(source);
  if (id === null) return null;
  const data = valueOf<SessionData>(state, sessionKey(id));
  if (!data) return [{ kind: 'label', label: placeholder(state, sessionKey(id)) }];
  if (source.startsWith('cc:session:')) return sessionMenu(id, data);
  if (source.startsWith('cc:turns:')) {
    const items = turnItems(id, data.entries);
    return items.length > 0 ? items : [{ kind: 'label', label: '（指示はまだない）' }];
  }
  if (source.startsWith('cc:approve:')) {
    const pending = data.live.pending;
    return pending?.kind === 'permission' ? permissionItems(id, pending) : [{ kind: 'label', label: '（承認待ちはもうない）' }];
  }
  if (source.startsWith('cc:question:')) {
    const pending = data.live.pending;
    return pending?.kind === 'question' ? questionItems(id, pending) : [{ kind: 'label', label: '（質問はもうない）' }];
  }
  if (source.startsWith('cc:interrupt:')) {
    return [{ kind: 'action', label: '中断する（作業を止める）', action: { type: 'interrupt', sessionId: id }, popAfter: 1 }];
  }
  return [];
}

/** Claude Code で、答えを待っているセッション（一番上のメニューと、一番下の行に出す） */
export function claudeAttention(state: AppState): { count: number; first: SessionInfo | null } {
  const sessions = valueOf<SessionList>(state, SESSIONS_KEY)?.sessions ?? [];
  const waiting = sessions.filter((session) => session.live?.pending || session.live?.state === 'awaiting');
  return { count: waiting.length, first: waiting[0] ?? null };
}

// ── メニューの項目・見出し ─────────────────────────────

/** データから作るメニューの項目。読めていなければ、理由の 1 行 */
export function sourceItems(source: string, state: AppState): MenuItem[] {
  const claude = claudeItems(source, state);
  if (claude) return claude;

  const key = dataKeyOfSource(source);
  if (!key) return [];
  const value = valueOf<unknown>(state, key);
  if (value === undefined) return [{ kind: 'label', label: placeholder(state, key) }];

  if (source === 'news') {
    return (value as FeedList).feeds.map((feed) => ({
      kind: 'menu' as const,
      label: feed.title,
      menu: { title: feed.title, items: [], source: feedKey(feed.id) },
    }));
  }
  if (source.startsWith('news:')) {
    const { items } = value as FeedData;
    if (items.length === 0) return [{ kind: 'label', label: '（記事がない）' }];
    return items.map((item) => ({ kind: 'page' as const, label: item.title, page: 'doc' as const, param: articleKey(item.url) }));
  }
  if (source.startsWith('gh:repos:')) {
    const mine = source === 'gh:repos:mine';
    const { repos } = value as RepoList;
    if (repos.length === 0) return [{ kind: 'label', label: '（リポジトリがない）' }];
    return repos.map((repo) => ({
      kind: 'menu' as const,
      label: mine ? repo.fullName.split('/')[1] : repo.fullName,
      menu: { title: repo.fullName.split('/')[1], items: [], source: treeKey(repo.fullName, '') },
    }));
  }
  if (source.startsWith('gh:tree:')) {
    const { repo, entries } = value as TreeData;
    const name = repo.split('/')[1];
    if (entries.length === 0) return [{ kind: 'label', label: '（空のフォルダ）' }];
    return entries.map((entry) =>
      entry.type === 'dir'
        ? {
            kind: 'menu' as const,
            label: `${entry.name}/`,
            menu: { title: `${name}/${entry.path}`, items: [], source: treeKey(repo, entry.path) },
          }
        : { kind: 'page' as const, label: entry.name, page: 'doc' as const, param: fileKey(repo, entry.path) },
    );
  }
  if (source === SESSIONS_KEY) {
    const { sessions } = value as SessionList;
    if (sessions.length === 0) return [{ kind: 'label', label: '（セッションがない）' }];
    return sessions.map((session) => ({
      kind: 'menu' as const,
      label: sessionLabel(session),
      menu: { title: session.project || 'Claude Code', items: [], source: sessionKey(session.id) },
    }));
  }
  return [];
}

/** メニューの見出し（Claude のセッションは、いまの状態を出す） */
export function sourceTitle(menu: MenuNode, state: AppState): string {
  const id = menu.source ? after(menu.source, 'cc:session:') : null;
  if (id === null) return menu.title;
  const data = valueOf<SessionData>(state, sessionKey(id));
  return `${menu.title}: ${stateLabel(data?.live ?? sessionInfo(state, id)?.live)}`;
}

/** 見出しの下に出す行（承認の中身・質問の文・セッションの最後の動き） */
export function sourceHeader(menu: MenuNode, state: AppState, maxLines = 3): string[] {
  const source = menu.source;
  if (!source) return [];
  const fit = (text: string) => {
    const lines = wrapText(text).filter((line) => line.length > 0);
    if (lines.length <= maxLines) return lines;
    return [...lines.slice(0, maxLines - 1), truncate(lines.slice(maxLines - 1).join(''), LINE_UNITS)];
  };
  if (source === SESSIONS_KEY) {
    const list = valueOf<SessionList>(state, SESSIONS_KEY);
    return list && list.evenTerminal !== 'connected' ? ['Even Terminal なし（読むだけ）'] : [];
  }
  const id = claudeSessionId(source);
  if (id === null) return [];
  const data = valueOf<SessionData>(state, sessionKey(id));
  if (!data) return [];
  const pending = data.live.pending;
  if (source.startsWith('cc:approve:') && pending?.kind === 'permission') {
    return fit(`${pending.toolName}: ${pending.detail || pending.description}`);
  }
  if (source.startsWith('cc:question:') && pending?.kind === 'question') {
    const [first] = pending.questions;
    const more = pending.questions.length > 1 ? '（2 問目からは PC で）' : '';
    return fit(`${first?.question ?? ''}${more}`);
  }
  if (source.startsWith('cc:session:')) {
    const last = data.entries[data.entries.length - 1];
    return last ? [truncate(`最後: ${last.text}`, LINE_UNITS)] : [];
  }
  return [];
}

// ── 読む画面（ページ） ─────────────────────────────────

export interface Doc {
  title: string;
  lines: string[];
  /** 中身が読めたか（読み込み中・失敗のときは false） */
  ready: boolean;
  /** コードの行ごとの、元の行番号 */
  lineNumbers?: number[];
  /** Claude の会話の 1 件ごとの、始まりの行 */
  anchors?: number[];
}

/** 同じデータからは、同じ中身を使い回す（長い会話を毎回組み直さない） */
const docCache = new WeakMap<object, Doc>();

function cached(value: object, build: () => Doc): Doc {
  const hit = docCache.get(value);
  if (hit) return hit;
  const doc = build();
  docCache.set(value, doc);
  return doc;
}

function articleDoc(article: ArticleData): Doc {
  return { title: article.site, lines: wrapText(`■ ${article.title}\n${article.text}`), ready: true };
}

function fileDoc(file: FileData): Doc {
  const name = file.path.split('/').pop() ?? file.path;
  if (file.text === null) return { title: name, lines: [file.note ?? '読めない'], ready: true };
  const lines: string[] = [];
  const lineNumbers: number[] = [];
  file.text
    .replace(/\n$/, '')
    .split('\n')
    .forEach((source, index) => {
      for (const line of wrapText(source.replace(/\t/g, '  ').replace(/\r$/, ''))) {
        lines.push(line);
        lineNumbers.push(index + 1);
      }
    });
  return { title: name, lines, lineNumbers, ready: true };
}

/** 会話の 1 件を行にする。指示は見出しを付け、ツールは 1 行に縮める */
function entryLines(entry: Entry): string[] {
  switch (entry.kind) {
    case 'user':
      return [`【指示${entry.at === null ? '' : ` ${dateTime(entry.at)}`}】`, ...wrapText(entry.text)];
    case 'assistant':
      return wrapText(entry.text);
    case 'tool':
      return [truncate(`・${entry.text}`, LINE_UNITS)];
    case 'error':
      return [truncate(`× ${entry.text}`, LINE_UNITS)];
    case 'note':
      return wrapText(entry.text);
  }
}

function transcriptDoc(title: string, data: SessionData): Doc {
  const lines: string[] = [];
  const anchors: number[] = [];
  for (const entry of data.entries) {
    anchors.push(lines.length);
    lines.push(...entryLines(entry).filter((line, index) => index === 0 || line.length > 0));
  }
  if (lines.length === 0) lines.push('（まだ何もない）');
  return { title, lines, anchors, ready: true };
}

/** ページ（読む画面）の中身 */
export function docOf(page: PageRef, state: AppState): Doc {
  const key = dataKeyOfPage(page);
  if (!key) return { title: '', lines: [], ready: false };
  const value = valueOf<object>(state, key);
  const sessionId = page.param ? after(page.param, 'cc:read:') : null;
  const title = sessionId !== null ? sessionInfo(state, sessionId)?.project || 'Claude Code' : '';
  if (value === undefined) return { title: title || '読み込み中', lines: [placeholder(state, key)], ready: false };
  if (sessionId !== null) {
    // 名前は一覧から取るので、データと名前の両方が同じときだけ使い回す
    const doc = cached(value, () => transcriptDoc(title, value as SessionData));
    return doc.title === title ? doc : { ...doc, title };
  }
  if (key.startsWith('article:')) return cached(value, () => articleDoc(value as ArticleData));
  if (key.startsWith('gh:file:')) return cached(value, () => fileDoc(value as FileData));
  return { title: '', lines: [], ready: false };
}

/**
 * 長い文の見出し。コードは画面に出ている行番号、それ以外は何ページ目か（おおよそ）を付ける
 */
export function docPageTitle(doc: Doc, top: number): string {
  const numbers = doc.lineNumbers?.slice(top, top + PAGE_BODY_LINES);
  if (numbers && numbers.length > 0) return `${doc.title} ${numbers[0]}-${numbers[numbers.length - 1]}行`;
  const count = pagesOf(doc.lines.length);
  if (count <= 1) return doc.title;
  const shown = top >= maxTop(doc.lines.length) ? count : Math.floor(top / PAGE_BODY_LINES) + 1;
  return `${doc.title}（${shown}/${count}）`;
}

/**
 * 読む画面の位置を、中身に合わせて決める。
 * - anchor（指示から選んだとき）: その指示を画面の一番上に出す
 * - follow（最新を読む）: 中身が増えたら、最後まで出す
 */
export function settlePage(state: AppState): AppState {
  const page = state.page;
  if (!page || page.id !== 'doc') return state;
  const doc = docOf(page, state);
  if (!doc.ready) return state;
  const lastTop = maxTop(doc.lines.length);
  let top = page.index;
  if (page.anchor !== undefined) top = doc.anchors?.[page.anchor] ?? 0;
  if (page.follow) top = lastTop;
  top = Math.max(0, Math.min(lastTop, top));
  if (top === page.index && page.anchor === undefined) return state;
  return { ...state, page: { ...page, index: top, anchor: undefined } };
}

/** 記事・ファイルの、元のページの場所（スマホ側の画面に出す） */
export function describeKey(key: string): string {
  const article = after(key, 'article:');
  if (article !== null) return article;
  const file = after(key, 'gh:file:');
  if (file !== null) {
    const { repo, path } = splitRepoPath(file);
    return `https://github.com/${repo}/blob/HEAD/${path}`;
  }
  return key;
}
