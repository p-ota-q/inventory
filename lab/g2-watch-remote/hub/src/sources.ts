import {
  after,
  articleKey,
  branchesKey,
  DOCS_KEY,
  docsPageKey,
  feedKey,
  fileKey,
  pullKey,
  pullsKey,
  SESSION_PAGE_SIZE,
  SESSIONS_KEY,
  sessionKey,
  sessionsPageKey,
  splitRepoPath,
  treeKey,
  type ArticleData,
  type BranchList,
  type CheckSummary,
  type DocLink,
  type DocsIndex,
  type DocsPageData,
  type Entry,
  type FeedData,
  type FeedList,
  type FileData,
  type LiveState,
  type Loadable,
  type PermissionPending,
  type PullData,
  type PullFile,
  type PullList,
  type PullState,
  type QuestionPending,
  type RepoList,
  type SessionData,
  type SessionInfo,
  type SessionList,
  type TreeData,
} from './data';
import { PROMPT_MAX_CHARS } from './dictation';
import type { AppState, MenuItem, MenuNode, PageRef, VoiceDraft } from './menu';
import { alignRight, dateTime, docPagesOf, layoutKey, LINE_UNITS, MAX_LINES, maxTop, pageStep, truncate, wrapText } from './text';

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

const CLAUDE_PREFIXES = ['cc:session:', 'cc:approve:', 'cc:question:', 'cc:turns:', 'cc:interrupt:', 'cc:reopen:', 'cc:read:', 'cc:pending:'];

/** Claude の画面の source から、セッションの番号を取り出す（質問の `#` から後ろは、答えた分） */
function claudeSessionId(source: string): string | null {
  for (const prefix of CLAUDE_PREFIXES) {
    const rest = after(source, prefix);
    if (rest !== null) return rest.split('#')[0];
  }
  return null;
}

/** 質問の画面の source。answers: それまでの問いに選んだ答え */
export function questionSource(id: string, answers: readonly string[] = []): string {
  return answers.length === 0 ? `cc:question:${id}` : `cc:question:${id}#${encodeURIComponent(JSON.stringify(answers))}`;
}

function answersOf(source: string): string[] {
  const at = source.indexOf('#');
  if (at < 0) return [];
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(source.slice(at + 1)));
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

/**
 * 同じデータから作る画面の source を、データのキーにする。
 * - ドキュメントの目次の中の画面（`docs:s:…`・`docs:t:…`）は、目次（`docs`）から作る
 * - PR のファイルの一覧・説明・差分（`gh:pullfiles:`・`gh:pullbody:`・`gh:pulldiff:…:番号`）は、PR（`gh:pull:`）から作る
 */
function baseKey(key: string): string {
  if (key.startsWith('docs:s:') || key.startsWith('docs:t:')) return DOCS_KEY;
  let rest: string | null;
  if ((rest = after(key, 'gh:pullfiles:')) !== null || (rest = after(key, 'gh:pullbody:')) !== null) return `gh:pull:${rest}`;
  if ((rest = after(key, 'gh:pulldiff:')) !== null) return `gh:pull:${rest.slice(0, rest.lastIndexOf(':'))}`;
  return key;
}

/** メニューの source が使うデータのキー（通知は、ブリッジから読むので null） */
export function dataKeyOfSource(source: string): string | null {
  if (source === 'notifications') return null;
  // 話した指示の画面は、送り先を決めるのに、セッションの一覧を読む
  if (source === VOICE_SOURCE || source === VOICE_TARGETS_SOURCE) return SESSIONS_KEY;
  const id = claudeSessionId(source);
  return id === null ? baseKey(source) : sessionKey(id);
}

/** ページが使うデータのキー */
export function dataKeyOfPage(page: PageRef): string | null {
  if (page.id !== 'doc' || !page.param || page.param === VOICE_TEXT_PAGE) return null;
  const id = claudeSessionId(page.param);
  return id === null ? baseKey(page.param) : sessionKey(id);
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

/** セッションのいまの状態（中身を読んでいればそちら、なければ一覧のもの） */
function liveOf(state: AppState, id: string): LiveState | null {
  return valueOf<SessionData>(state, sessionKey(id))?.live ?? sessionInfo(state, id)?.live ?? null;
}

/** 残り時間（5 秒きざみ。G2 に送り直す回数を減らす） */
export function remainingText(expiresAt: number, now: number): string {
  const left = Math.ceil((expiresAt - now) / 5_000) * 5;
  return left > 0 ? `残り ${left} 秒` : '期限切れ';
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

/**
 * 承認の選択肢の並び。自動送りでピンチが遅れると 1 つ先を選ぶので、取り消しにくい「今後も許可する」は最後に置き、
 * 「許可する」の次は「許可しない」（遅れても安全な側）にする
 */
const PERMISSION_ORDER: Record<string, number> = { allow: 0, deny: 1, allowAlways: 2 };

function permissionItems(id: string, pending: PermissionPending): MenuItem[] {
  const options = [...pending.options].sort((a, b) => (PERMISSION_ORDER[a.key] ?? 9) - (PERMISSION_ORDER[b.key] ?? 9));
  const items: MenuItem[] = options.map((option) => ({
    kind: 'action' as const,
    label: PERMISSION_LABELS[option.key] ?? option.text,
    action: { type: 'permission' as const, sessionId: id, decision: option.key, toolUseId: pending.toolUseId },
    popAfter: 1,
  }));
  // 中身（コマンド全体・差分）は、会話の記録から取れたときだけ読める
  if (pending.input) items.push({ kind: 'page', label: '中身を読む', page: 'doc', param: `cc:pending:${id}` });
  return items;
}

/**
 * 質問の選択肢。問いが 2 つ以上あるときは、1 問ずつ選んで次の問いへ進み、最後の問いで全部まとめて送る。
 * 複数選べる問いも、Watch では 1 つだけ選ぶ
 */
function questionItems(id: string, pending: QuestionPending, answers: readonly string[]): MenuItem[] {
  const { questions } = pending;
  const index = answers.length;
  const current = questions[index];
  if (!current) return [];
  const last = index === questions.length - 1;
  const items: MenuItem[] = current.options.map((option) => {
    const chosen = [...answers, option.label];
    if (!last) {
      return {
        kind: 'menu' as const,
        label: option.label,
        menu: { title: `質問 ${index + 2}/${questions.length}`, items: [], source: questionSource(id, chosen) },
      };
    }
    const map = Object.fromEntries(questions.map((q, i) => [q.question || q.header, chosen[i]]));
    return {
      kind: 'action' as const,
      label: option.label,
      action: { type: 'question' as const, sessionId: id, answer: JSON.stringify(map), toolUseId: pending.toolUseId },
      popAfter: questions.length,
    };
  });
  items.push({
    kind: 'action',
    label: '答えない（スキップ）',
    action: { type: 'question', sessionId: id, answer: 'skip', toolUseId: pending.toolUseId },
    popAfter: index + 1,
  });
  return items;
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
    const count = live.pending.questions.length;
    items.push({
      kind: 'menu',
      label: '質問に答える',
      menu: { title: count > 1 ? `質問 1/${count}` : '質問', items: [], source: questionSource(id) },
    });
  }
  const prompts = data.entries.filter((entry) => entry.kind === 'user').length;
  items.push({ kind: 'page', label: '最新を読む', page: 'doc', param: `cc:read:${id}`, follow: true });
  // いつものセッション（読むだけ）は、Even Terminal で開き直すと指示を送れる（見つけやすいよう、上の方に置く）
  if (live.connected && !live.managed) {
    items.push({ kind: 'menu', label: 'Even Terminal で開き直す', menu: { title: '開き直す', items: [], source: `cc:reopen:${id}` } });
  }
  items.push(
    { kind: 'menu', label: `指示から選ぶ（${prompts}）`, menu: { title: '指示の一覧', items: [], source: `cc:turns:${id}` } },
    { kind: 'page', label: '最初から読む', page: 'doc', param: `cc:read:${id}`, anchor: 0 },
  );
  if (live.managed && live.state !== 'idle') {
    items.push({ kind: 'menu', label: '中断する', menu: { title: '中断', items: [], source: `cc:interrupt:${id}` } });
  }
  return items;
}

function reopenItem(id: string, label: string, popAfter?: number): MenuItem {
  return { kind: 'action', label, action: { type: 'reopen', sessionId: id }, popAfter };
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
  // 承認・質問は、一覧の状態だけでも出せる（一番上のメニューから、すぐ開けるように）
  if (source.startsWith('cc:approve:') || source.startsWith('cc:question:')) {
    const live = liveOf(state, id);
    if (!live) return [{ kind: 'label', label: placeholder(state, sessionKey(id)) }];
    const pending = live.pending;
    if (source.startsWith('cc:approve:')) {
      return pending?.kind === 'permission' ? permissionItems(id, pending) : [{ kind: 'label', label: '（承認待ちはもうない）' }];
    }
    return pending?.kind === 'question' ? questionItems(id, pending, answersOf(source)) : [{ kind: 'label', label: '（質問はもうない）' }];
  }
  const data = valueOf<SessionData>(state, sessionKey(id));
  if (!data) return [{ kind: 'label', label: placeholder(state, sessionKey(id)) }];
  if (source.startsWith('cc:session:')) return sessionMenu(id, data);
  if (source.startsWith('cc:turns:')) {
    const items = turnItems(id, data.entries);
    return items.length > 0 ? items : [{ kind: 'label', label: '（指示はまだない）' }];
  }
  if (source.startsWith('cc:interrupt:')) {
    return [{ kind: 'action', label: '中断する（作業を止める）', action: { type: 'interrupt', sessionId: id }, popAfter: 1 }];
  }
  if (source.startsWith('cc:reopen:')) {
    if (data.live.managed) return [{ kind: 'label', label: '（もう開いている。指示を送れる）' }];
    return [reopenItem(id, '開き直す（PC に窓が開く）', 1)];
  }
  return [];
}

/** Claude Code で、答えを待っているセッション（一番上のメニューと、一番下の行に出す） */
export function claudeAttention(state: AppState): { count: number; first: SessionInfo | null } {
  const sessions = valueOf<SessionList>(state, SESSIONS_KEY)?.sessions ?? [];
  const waiting = sessions.filter((session) => session.live?.pending || session.live?.state === 'awaiting');
  return { count: waiting.length, first: waiting[0] ?? null };
}

/** 一番上のメニューに出す近道の、最大の数 */
const ATTENTION_ITEMS_MAX = 3;

/**
 * 一番上のメニューの先頭に出す、承認・質問への近道。
 * Even Terminal は承認を 60 秒しか待たないので、一覧やセッションの画面を通らずに、すぐ答えられるようにする
 */
export function attentionItems(state: AppState): MenuItem[] {
  const sessions = valueOf<SessionList>(state, SESSIONS_KEY)?.sessions ?? [];
  const items: MenuItem[] = [];
  for (const session of sessions) {
    const pending = session.live?.pending;
    if (!pending || items.length >= ATTENTION_ITEMS_MAX) continue;
    const name = session.project || session.title;
    items.push(
      pending.kind === 'permission'
        ? { kind: 'menu', label: `承認: ${name} ${pending.toolName}`, menu: { title: `承認: ${name}`, items: [], source: `cc:approve:${session.id}` } }
        : {
            kind: 'menu',
            label: `質問: ${name}`,
            menu: {
              title: pending.questions.length > 1 ? `質問 1/${pending.questions.length}` : `質問: ${name}`,
              items: [],
              source: questionSource(session.id),
            },
          },
    );
  }
  return items;
}

// ── 話した指示（Watch の音声入力） ─────────────────────

/** 話した指示を確かめる画面 */
export const VOICE_SOURCE = 'voice';

/** 送り先を選ぶ画面 */
const VOICE_TARGETS_SOURCE = 'voice:to';

/** 話した指示の全文を読むページ */
const VOICE_TEXT_PAGE = 'voice:text';

/** いま見ている Claude Code のセッション（開いているページ、上の階層の順に探す） */
export function viewedSessionId(state: AppState): string | null {
  const fromPage = state.page?.param ? claudeSessionId(state.page.param) : null;
  if (fromPage !== null) return fromPage;
  for (let i = state.stack.length - 1; i >= 0; i -= 1) {
    const source = state.stack[i].menu.source;
    const id = source ? claudeSessionId(source) : null;
    if (id !== null) return id;
  }
  return null;
}

/**
 * 指示を送れるセッション（Even Terminal が動かしているもの。一覧の新しい順）。
 * ほかのセッションは、PC 側の API が断る（同じ会話に 2 つのプロセスが書き込まないように）
 */
function promptTargets(state: AppState): SessionInfo[] {
  return (valueOf<SessionList>(state, SESSIONS_KEY)?.sessions ?? []).filter((session) => session.live?.connected && session.live.managed);
}

/**
 * 送り先: 見ていたセッションに送れるならそれ。見ていないときは、送れるセッションが 1 つだけならそれ。
 * 見ていたセッションが送れない（読むだけ）ときは、ほかへは回さない（見ていた会話と違う所に送らないように。開き直せば送れる）
 */
function voiceTarget(state: AppState, voice: VoiceDraft): SessionInfo | null {
  const targets = promptTargets(state);
  const viewed = targets.find((session) => session.id === voice.sessionId);
  if (viewed) return viewed;
  if (voice.sessionId !== null && sessionInfo(state, voice.sessionId)) return null;
  return targets.length === 1 ? targets[0] : null;
}

function voiceItems(source: string, state: AppState): MenuItem[] {
  const voice = state.voice;
  if (!voice) return [{ kind: 'label', label: '（話した指示はない）' }];
  if (voice.text.length > PROMPT_MAX_CHARS) return [{ kind: 'label', label: `長すぎる（${PROMPT_MAX_CHARS} 字まで）` }];
  const prompt = (session: SessionInfo, label: string, popAfter: number): MenuItem => ({
    kind: 'action',
    label,
    action: { type: 'prompt', sessionId: session.id, text: voice.text },
    popAfter,
  });
  if (source === VOICE_TARGETS_SOURCE) {
    const targets = promptTargets(state);
    if (targets.length > 0) return targets.map((session) => prompt(session, session.project || session.title, 2));
    return [{ kind: 'label', label: valueOf(state, SESSIONS_KEY) ? '（送れるセッションがない）' : placeholder(state, SESSIONS_KEY) }];
  }
  const target = voiceTarget(state, voice);
  const items: MenuItem[] = [];
  if (target) items.push(prompt(target, `送る: ${target.project || target.title}`, 1));
  // 見ていたセッションが読むだけなら、開き直せば送れる（開き直したあと、この画面に「送る」が出る）
  const viewed = voice.sessionId ? sessionInfo(state, voice.sessionId) : null;
  if (!target && viewed?.live?.connected && !viewed.live.managed) {
    items.push(reopenItem(viewed.id, `開き直す: ${viewed.project || viewed.title}`));
  }
  items.push(
    { kind: 'menu', label: target ? 'ほかのセッションに送る' : '送り先を選ぶ', menu: { title: '送り先', items: [], source: VOICE_TARGETS_SOURCE } },
    { kind: 'page', label: '全文を読む', page: 'doc', param: VOICE_TEXT_PAGE },
  );
  return items;
}

function voiceDoc(state: AppState): Doc {
  return { title: '話した指示', lines: state.voice ? wrapText(state.voice.text) : ['（話した指示はない）'], ready: true };
}

// ── ドキュメント（自分のドキュメントサイト） ─────────────────

/** ニュースの一番上に置く、ドキュメントサイトへの入口（フィードを読む前から出す） */
const DOCS_ENTRY: MenuItem = { kind: 'menu', label: 'inventory ドキュメント', menu: { title: 'ドキュメント', items: [], source: DOCS_KEY } };

const docPageItem = (link: DocLink): MenuItem => ({ kind: 'page', label: link.title, page: 'doc', param: docsPageKey(link.path) });

const STALE_INDEX: MenuItem = { kind: 'label', label: '（目次が変わった。戻って開き直す）' };

/**
 * ドキュメントサイトのメニュー。
 * - `docs`: 一番上のページの見出し（やりたいことから探す・最近の更新・分野から探す）と「すべてのページ」
 * - `docs:s:<見出し>` / `docs:s:<見出し>:<小見出し>`: その見出しの下のリンク
 * - `docs:t:<0.2.1>`: サイドバーの木（数字は、上からたどる位置）
 */
function docsItems(source: string, index: DocsIndex): MenuItem[] {
  if (source === DOCS_KEY) {
    const items: MenuItem[] = index.sections.map((section, i) => ({
      kind: 'menu',
      label: section.title,
      menu: { title: section.title, items: [], source: `docs:s:${i}` },
    }));
    items.push({ kind: 'menu', label: 'すべてのページ', menu: { title: 'すべてのページ', items: [], source: 'docs:t:' } });
    return items;
  }
  const inSection = after(source, 'docs:s:');
  if (inSection !== null) {
    const [i, j] = inSection.split(':').map(Number);
    const section = index.sections[i];
    if (!section) return [STALE_INDEX];
    if (j !== undefined) return section.groups[j]?.links.map(docPageItem) ?? [STALE_INDEX];
    return [
      ...section.links.map(docPageItem),
      ...section.groups.map((group, k): MenuItem => ({
        kind: 'menu',
        label: group.title,
        menu: { title: group.title, items: [], source: `docs:s:${i}:${k}` },
      })),
    ];
  }
  const inTree = after(source, 'docs:t:');
  if (inTree === null) return [];
  let nodes = index.tree;
  for (const part of inTree ? inTree.split('.') : []) {
    const node = nodes[Number(part)];
    if (!node || !('children' in node)) return [STALE_INDEX];
    nodes = node.children;
  }
  return nodes.map((node, k) =>
    'children' in node
      ? { kind: 'menu' as const, label: node.title, menu: { title: node.title, items: [], source: `docs:t:${inTree ? `${inTree}.` : ''}${k}` } }
      : docPageItem(node),
  );
}

// ── GitHub（ブランチ・PR） ─────────────────────────────

/** コミットの番号（40 桁）は、頭の 7 桁だけ出す */
const shortRef = (ref: string) => (/^[0-9a-f]{40}$/.test(ref) ? ref.slice(0, 7) : ref);

const repoName = (repo: string) => repo.split('/')[1] ?? repo;

const PULL_STATE_TEXT: Record<PullState, string> = { open: '開いている', merged: 'マージ済み', closed: '閉じた' };

function pullStateText(pull: { state: PullState; draft: boolean }): string {
  return pull.state === 'open' && pull.draft ? '下書き' : PULL_STATE_TEXT[pull.state];
}

/** 一覧の印（開いているものは印なし）。題名が切れないよう、短くする */
const PULL_MARKS: Record<PullState, string> = { open: '', merged: '[済] ', closed: '[閉] ' };

function pullMark(pull: { state: PullState; draft: boolean }): string {
  return pull.state === 'open' && pull.draft ? '[下書き] ' : PULL_MARKS[pull.state];
}

function checksText(checks: CheckSummary | null): string {
  if (!checks) return 'CI: 読めない';
  if (checks.total === 0) return 'CI: なし';
  const parts = [`成功 ${checks.success}`];
  if (checks.failure > 0) parts.push(`失敗 ${checks.failure}`);
  if (checks.pending > 0) parts.push(`実行中 ${checks.pending}`);
  return `CI: ${parts.join(' / ')}`;
}

const FILE_STATUS: Record<string, string> = {
  added: '追加',
  removed: '削除',
  modified: '変更',
  renamed: '名前の変更',
  copied: 'コピー',
  changed: '変更',
};

/** PR の画面の source に付ける「owner/repo:番号」 */
const pullId = (pull: PullData) => `${pull.repo}:${pull.number}`;

function pullItems(pull: PullData): MenuItem[] {
  const id = pullId(pull);
  const items: MenuItem[] = [
    { kind: 'page', label: '説明を読む', page: 'doc', param: `gh:pullbody:${id}` },
    {
      kind: 'menu',
      label: `変更されたファイル（${pull.changedFiles}）`,
      menu: { title: `#${pull.number} のファイル`, items: [], source: `gh:pullfiles:${id}` },
    },
    { kind: 'page', label: '差分をまとめて読む', page: 'doc', param: `gh:pulldiff:${id}:all` },
  ];
  // そのときのコミットで読む（マージしてブランチを消したあとも読める）
  if (pull.headRepo && pull.headSha) {
    items.push({
      kind: 'menu',
      label: `コードを読む（${pull.head}）`,
      menu: { title: `${repoName(pull.headRepo)}@${pull.head}`, items: [], source: treeKey(pull.headRepo, '', pull.headSha) },
    });
  }
  return items;
}

function pullFileItems(pull: PullData): MenuItem[] {
  const id = pullId(pull);
  const items: MenuItem[] = pull.files.map((file, index) => ({
    kind: 'page' as const,
    label: `${file.path.split('/').pop()}（${FILE_STATUS[file.status] ?? file.status} +${file.additions} -${file.deletions}）`,
    page: 'doc' as const,
    param: `gh:pulldiff:${id}:${index}`,
  }));
  if (pull.changedFiles > pull.files.length) items.push({ kind: 'label', label: `（ほか ${pull.changedFiles - pull.files.length} ファイルは PC で）` });
  return items.length > 0 ? items : [{ kind: 'label', label: '（変更がない）' }];
}

function githubItems(source: string, value: unknown): MenuItem[] | null {
  if (source.startsWith('gh:tree:')) {
    const { repo, path, ref = null, entries } = value as TreeData;
    const name = repoName(repo);
    const where = ref ? `${name}@${shortRef(ref)}` : name;
    const items: MenuItem[] = [];
    // リポジトリの一番上（既定のブランチ）にだけ、PR とブランチの入口を置く
    if (!path && !ref) {
      items.push(
        { kind: 'menu', label: 'PR', menu: { title: `${name} の PR`, items: [], source: pullsKey(repo) } },
        { kind: 'menu', label: 'ブランチ', menu: { title: `${name} のブランチ`, items: [], source: branchesKey(repo) } },
      );
    }
    if (entries.length === 0) items.push({ kind: 'label', label: '（空のフォルダ）' });
    for (const entry of entries) {
      items.push(
        entry.type === 'dir'
          ? { kind: 'menu', label: `${entry.name}/`, menu: { title: `${where}/${entry.path}`, items: [], source: treeKey(repo, entry.path, ref) } }
          : { kind: 'page', label: entry.name, page: 'doc', param: fileKey(repo, entry.path, ref) },
      );
    }
    return items;
  }
  if (source.startsWith('gh:branches:')) {
    const { repo, defaultBranch, total, branches } = value as BranchList;
    const items: MenuItem[] = branches.map((branch) => ({
      kind: 'menu' as const,
      label: `${branch.name}${branch.name === defaultBranch ? '（既定）' : ''}${branch.committedAt === null ? '' : ` ${dateTime(branch.committedAt)}`}`,
      menu: { title: `${repoName(repo)}@${branch.name}`, items: [], source: treeKey(repo, '', branch.name) },
    }));
    if (total > branches.length) items.push({ kind: 'label', label: `（ほか ${total - branches.length} 本は PC で）` });
    return items.length > 0 ? items : [{ kind: 'label', label: '（ブランチがない）' }];
  }
  if (source.startsWith('gh:pulls:')) {
    const { repo, pulls } = value as PullList;
    if (pulls.length === 0) return [{ kind: 'label', label: '（PR がない）' }];
    return pulls.map((pull) => ({
      kind: 'menu' as const,
      label: `#${pull.number} ${pullMark(pull)}${pull.title}`,
      menu: { title: `${repoName(repo)} #${pull.number}`, items: [], source: pullKey(repo, pull.number) },
    }));
  }
  if (source.startsWith('gh:pull:')) return pullItems(value as PullData);
  if (source.startsWith('gh:pullfiles:')) return pullFileItems(value as PullData);
  return null;
}

// ── メニューの項目・見出し ─────────────────────────────

/** データから作るメニューの項目。読めていなければ、理由の 1 行 */
export function sourceItems(source: string, state: AppState): MenuItem[] {
  if (source === VOICE_SOURCE || source === VOICE_TARGETS_SOURCE) return voiceItems(source, state);
  const claude = claudeItems(source, state);
  if (claude) return claude;

  const key = dataKeyOfSource(source);
  if (!key) return [];
  const value = valueOf<unknown>(state, key);
  if (source === 'news') {
    if (value === undefined) return [DOCS_ENTRY, { kind: 'label', label: placeholder(state, key) }];
    return [
      DOCS_ENTRY,
      ...(value as FeedList).feeds.map((feed) => ({
        kind: 'menu' as const,
        label: feed.title,
        menu: { title: feed.title, items: [], source: feedKey(feed.id) },
      })),
    ];
  }
  if (value === undefined) return [{ kind: 'label', label: placeholder(state, key) }];

  if (key === DOCS_KEY) return docsItems(source, value as DocsIndex);
  const github = githubItems(source, value);
  if (github) return github;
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
  if (source === SESSIONS_KEY || source.startsWith('cc:sessions:')) {
    const { sessions, offset = 0, total = 0 } = value as SessionList;
    if (sessions.length === 0) return [{ kind: 'label', label: '（セッションがない）' }];
    const items: MenuItem[] = sessions.map((session) => ({
      kind: 'menu' as const,
      label: sessionLabel(session),
      menu: { title: session.project || 'Claude Code', items: [], source: sessionKey(session.id) },
    }));
    // 古いセッションも、30 件ずつたどれる（さかのぼれる数に限りを作らない）
    const next = offset + SESSION_PAGE_SIZE;
    if (next < total) {
      items.push({
        kind: 'menu',
        label: `もっと前（${next + 1}〜 / 全 ${total} 件）`,
        menu: { title: `Claude Code（${next + 1}〜）`, items: [], source: sessionsPageKey(next) },
      });
    }
    return items;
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
  const fit = (text: string, first: string[] = []) => {
    const lines = [...first, ...wrapText(text).filter((line) => line.length > 0)];
    if (lines.length <= maxLines) return lines;
    return [...lines.slice(0, maxLines - 1), truncate(lines.slice(maxLines - 1).join(''), LINE_UNITS)];
  };
  if (source === SESSIONS_KEY) {
    const list = valueOf<SessionList>(state, SESSIONS_KEY);
    if (!list) return [];
    // つながらない理由や、確かめていない版（Even Terminal を上げて読み方が合わなくなったときに、すぐ分かるように）
    const head = list.evenTerminal !== 'connected' ? ['Even Terminal なし（読むだけ）'] : [];
    return fit(list.evenTerminalNote ?? '', head);
  }
  if (source === VOICE_SOURCE) return state.voice ? fit(`「${state.voice.text}」`) : [];
  if (source === VOICE_TARGETS_SOURCE) return ['Even Terminal で開いたものだけ'];
  // PR: 状態と題名、CI の結果と変更の量
  if (source.startsWith('gh:pull:')) {
    const pull = valueOf<PullData>(state, source);
    if (!pull) return [];
    return [
      truncate(`${pullStateText(pull)}: ${pull.title}`, LINE_UNITS),
      truncate(`${checksText(pull.checks)}　+${pull.additions} -${pull.deletions}`, LINE_UNITS),
    ];
  }
  const id = claudeSessionId(source);
  if (id === null) return [];
  const data = valueOf<SessionData>(state, sessionKey(id));
  const pending = liveOf(state, id)?.pending ?? null;
  if (source.startsWith('cc:approve:') && pending?.kind === 'permission') {
    return fit(`${pending.toolName}: ${pending.detail || pending.description}`);
  }
  if (source.startsWith('cc:question:') && pending?.kind === 'question') {
    const index = answersOf(source).length;
    const current = pending.questions[index];
    const multi = current?.multiSelect ? '（1 つ選ぶ）' : '';
    return fit(`${current?.question ?? ''}${multi}`);
  }
  if (source.startsWith('cc:reopen:')) {
    return ['PC の新しい窓で Even Terminal の下に', '開き直すと、指示を送れる', 'ほかの窓で開いていると断る'];
  }
  if (source.startsWith('cc:session:') && data) {
    const last = data.entries[data.entries.length - 1];
    return last ? [truncate(`直近: ${last.text}`, LINE_UNITS)] : [];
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

/**
 * 同じデータからは、同じ中身を使い回す（長い会話を毎回組み直さない）。
 * 1 つのデータから違う画面を作るとき（PR の説明と差分など）は、view で分ける
 */
const docCache = new WeakMap<object, Map<string, Doc>>();

function cached(value: object, build: () => Doc, view = ''): Doc {
  let views = docCache.get(value);
  if (!views) {
    views = new Map();
    docCache.set(value, views);
  }
  // 1 画面の量（行の幅）が変わったら、折り返しを作り直す
  const key = `${layoutKey()}|${view}`;
  const hit = views.get(key);
  if (hit) return hit;
  const doc = build();
  views.set(key, doc);
  return doc;
}

function articleDoc(article: ArticleData): Doc {
  return { title: article.site, lines: wrapText(`■ ${article.title}\n${article.text}`), ready: true };
}

function docsPageDoc(page: DocsPageData): Doc {
  return { title: 'ドキュメント', lines: wrapText(`■ ${page.title}\n${page.text}`), ready: true };
}

/** 字下げを残して 1 行ずつ折り返す（コード・差分） */
function codeLines(text: string): string[] {
  return text.split('\n').flatMap((line) => wrapText(line.replace(/\t/g, '  ').replace(/\r$/, '')));
}

/** PR の説明。題名・状態・ブランチ・変更の量・CI の結果（失敗した名前）のあとに、本文 */
function pullBodyDoc(pull: PullData): Doc {
  const head = [
    `■ #${pull.number} ${pull.title}`,
    `${pullStateText(pull)}　作った人: ${pull.author}`,
    `${pull.head} → ${pull.base}`,
    `${pull.changedFiles} ファイル +${pull.additions} -${pull.deletions}`,
    checksText(pull.checks),
    ...(pull.checks?.failed ?? []).map((name) => `× ${name}`),
  ];
  return { title: `#${pull.number} の説明`, lines: [...wrapText(head.join('\n')), '', ...wrapText(pull.body.trim() || '（説明はない）')], ready: true };
}

function fileDiffLines(file: PullFile): string[] {
  const name = file.previousPath ? `${file.previousPath} → ${file.path}` : file.path;
  const head = wrapText(`■ ${name}（${FILE_STATUS[file.status] ?? file.status} +${file.additions} -${file.deletions}）`);
  return [...head, ...(file.patch === null ? ['（差分を出せない: バイナリか、大きすぎる）'] : codeLines(file.patch))];
}

/** PR の差分。which: ファイルの番号か、all（全部をつなげる） */
function pullDiffDoc(pull: PullData, which: string): Doc {
  if (which === 'all') {
    const lines = pull.files.flatMap((file, index) => (index === 0 ? fileDiffLines(file) : ['', ...fileDiffLines(file)]));
    return { title: `#${pull.number} の差分`, lines: lines.length > 0 ? lines : ['（変更がない）'], ready: true };
  }
  const index = Number(which);
  const file = pull.files[index];
  if (!file) return { title: `#${pull.number} の差分`, lines: ['（ファイルが変わった。戻って開き直す）'], ready: true };
  // 見出しにはファイルの名前（何ページ目かは、見出しの後ろに付く）
  return { title: `#${pull.number} ${file.path.split('/').pop()}`, lines: fileDiffLines(file), ready: true };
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

/** 指示（自分が書いた側）の左の空き（半角 1、全角 2）。返事と見分けやすいよう、右に寄せて幅も狭くする */
const USER_INDENT_UNITS = 8;

/** 会話の 1 件を行にする。指示は見出しを付けて右に寄せ、ツールは 1 行に縮める */
function entryLines(entry: Entry): string[] {
  switch (entry.kind) {
    case 'user': {
      // 日時は括弧の外に出す（「】」は字が左に寄っていて、行の終わりに置くと右の端がそろって見えない）
      const head = `【指示】${entry.at === null ? '' : ` ${dateTime(entry.at)}`}`;
      return [alignRight(head), ...wrapText(entry.text, LINE_UNITS - USER_INDENT_UNITS).map((line) => alignRight(line))];
    }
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

/**
 * 1 件の行の空行を整える。
 * - 空行あり: 段落の区切り（続く空行は 1 つにまとめる）を残す。前後の空行は捨てる
 * - 空行なし: 空行を全部捨てる（1 画面に多く出す）
 */
function tidyLines(lines: string[], spacing: boolean): string[] {
  const blank = (line: string) => line.trim() === '';
  if (!spacing) return lines.filter((line, index) => index === 0 || !blank(line));
  const result: string[] = [];
  for (const line of lines) {
    if (blank(line) && (result.length === 0 || blank(result[result.length - 1]))) continue;
    result.push(blank(line) ? '' : line);
  }
  while (result.length > 1 && blank(result[result.length - 1])) result.pop();
  return result;
}

/** 会話の画面。spacing: 指示と返事の間・段落の間に空行を入れる（設定の「会話の空行」） */
function transcriptDoc(title: string, data: SessionData, spacing: boolean): Doc {
  const lines: string[] = [];
  const anchors: number[] = [];
  let previous: Entry['kind'] | null = null;
  for (const entry of data.entries) {
    // 指示と返事（ツールを含む）が入れ替わる所に、1 行空ける
    if (spacing && previous !== null && (previous === 'user') !== (entry.kind === 'user')) lines.push('');
    anchors.push(lines.length);
    lines.push(...tidyLines(entryLines(entry), spacing));
    previous = entry.kind;
  }
  if (lines.length === 0) lines.push('（まだ何もない）');
  return { title, lines, anchors, ready: true };
}

/** 承認の中身（コマンド全体・差分）。コードと同じく、字下げを残して折り返す */
function pendingDoc(pending: PermissionPending): Doc {
  return { title: `${pending.toolName} の中身`, lines: codeLines(pending.input ?? ''), ready: true };
}

/** ページ（読む画面）の中身 */
export function docOf(page: PageRef, state: AppState): Doc {
  if (page.param === VOICE_TEXT_PAGE) return voiceDoc(state);
  const key = dataKeyOfPage(page);
  if (!key) return { title: '', lines: [], ready: false };
  const pendingId = page.param ? after(page.param, 'cc:pending:') : null;
  if (pendingId !== null) {
    const pending = liveOf(state, pendingId)?.pending;
    if (pending?.kind !== 'permission' || !pending.input) {
      return { title: '承認の中身', lines: ['（承認待ちはもうない）'], ready: true };
    }
    return cached(pending, () => pendingDoc(pending));
  }
  const value = valueOf<object>(state, key);
  const sessionId = page.param ? after(page.param, 'cc:read:') : null;
  const title = sessionId !== null ? sessionInfo(state, sessionId)?.project || 'Claude Code' : '';
  if (value === undefined) return { title: title || '読み込み中', lines: [placeholder(state, key)], ready: false };
  if (sessionId !== null) {
    // 名前は一覧から取るので、データと名前の両方が同じときだけ使い回す
    const spacing = state.display.spacing;
    const doc = cached(value, () => transcriptDoc(title, value as SessionData, spacing), `spacing:${spacing}`);
    return doc.title === title ? doc : { ...doc, title };
  }
  if (key.startsWith('article:')) return cached(value, () => articleDoc(value as ArticleData));
  if (key.startsWith('docs:page:')) return cached(value, () => docsPageDoc(value as DocsPageData));
  if (key.startsWith('gh:file:')) return cached(value, () => fileDoc(value as FileData));
  if (key.startsWith('gh:pull:') && page.param) {
    const pull = value as PullData;
    if (page.param.startsWith('gh:pullbody:')) return cached(value, () => pullBodyDoc(pull), 'body');
    const which = page.param.slice(page.param.lastIndexOf(':') + 1);
    return cached(value, () => pullDiffDoc(pull, which), `diff:${which}`);
  }
  return { title: '', lines: [], ready: false };
}

/**
 * 長い文の見出し。コードは画面に出ている行番号、それ以外は何ページ目か（おおよそ）を付ける。
 * 画面に出すのは、短くて見出しと一緒に収まる文と、読み込み中だけ（render.ts の renderDoc）
 */
export function docPageTitle(doc: Doc, top: number): string {
  const numbers = doc.lineNumbers?.slice(top, top + MAX_LINES);
  if (numbers && numbers.length > 0) return `${doc.title} ${numbers[0]}-${numbers[numbers.length - 1]}行`;
  const count = docPagesOf(doc.lines.length);
  if (count <= 1) return doc.title;
  return `${doc.title}（${docPageNumber(top, maxTop(doc.lines.length), count)}/${count}）`;
}

/**
 * 右下に出す、何ページ目かの印（例:（2/17））。コードは画面に出ている行番号（例:（12-21行））。
 * 1 画面に収まる文は null
 */
export function docPosition(doc: Doc, top: number): string | null {
  const numbers = doc.lineNumbers?.slice(top, top + MAX_LINES);
  if (numbers && numbers.length > 0) return `（${numbers[0]}-${numbers[numbers.length - 1]}行）`;
  const count = docPagesOf(doc.lines.length);
  if (count <= 1) return null;
  return `（${docPageNumber(top, maxTop(doc.lines.length), count)}/${count}）`;
}

/**
 * 何ページ目か。1 は一番上だけ、最後は一番下だけにする。
 * 「最新を読む」や「指示から選ぶ」で開くと、ページの区切りの途中から始まるので、間のページは近い数にする
 */
function docPageNumber(top: number, lastTop: number, count: number): number {
  if (top <= 0) return 1;
  if (top >= lastTop) return count;
  return Math.min(count - 1, Math.max(2, Math.round(top / pageStep()) + 1));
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
    const { repo, ref, path } = splitRepoPath(file);
    return `https://github.com/${repo}/blob/${ref ?? 'HEAD'}/${path}`;
  }
  const pull = after(baseKey(key), 'gh:pull:');
  if (pull !== null) {
    const { repo, path } = splitRepoPath(pull);
    return `https://github.com/${repo}/pull/${path}`;
  }
  return after(key, 'docs:page:') ?? key;
}
