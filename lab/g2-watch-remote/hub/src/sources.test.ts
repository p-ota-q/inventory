import { describe, expect, it } from 'vitest';
import {
  articleKey,
  branchesKey,
  DOCS_KEY,
  docsPageKey,
  feedKey,
  fileKey,
  loadKey,
  pullKey,
  pullsKey,
  reposKey,
  SESSIONS_KEY,
  sessionKey,
  sessionsPageKey,
  shouldLoad,
  treeKey,
  type Entry,
  type LiveState,
  type SessionData,
  type SessionList,
} from './data';
import type { RemoteInput } from './input';
import { currentFrame, entriesOf, initialState, reduce, tick, VOICE_SEND_GUARD_MS, withData, withVoice, type AppState } from './menu';
import { PcApi, PcApiError } from './pc-api';
import { lineCount, MAX_LINES, pageCount, POSITION_MS, render } from './render';
import { requiredKeys, settlePage } from './sources';
import { alignRight, displayPx, LINE_UNITS } from './text';

const T0 = 1_000_000;
const ID = '11111111-1111-4111-8111-111111111111';

function press(state: AppState, input: RemoteInput, now = T0) {
  const result = reduce(
    state,
    { input, source: 'watch' },
    { now, pageCount: (page) => pageCount(page, state), lineCount: (page) => lineCount(page, state) },
  );
  return { ...result, state: settlePage(result.state) };
}

function run(inputs: RemoteInput[], start: AppState): AppState {
  return inputs.reduce((state, input) => press(state, input).state, start);
}

const ok = (value: unknown) => ({ status: 'ok' as const, at: T0, value });

function put(state: AppState, key: string, value: unknown): AppState {
  return settlePage(withData(state, key, ok(value)));
}

const lines = (state: AppState, now = T0) => render(state, { bridge: 'connected', now }).split('\n');
/** 操作から少したったあとの画面（読む画面は、一番上に重ねた何ページ目かが消え、中身だけになる） */
const later = (state: AppState) => lines(state, T0 + POSITION_MS);
/** 読む画面の一番下の行（開いた・送った直後は、右端に何ページ目かが出る） */
const corner = (state: AppState) => lines(state)[MAX_LINES - 1];

/** いまのメニューで、ラベルに指定の文字を含む項目まで手で動かして決定する */
function choose(state: AppState, label: string): AppState {
  const index = entriesOf(state).findIndex((entry) => 'label' in entry && entry.label.includes(label));
  expect(index, `「${label}」がない: ${entriesOf(state).map((e) => ('label' in e ? e.label : e.kind)).join(', ')}`).toBeGreaterThanOrEqual(0);
  const cursor = currentFrame(state).cursor;
  const moves: RemoteInput[] = Array(Math.abs(index - cursor)).fill(index > cursor ? 'scroll_down' : 'scroll_up');
  return run([...moves, 'tap'], state);
}

describe('ニュース', () => {
  it('フィード → 記事の一覧 → 本文、の順に読む', () => {
    let state = choose(initialState(T0), 'ニュース');
    expect(requiredKeys(state)).toEqual(['news']);
    // ドキュメントサイトの入口は、フィードを読む前から出す
    expect(lines(state).slice(2, 4)).toEqual(['  inventory ドキュメント >', '  読み込み中']);

    state = put(state, 'news', { feeds: [{ id: 'zenn', title: 'Zenn トレンド' }] });
    state = choose(state, 'Zenn トレンド');
    expect(requiredKeys(state)).toEqual([feedKey('zenn')]);
    state = put(state, feedKey('zenn'), {
      title: 'Zenn トレンド',
      items: [{ title: '記事 A', url: 'https://zenn.dev/a', publishedAt: null, summary: '', site: 'zenn.dev' }],
    });
    state = choose(state, '記事 A');
    expect(state.page).toMatchObject({ id: 'doc', param: articleKey('https://zenn.dev/a') });
    expect(lines(state)[1]).toBe('読み込み中');

    const body = Array.from({ length: 12 }, (_, i) => `段落 ${i + 1}`).join('\n');
    state = put(state, articleKey('https://zenn.dev/a'), { title: '記事 A', site: 'zenn.dev', url: 'https://zenn.dev/a', text: body });
    // 開いた直後は、一番下の行の右端に何ページ目かを出す。少したつと消える
    expect(lines(state).slice(0, 2)).toEqual(['■ 記事 A', '段落 1']);
    expect(corner(state)).toMatch(/（1\/2）$/);
    expect(later(state)[MAX_LINES - 1]).not.toMatch(/（1\/2）$/);
  });

  it('読めないときは、理由を出す', () => {
    let state = choose(initialState(T0), 'ニュース');
    state = withData(state, 'news', { status: 'error', at: T0, message: 'PC につながらない' });
    expect(lines(state)[3]).toBe('  読めない: PC につながらない');
  });
});

describe('GitHub', () => {
  it('リポジトリ → フォルダ → ファイル。コードは行番号を右下に出す', () => {
    let state = choose(choose(initialState(T0), 'GitHub'), '自分のリポジトリ');
    state = put(state, reposKey('mine'), {
      repos: [{ fullName: 'me/app', description: '', private: false, pushedAt: null }],
    });
    state = choose(state, 'app');
    expect(requiredKeys(state)).toEqual([treeKey('me/app', '')]);
    state = put(state, treeKey('me/app', ''), {
      repo: 'me/app',
      path: '',
      entries: [
        { name: 'src', path: 'src', type: 'dir', size: 0 },
        { name: 'main.ts', path: 'main.ts', type: 'file', size: 10 },
      ],
    });
    // リポジトリの一番上には、PR とブランチの入口がある
    expect(entriesOf(state).map((entry) => ('label' in entry ? entry.label : ''))).toEqual(['← 戻る', 'PR', 'ブランチ', 'src/', 'main.ts']);

    state = choose(state, 'main.ts');
    const code = Array.from({ length: 8 }, (_, i) => `\tline${i + 1}();`).join('\n');
    state = put(state, fileKey('me/app', 'main.ts'), { repo: 'me/app', path: 'main.ts', text: `${code}\n`, size: 100 });
    expect(lines(state).slice(0, 2)).toEqual(['  line1();', '  line2();']);
    expect(corner(state)).toMatch(/^ {2}line7\(\);[ 　]+（1-7行）$/);
    expect(later(state)[MAX_LINES - 1]).toBe('  line7();');
    // 最後の画面は、末尾の行までちょうど出す。その先には行かない（長い文は折り返さない）
    state = press(state, 'scroll_down').state;
    expect(lines(state)[0]).toBe('  line2();');
    expect(corner(state)).toMatch(/（2-8行）$/);
    expect(press(state, 'scroll_down').state.page?.index).toBe(1);
  });
});

describe('ドキュメント', () => {
  const INDEX = {
    title: 'inventory ドキュメント',
    sections: [
      { title: 'やりたいことから探す', links: [], groups: [{ title: 'ログインを付けたい', links: [{ title: '認証の選び方', path: '/docs/notes/auth/' }] }] },
      { title: '最近の更新', links: [{ title: 'G2 リモコン', path: '/docs/lab/g2/' }], groups: [] },
    ],
    tree: [
      { title: 'トップ', path: '/docs/' },
      { title: '技術メモ', children: [{ title: 'AWS', children: [{ title: '認証の選び方', path: '/docs/notes/auth/' }] }] },
    ],
  };

  it('ニュース → ドキュメント → 見出し → 小見出し → ページ、の順に読む', () => {
    let state = choose(choose(initialState(T0), 'ニュース'), 'inventory ドキュメント');
    expect(requiredKeys(state)).toEqual([DOCS_KEY]);
    state = put(state, DOCS_KEY, INDEX);
    expect(lines(state).slice(2, 5)).toEqual(['  やりたいことから探す >', '  最近の更新 >', '  すべてのページ >']);

    state = choose(choose(state, 'やりたいことから探す'), 'ログインを付けたい');
    // 目次の中の画面は、目次のデータから作る（読み直さない）
    expect(requiredKeys(state)).toEqual([DOCS_KEY]);
    state = choose(state, '認証の選び方');
    expect(requiredKeys(state)).toEqual([DOCS_KEY, docsPageKey('/docs/notes/auth/')]);
    state = put(state, docsPageKey('/docs/notes/auth/'), { title: '認証の選び方', path: '/docs/notes/auth/', url: 'https://x/docs/notes/auth/', text: '■ まとめ\nBFF を使う。' });
    expect(lines(state).slice(0, 4)).toEqual(['ドキュメント', '■ 認証の選び方', '■ まとめ', 'BFF を使う。']);
  });

  it('すべてのページは、サイドバーの木をたどる', () => {
    let state = put(choose(choose(initialState(T0), 'ニュース'), 'inventory ドキュメント'), DOCS_KEY, INDEX);
    state = choose(state, 'すべてのページ');
    expect(lines(state).slice(2, 4)).toEqual(['  トップ', '  技術メモ >']);
    state = choose(choose(state, '技術メモ'), 'AWS');
    expect(lines(state)[2]).toBe('  認証の選び方');
    expect(choose(state, '認証の選び方').page).toMatchObject({ id: 'doc', param: docsPageKey('/docs/notes/auth/') });
  });
});

describe('GitHub のブランチ・PR', () => {
  const ROOT = { repo: 'me/app', path: '', entries: [{ name: 'main.ts', path: 'main.ts', type: 'file', size: 10 }] };

  function repoRoot(): AppState {
    let state = choose(choose(initialState(T0), 'GitHub'), '自分のリポジトリ');
    state = put(state, reposKey('mine'), { repos: [{ fullName: 'me/app', description: '', private: false, pushedAt: null }] });
    return put(choose(state, 'app'), treeKey('me/app', ''), ROOT);
  }

  it('ブランチを選ぶと、そのブランチのコードを読む', () => {
    let state = choose(repoRoot(), 'ブランチ');
    expect(requiredKeys(state)).toEqual([branchesKey('me/app')]);
    state = put(state, branchesKey('me/app'), {
      repo: 'me/app',
      defaultBranch: 'main',
      total: 3,
      branches: [
        { name: 'claude/fix', committedAt: new Date(2026, 11, 12, 9, 5).getTime(), message: '直す' },
        { name: 'main', committedAt: null, message: '' },
      ],
    });
    expect(lines(state).slice(2, 5)).toEqual(['  claude/fix 12/12 9:05 >', '  main（既定） >', '  （ほか 1 本は PC で）']);

    state = choose(state, 'claude/fix');
    expect(requiredKeys(state)).toEqual([treeKey('me/app', '', 'claude/fix')]);
    state = put(state, treeKey('me/app', '', 'claude/fix'), { ...ROOT, ref: 'claude/fix' });
    // ブランチの中には、PR とブランチの入口を出さない
    expect(entriesOf(state).map((entry) => ('label' in entry ? entry.label : ''))).toEqual(['← 戻る', 'main.ts']);
    expect(choose(state, 'main.ts').page).toMatchObject({ param: fileKey('me/app', 'main.ts', 'claude/fix') });
  });

  it('PR の一覧 → PR（状態・CI）→ ファイルの差分・説明・そのときのコード', () => {
    let state = choose(repoRoot(), 'PR');
    expect(requiredKeys(state)).toEqual([pullsKey('me/app')]);
    const summary = { title: 'ログインを直す', author: 'me', updatedAt: null, head: 'claude/fix', base: 'main' };
    state = put(state, pullsKey('me/app'), {
      repo: 'me/app',
      pulls: [
        { ...summary, number: 3, state: 'open', draft: false },
        { ...summary, number: 2, state: 'open', draft: true },
        { ...summary, number: 1, state: 'merged', draft: false },
      ],
    });
    expect(lines(state).slice(2, 5)).toEqual(['  #3 ログインを直す >', '  #2 [下書き] ログインを直す >', '  #1 [済] ログインを直す >']);

    state = choose(state, '#3');
    expect(requiredKeys(state)).toEqual([pullKey('me/app', 3)]);
    state = put(state, pullKey('me/app', 3), {
      ...summary,
      number: 3,
      state: 'open',
      draft: false,
      repo: 'me/app',
      body: '失敗の数を数える',
      headRepo: 'me/app',
      headSha: 'a'.repeat(40),
      additions: 2,
      deletions: 1,
      changedFiles: 1,
      files: [{ path: 'src/login.ts', status: 'modified', additions: 2, deletions: 1, patch: '@@ -1,2 +1,3 @@\n-a\n+b\n+\tc' }],
      checks: { total: 3, success: 1, failure: 1, pending: 1, failed: ['e2e'] },
    });
    // 見出しの下に、状態と題名・CI の結果（見出しが 2 行あるので、項目は 3 つずつ見える）
    expect(lines(state).slice(1, 6)).toEqual([
      '開いている: ログインを直す',
      'CI: 成功 1 / 失敗 1 / 実行中 1　+2 -1',
      '> ← 戻る',
      '  説明を読む',
      '  変更されたファイル（1） >',
    ]);
    expect(entriesOf(state).map((entry) => ('label' in entry ? entry.label : ''))).toEqual([
      '← 戻る',
      '説明を読む',
      '変更されたファイル（1）',
      '差分をまとめて読む',
      'コードを読む（claude/fix）',
    ]);

    const files = choose(state, '変更されたファイル');
    // ファイルの一覧も PR のデータから作る（読み直さない）
    expect(requiredKeys(files)).toEqual([pullKey('me/app', 3)]);
    const diff = choose(files, 'login.ts（変更 +2 -1）');
    // 短くて見出しと一緒に収まるときは、見出しを出したままにする
    expect(later(diff).slice(0, 5)).toEqual(['#3 login.ts', '■ src/login.ts（変更 +2 -1）', '@@ -1,2 +1,3 @@', '-a', '+b']);

    const body = choose(state, '説明を読む');
    expect(corner(body)).toMatch(/（1\/2）$/);
    expect(later(body).slice(0, 5)).toEqual(['■ #3 ログインを直す', '開いている　作った人: me', 'claude/fix → main', '1 ファイル +2 -1', 'CI: 成功 1 / 失敗 1 / 実行中 1']);

    // そのときのコミットで読む
    const code = choose(state, 'コードを読む（claude/fix）');
    expect(requiredKeys(code)).toEqual([treeKey('me/app', '', 'a'.repeat(40))]);
  });
});

describe('Even Terminal の困りごと', () => {
  const list = (patch: Partial<SessionList>): SessionList => ({ evenTerminal: 'connected', sessions: [], ...patch });

  it('つながらないときは、一覧の一番上に理由を出す', () => {
    const state = put(choose(initialState(T0), 'Claude Code'), SESSIONS_KEY, list({ evenTerminal: 'disconnected', evenTerminalNote: 'Even Terminal の合言葉が違う' }));
    expect(lines(state).slice(1, 3)).toEqual(['Even Terminal なし（読むだけ）', 'Even Terminal の合言葉が違う']);
  });

  it('つながっていても、確かめていない版なら知らせる。PC 側の API が古く、知らせがなければ前のまま', () => {
    const untested = put(choose(initialState(T0), 'Claude Code'), SESSIONS_KEY, list({ evenTerminalNote: 'Even Terminal 0.30.0 は未確認の版' }));
    expect(lines(untested)[1]).toBe('Even Terminal 0.30.0 は未確認の版');
    const old = put(choose(initialState(T0), 'Claude Code'), SESSIONS_KEY, list({ evenTerminal: 'disconnected' }));
    expect(lines(old)[1]).toBe('Even Terminal なし（読むだけ）');
  });
});

describe('話した指示（Watch の音声入力）', () => {
  const ID2 = '22222222-2222-4222-8222-222222222222';
  const live = (patch: Partial<LiveState> = {}): LiveState => ({ connected: true, managed: true, state: 'idle', pending: null, ...patch });
  const sessions = (...items: [string, string, LiveState | null][]): SessionList => ({
    evenTerminal: 'connected',
    sessions: items.map(([id, project, sessionLive]) => ({ id, project, title: '作業', updatedAt: T0, sizeBytes: 1, live: sessionLive })),
  });
  const labels = (state: AppState) => entriesOf(state).map((entry) => ('label' in entry ? entry.label : entry.kind));

  it('見ていたセッションを送り先にして、決定 1 回で送る。送ったら元の画面に戻る', () => {
    let state = choose(initialState(T0), 'Claude Code');
    state = put(state, SESSIONS_KEY, sessions([ID, 'inv', live()], [ID2, 'other', live()]));
    state = choose(state, 'inv: 作業');
    state = put(state, sessionKey(ID), { entries: [{ kind: 'user', text: '前の指示', at: null }], live: live() });
    state = choose(state, '最新を読む');

    state = withVoice(state, 'README の誤字を直して', T0);
    expect(state.page).toBeNull();
    expect(requiredKeys(state)).toEqual([SESSIONS_KEY]);
    expect(lines(state).slice(1, 6)).toEqual([
      '「README の誤字を直して」',
      '  ← 戻る',
      '> 送る: inv',
      '  ほかのセッションに送る >',
      '  全文を読む',
    ]);
    // 文を読む間、自動送りは止まる
    expect(tick(state, T0 + 3_000)).toBe(state);

    const result = press(state, 'tap', T0 + VOICE_SEND_GUARD_MS);
    expect(result.effect).toBe('action');
    expect(result.action).toEqual({ type: 'prompt', sessionId: ID, text: 'README の誤字を直して' });
    expect(currentFrame(result.state).menu.source).toBe(`cc:session:${ID}`);
  });

  it('見ていないときは、送れるセッションが 1 つならそこへ。2 つ以上なら選ぶ', () => {
    const one = withVoice(put(initialState(T0), SESSIONS_KEY, sessions([ID, 'inv', live({ managed: false })], [ID2, 'other', live()])), '指示', T0);
    expect(labels(one)).toEqual(['← 戻る', '送る: other', 'ほかのセッションに送る', '全文を読む']);

    let two = withVoice(put(initialState(T0), SESSIONS_KEY, sessions([ID, 'inv', live()], [ID2, 'other', live()], [ID2, 'old', null])), '指示', T0);
    expect(labels(two)).toEqual(['← 戻る', '送り先を選ぶ', '全文を読む']);
    two = choose(two, '送り先を選ぶ');
    // Even Terminal で動いていないセッション（old）は出さない
    expect(lines(two)[1]).toBe('Even Terminal で開いたものだけ');
    expect(labels(two)).toEqual(['← 戻る', 'inv', 'other']);
    const result = press(press(two, 'scroll_down').state, 'scroll_down');
    const sent = press(result.state, 'tap', T0 + VOICE_SEND_GUARD_MS);
    expect(sent.action).toEqual({ type: 'prompt', sessionId: ID2, text: '指示' });
    // 送り先の画面と確かめる画面を閉じて、一番上に戻る
    expect(sent.state.stack).toHaveLength(1);
  });

  it('送れるセッションがなければ、そう出す', () => {
    let state = withVoice(put(initialState(T0), SESSIONS_KEY, sessions([ID, 'inv', live({ managed: false })])), '指示', T0);
    state = choose(state, '送り先を選ぶ');
    expect(labels(state)).toEqual(['← 戻る', '（送れるセッションがない）']);
  });

  it('全文を読める。長すぎる指示は送れない', () => {
    const text = 'テストを足して、型を確かめて、README も直す。'.repeat(4);
    let state = withVoice(put(initialState(T0), SESSIONS_KEY, sessions([ID, 'inv', live()])), text, T0);
    expect(lines(state).slice(1, 4).every((line) => line.length > 0)).toBe(true);
    state = choose(state, '全文を読む');
    expect(lines(state).join('').replace(/\s/g, '')).toContain('READMEも直す。テストを足して');

    const long = withVoice(initialState(T0), 'あ'.repeat(2_001), T0);
    expect(labels(long)).toEqual(['← 戻る', '長すぎる（2000 字まで）']);
  });

  it('確かめる画面が出た直後や、文が置き換わった直後の決定では送らない', () => {
    let state = withVoice(put(initialState(T0), SESSIONS_KEY, sessions([ID, 'inv', live()])), '最初の指示', T0);
    const early = press(state, 'tap', T0 + VOICE_SEND_GUARD_MS - 1);
    expect(early.effect).toBe('none');
    expect(early.state.notice).toBe('文を確かめてから、もう一度決定');
    // 画面とカーソルはそのまま（もう一度決定すれば送れる）
    expect(labels(early.state)[1]).toBe('送る: inv');
    expect(currentFrame(early.state).cursor).toBe(1);

    // 言い直しで中身が置き換わったら、また待つ
    state = withVoice(early.state, '言い直した指示', T0 + 2_000);
    expect(press(state, 'tap', T0 + 2_000 + VOICE_SEND_GUARD_MS - 1).effect).toBe('none');
    const sent = press(state, 'tap', T0 + 2_000 + VOICE_SEND_GUARD_MS);
    expect(sent.action).toEqual({ type: 'prompt', sessionId: ID, text: '言い直した指示' });
  });

  it('確かめる画面を開いたまま次の指示が来たら、中身を置き換える（送り先の候補は残す）', () => {
    let state = choose(initialState(T0), 'Claude Code');
    state = put(state, SESSIONS_KEY, sessions([ID, 'inv', live()], [ID2, 'other', live()]));
    state = choose(state, 'other: 作業');
    state = withVoice(state, '最初の指示', T0);
    state = withVoice(state, '言い直した指示', T0 + 1_000);
    expect(state.stack.filter((frame) => frame.menu.source === 'voice')).toHaveLength(1);
    expect(state.voice).toEqual({ text: '言い直した指示', sessionId: ID2, at: T0 + 1_000 });
    expect(labels(state)[1]).toBe('送る: other');
  });
});

describe('Claude Code', () => {
  const live = (patch: Partial<LiveState> = {}): LiveState => ({
    connected: true,
    managed: true,
    state: 'busy',
    pending: null,
    ...patch,
  });
  const list = (sessionLive: LiveState): SessionList => ({
    evenTerminal: 'connected',
    sessions: [{ id: ID, project: 'inv', title: 'テストを足す', updatedAt: T0, sizeBytes: 1, live: sessionLive }],
  });
  const entries = (count: number): Entry[] =>
    Array.from({ length: count }, (_, i) =>
      i % 3 === 0
        ? { kind: 'user', text: `指示 ${i}`, at: null }
        : { kind: 'assistant', text: `返事 ${i}`, at: null },
    );
  const PERMISSION: LiveState['pending'] = {
    kind: 'permission',
    toolName: 'Bash',
    description: 'git push',
    detail: 'git push origin main',
    options: [
      { key: 'allow', text: 'Yes' },
      { key: 'allowAlways', text: "Yes, and don't ask again" },
      { key: 'deny', text: 'No' },
    ],
  };

  function openSession(data: SessionData, listLive = data.live): AppState {
    let state = choose(initialState(T0), 'Claude Code');
    state = put(state, SESSIONS_KEY, list(listLive));
    state = choose(state, 'テストを足す');
    expect(requiredKeys(state)).toEqual([sessionKey(ID), SESSIONS_KEY]);
    return put(state, sessionKey(ID), data);
  }

  it('承認待ちは、一番上のメニューの先頭（近道）と、一番下の行に出る', () => {
    const state = put(initialState(T0), SESSIONS_KEY, list(live({ state: 'awaiting', pending: PERMISSION })));
    expect(lines(state).slice(1, 3)).toEqual(['> 承認: inv Bash >', '  Claude Code（承認待ち 1） >']);
    expect(lines(state)[MAX_LINES - 1]).toBe('Claude: 承認待ち（inv）');
  });

  it('近道から、一覧やセッションを通らずに承認できる。答えたら一番上に戻る', () => {
    let state = put(initialState(T0), SESSIONS_KEY, list(live({ state: 'awaiting', pending: PERMISSION })));
    state = choose(state, '承認: inv');
    // セッションの中身を読む前でも、一覧の状態だけで選択肢が出る
    expect(lines(state).slice(0, 4)).toEqual(['承認: inv　ブリッジ OK　自動', 'Bash: git push origin main', '> ← 戻る', '  許可する']);
    const result = press(run(['scroll_down'], state), 'tap');
    expect(result.action).toEqual({ type: 'permission', sessionId: ID, decision: 'allow' });
    expect(result.state.stack).toHaveLength(1);
  });

  it('承認待ちがあるときは、カーソルを近道に置く（来たとき一番上にいれば、すぐ。ほかの画面なら、一番上に戻ったとき）', () => {
    const atRoot = run(['scroll_down'], initialState(T0));
    expect(currentFrame(atRoot).cursor).toBe(1);
    const jumped = put(atRoot, SESSIONS_KEY, list(live({ pending: PERMISSION })));
    expect(currentFrame(jumped).cursor).toBe(0);

    const inNews = choose(initialState(T0), 'ニュース');
    const waiting = put(inNews, SESSIONS_KEY, list(live({ pending: PERMISSION })));
    // 戻る項目の決定でも、手首の回転（戻る）でも同じ
    for (const back of [press(waiting, 'double_tap').state, choose(waiting, '← 戻る')]) {
      expect(lines(back).slice(1, 3)).toEqual(['> 承認: inv Bash >', '  Claude Code（承認待ち 1） >']);
    }
  });

  it('承認待ちが消えたら、一番上のカーソルは前にいた項目のまま', () => {
    const waiting = put(choose(initialState(T0), 'ニュース'), SESSIONS_KEY, list(live({ pending: PERMISSION })));
    const answered = put(waiting, SESSIONS_KEY, list(live()));
    expect(lines(press(answered, 'double_tap').state)[2]).toBe('> ニュース >');
  });

  it('一番下の行に、承認の残り時間（5 秒きざみ）を出す。記事を読んでいる間も出す', () => {
    const pending = { ...PERMISSION!, expiresAt: T0 + 43_000 };
    let state = put(initialState(T0), SESSIONS_KEY, list(live({ pending })));
    expect(lines(state)[MAX_LINES - 1]).toBe('Claude: 承認待ち 残り 45 秒（inv）');
    expect(lines(state, T0 + 61_000)[MAX_LINES - 1]).toBe('Claude: 承認待ち 期限切れ（inv）');

    state = choose(choose(state, 'ニュース'), '← 戻る');
    state = choose(state, 'ニュース');
    state = put(state, 'news', { feeds: [{ id: 'zenn', title: 'Zenn' }] });
    state = choose(state, 'Zenn');
    state = put(state, feedKey('zenn'), { title: 'Zenn', items: [{ title: '記事', url: 'https://zenn.dev/a', publishedAt: null, summary: '', site: 'zenn.dev' }] });
    state = choose(state, '記事');
    state = put(state, articleKey('https://zenn.dev/a'), { title: '記事', site: 'zenn.dev', url: 'https://zenn.dev/a', text: '本文' });
    expect(state.page?.id).toBe('doc');
    expect(lines(state)[MAX_LINES - 1]).toBe('Claude: 承認待ち 残り 45 秒（inv）');
  });

  it('承認の中身（コマンド全体・差分）を読める', () => {
    const input = ['ファイル: src/a.ts', '- const a = 1;', '+ const a = 2;'].join('\n');
    let state = openSession({ entries: entries(3), live: live({ pending: { ...PERMISSION!, input } }) });
    state = choose(state, '承認待ち: Bash');
    expect(entriesOf(state).map((entry) => ('label' in entry ? entry.label : ''))).toContain('中身を読む');
    state = choose(state, '中身を読む');
    expect(lines(state).slice(0, 4)).toEqual(['Bash の中身', 'ファイル: src/a.ts', '- const a = 1;', '+ const a = 2;']);
  });

  it('承認待ちを開くと、中身と選択肢が出て、決定すると PC に頼んで戻る', () => {
    let state = openSession({ entries: entries(4), live: live({ state: 'awaiting', pending: PERMISSION }) });
    expect(lines(state)[0]).toBe('inv: 承認待ち　ブリッジ OK　自動');
    state = choose(state, '承認待ち: Bash');
    // 「許可する」の次は「許可しない」。取り消しにくい「今後も許可する」は最後
    expect(lines(state).slice(1, 6)).toEqual(['Bash: git push origin main', '> ← 戻る', '  許可する', '  許可しない', '  今後も許可する']);

    const result = press(run(['scroll_down'], state), 'tap');
    expect(result.effect).toBe('action');
    expect(result.action).toEqual({ type: 'permission', sessionId: ID, decision: 'allow' });
    expect(currentFrame(result.state).menu.source).toBe(sessionKey(ID));
  });

  it('答えたあと承認待ちが消えたら、その画面は案内だけになる', () => {
    let state = openSession({ entries: entries(4), live: live({ pending: PERMISSION }) });
    state = choose(state, '承認待ち');
    state = put(state, sessionKey(ID), { entries: entries(4), live: live() });
    expect(entriesOf(state)[1]).toEqual({ kind: 'label', label: '（承認待ちはもうない）' });
  });

  it('「最新を読む」は最後のページを出し、会話が増えるとついていく。さかのぼると止まる', () => {
    let state = openSession({ entries: entries(30), live: live() });
    state = choose(state, '最新を読む');
    // 長い文は見出しの行を置かないので、ふつうでは 7 行すべてが中身
    const last = lineCount(state.page!, state) - 7;
    expect(state.page?.index).toBe(last);
    expect(later(state)[6]).toBe('返事 29');

    state = put(state, sessionKey(ID), { entries: entries(40), live: live() });
    const grown = lineCount(state.page!, state) - 7;
    expect(grown).toBeGreaterThan(last);
    expect(state.page?.index).toBe(grown);

    state = press(state, 'scroll_up').state;
    expect(state.page?.follow).toBe(false);
    state = put(state, sessionKey(ID), { entries: entries(50), live: live() });
    // 前の画面の最後の 1 行を重ねるので、6 行ずつ戻る
    expect(state.page?.index).toBe(grown - 6);
  });

  it('「指示から選ぶ」は新しい順に並び、選ぶとその指示のページから読む', () => {
    let state = openSession({ entries: entries(30), live: live() });
    state = choose(state, '指示から選ぶ（10）');
    const labels = entriesOf(state).map((entry) => ('label' in entry ? entry.label : ''));
    expect(labels.slice(1, 3)).toEqual(['指示 27', '指示 24']);
    state = choose(state, '指示 3');
    expect(state.page?.anchor).toBeUndefined();
    // 選んだ指示が、画面の一番上から出る（右に寄せてある。開いた直後は、何ページ目かが重なる）
    expect(later(state).slice(0, 2).map((line) => line.trim())).toEqual(['【指示】', '指示 3']);
  });

  describe('会話の見た目', () => {
    const talk: Entry[] = [
      { kind: 'user', text: 'README の誤字を直して', at: null },
      { kind: 'assistant', text: '直しました。\n\n\n2 か所ありました。', at: null },
      { kind: 'tool', text: 'Edit README.md', at: null },
      { kind: 'user', text: '次へ', at: null },
    ];

    it('指示は右に寄せ、指示と返事の間・段落の間に 1 行空ける', () => {
      const state = choose(openSession({ entries: talk, live: live({ state: 'idle' }) }), '最初から読む');
      expect(later(state).slice(0, 5)).toEqual([alignRight('【指示】'), alignRight('README の誤字を直して'), '', '直しました。', '']);
      // 右の端がそろう（半角の空白 1 つ分の誤差まで）
      expect(Math.abs(displayPx(later(state)[1]) - LINE_UNITS * 10)).toBeLessThanOrEqual(3);
      expect(later(press(state, 'tap').state).slice(1, 6)).toEqual(['', '2 か所ありました。', '・Edit README.md', '', alignRight('【指示】')]);
    });

    it('設定で空行をなくすと、詰めて出す（右寄せは残す）', () => {
      let state = openSession({ entries: talk, live: live({ state: 'idle' }) });
      state = choose({ ...state, display: { ...state.display, spacing: false } }, '最初から読む');
      expect(later(state).slice(0, 5)).toEqual([
        alignRight('【指示】'),
        alignRight('README の誤字を直して'),
        '直しました。',
        '2 か所ありました。',
        '・Edit README.md',
      ]);
    });

    it('長い指示は、左を全角 4 字あけて折り返す', () => {
      const state = choose(openSession({ entries: [{ kind: 'user', text: 'あ'.repeat(20), at: null }], live: live({ state: 'idle' }) }), '最初から読む');
      expect(lines(state).slice(2, 4)).toEqual([`　　　　${'あ'.repeat(16)}`, `${'　'.repeat(16)}${'あ'.repeat(4)}`]);
    });

    it('ページを送ると、前の画面の最後の行が、次の画面の一番上に出る', () => {
      let state = choose(openSession({ entries: entries(30), live: live() }), '最初から読む');
      const before = later(state);
      expect(corner(state)).toMatch(/（1\/\d+）$/);
      state = press(state, 'tap').state;
      expect(later(state)[0]).toBe(before[6]);
      // 送った直後は、一番下の行の右端に何ページ目かを出す（ほかの行には重ねない）
      expect(corner(state)).toMatch(/（2\/\d+）$/);
      expect(lines(state).slice(0, 6)).toEqual(later(state).slice(0, 6));
    });

    it('見出しの行も操作の案内も置かず、7 行（ふつう）すべてに中身を出す。何ページ目かは開いた・送った直後だけ出る', () => {
      const state = choose(openSession({ entries: entries(30), live: live() }), '最初から読む');
      const shown = later(state);
      expect(shown).toHaveLength(7);
      expect(shown.some((line) => line.includes('戻るでメニュー'))).toBe(false);
      expect(shown.some((line) => /（\d+\/\d+）$/.test(line))).toBe(false);
      expect(lines(state, T0 + POSITION_MS - 1)[6]).toMatch(/（1\/\d+）$/);
    });

    it('知らせがあるときは一番下の行に出す。途中の画面で隠れた行は、次の画面の一番上に出る', () => {
      const plain = choose(openSession({ entries: entries(30), live: live() }), '最初から読む');
      const noticed = { ...plain, notice: '知らせ' };
      const shown = later(noticed);
      expect(shown).toHaveLength(7);
      expect(shown[6]).toBe('知らせ');
      expect(shown.slice(0, 6)).toEqual(later(plain).slice(0, 6));
      const next = press(plain, 'tap').state;
      expect(later(next)[0]).toBe(later(plain)[6]);
      // 知らせがあるときは、開いた直後でも何ページ目かを出さない（一番下の行は知らせに使う）
      expect(lines(noticed)[6]).toBe('知らせ');
      expect(lines(noticed).some((line) => /（\d+\/\d+）$/.test(line))).toBe(false);
    });

    it('最後の画面で知らせがあるときは、1 行上へずらして一番新しい行を残す', () => {
      const latest = choose(openSession({ entries: entries(30), live: live() }), '最新を読む');
      expect(later(latest)[6]).toBe('返事 29');
      const shown = later({ ...latest, notice: '知らせ' });
      expect(shown[5]).toBe('返事 29');
      expect(shown[6]).toBe('知らせ');
      expect(shown.slice(0, 5)).toEqual(later(latest).slice(1, 6));
    });

    it('ページ番号の 1 は一番上だけ。最新から戻って、区切りの途中にいるときは 2 以上にする', () => {
      let state = choose(openSession({ entries: entries(30), live: live() }), '最新を読む');
      const count = Number(/\/(\d+)）$/.exec(corner(state))?.[1]);
      expect(corner(state)).toMatch(new RegExp(`（${count}/${count}）$`));
      // 最後のページは、区切り（6 行ずつ）の途中から始まる
      expect((state.page?.index ?? 0) % 6).not.toBe(0);
      while ((state.page?.index ?? 0) > 6) {
        state = press(state, 'scroll_up').state;
        expect(corner(state)).not.toMatch(/（1\/\d+）$/);
        expect(corner(state)).not.toMatch(new RegExp(`（${count}/${count}）$`));
      }
      state = press(state, 'scroll_up').state;
      expect(state.page?.index).toBe(0);
      expect(corner(state)).toMatch(/（1\/\d+）$/);
    });
  });

  describe('いつものセッションを Even Terminal で開き直す', () => {
    const readOnly = () => live({ managed: false, state: 'idle' });

    it('読むだけのセッションには「Even Terminal で開き直す」があり、確かめてから PC に頼む', () => {
      let state = openSession({ entries: entries(3), live: readOnly() });
      state = choose(state, 'Even Terminal で開き直す');
      expect(lines(state)[1]).toBe('PC の新しい窓で Even Terminal の下に');
      const result = press(run(['scroll_down'], state), 'tap');
      expect(result.action).toEqual({ type: 'reopen', sessionId: ID });
    });

    it('Even Terminal で動いているセッション・Even Terminal がないときは出さない', () => {
      const has = (state: AppState) => entriesOf(state).some((entry) => 'label' in entry && entry.label.includes('開き直す'));
      expect(has(openSession({ entries: entries(3), live: live({ state: 'idle' }) }))).toBe(false);
      expect(has(openSession({ entries: entries(3), live: live({ connected: false, managed: false, state: 'idle' }) }))).toBe(false);
    });

    it('話した指示の画面でも、見ていたセッションが読むだけなら開き直せる。開き直すと「送る」に変わる', () => {
      let state = openSession({ entries: entries(3), live: readOnly() });
      state = put(state, SESSIONS_KEY, list(readOnly()));
      state = withVoice(state, '続けて', T0);
      const labels = () => entriesOf(state).map((entry) => ('label' in entry ? entry.label : entry.kind));
      expect(labels()).toEqual(['← 戻る', '開き直す: inv', '送り先を選ぶ', '全文を読む']);
      const result = press(state, 'tap', T0 + VOICE_SEND_GUARD_MS);
      expect(result.action).toEqual({ type: 'reopen', sessionId: ID });
      // 画面はそのまま（開き直したら、ここで送る）
      expect(currentFrame(result.state).menu.source).toBe('voice');
      state = put(result.state, SESSIONS_KEY, list(live({ state: 'idle' })));
      expect(labels()).toEqual(['← 戻る', '送る: inv', 'ほかのセッションに送る', '全文を読む']);
    });

    it('見ていたセッションが読むだけなら、送れるセッションがほかに 1 つあっても、そちらへは回さない', () => {
      const OTHER = '33333333-3333-4333-8333-333333333333';
      let state = openSession({ entries: entries(3), live: readOnly() });
      const both: SessionList = {
        evenTerminal: 'connected',
        sessions: [
          { id: ID, project: 'inv', title: 'テストを足す', updatedAt: T0, sizeBytes: 1, live: readOnly() },
          { id: OTHER, project: 'other', title: '別の作業', updatedAt: T0, sizeBytes: 1, live: live({ state: 'idle' }) },
        ],
      };
      state = withVoice(put(state, SESSIONS_KEY, both), '続けて', T0);
      expect(entriesOf(state).map((entry) => ('label' in entry ? entry.label : entry.kind))).toEqual(['← 戻る', '開き直す: inv', '送り先を選ぶ', '全文を読む']);
    });
  });

  it('作業中なら「中断する」があり、確かめてから PC に頼む', () => {
    let state = openSession({ entries: entries(3), live: live() });
    state = choose(state, '中断する');
    const result = press(run(['scroll_down'], state), 'tap');
    expect(result.action).toEqual({ type: 'interrupt', sessionId: ID });
  });

  it('待ちのとき・Even Terminal が持っていないときは、中断はない', () => {
    const idle = openSession({ entries: entries(3), live: live({ state: 'idle' }) });
    expect(entriesOf(idle).some((entry) => 'label' in entry && entry.label === '中断する')).toBe(false);
    const readOnly = openSession({ entries: entries(3), live: live({ managed: false, state: 'idle' }) });
    expect(lines(readOnly)[0]).toBe('inv: 読むだけ　ブリッジ OK　自動');
  });

  it('問いが 2 つ以上あれば、1 問ずつ選び、最後にまとめて送る', () => {
    const pending: LiveState['pending'] = {
      kind: 'question',
      questions: [
        { question: '色は？', header: '色', multiSelect: false, options: [{ label: '赤', description: '' }, { label: '青', description: '' }] },
        { question: '形は？', header: '形', multiSelect: true, options: [{ label: '丸', description: '' }] },
      ],
    };
    let state = openSession({ entries: entries(3), live: live({ pending }) });
    state = choose(state, '質問に答える');
    expect(lines(state).slice(0, 2)).toEqual(['質問 1/2　ブリッジ OK　自動', '色は？']);
    state = choose(state, '青');
    expect(lines(state).slice(0, 2)).toEqual(['質問 2/2　ブリッジ OK　自動', '形は？（1 つ選ぶ）']);
    const result = press(run(['scroll_down'], state), 'tap');
    expect(result.action).toEqual({ type: 'question', sessionId: ID, answer: JSON.stringify({ '色は？': '青', '形は？': '丸' }) });
    // 問いの画面を全部閉じて、セッションの画面に戻る
    expect(currentFrame(result.state).menu.source).toBe(sessionKey(ID));
  });

  it('古いセッションも、30 件ずつたどれる', () => {
    let state = choose(initialState(T0), 'Claude Code');
    const sessions = Array.from({ length: 30 }, (_, i) => ({
      id: `${String(i).padStart(8, '0')}-1111-4111-8111-111111111111`,
      project: 'inv',
      title: `作業 ${i}`,
      updatedAt: T0,
      sizeBytes: 1,
      live: null,
    }));
    state = put(state, SESSIONS_KEY, { evenTerminal: 'connected', offset: 0, total: 45, sessions });
    state = choose(state, 'もっと前');
    expect(requiredKeys(state)).toEqual([sessionsPageKey(30)]);
    expect(lines(state)[0]).toBe('Claude Code（31〜）　ブリッジ OK　自動');
  });

  it('質問には、選択肢とスキップで答える', () => {
    const pending: LiveState['pending'] = {
      kind: 'question',
      questions: [{ question: 'どちらにする？', header: '方式', multiSelect: false, options: [{ label: 'A 案', description: '' }] }],
    };
    let state = openSession({ entries: entries(3), live: live({ pending }) });
    state = choose(state, '質問に答える');
    expect(lines(state)[1]).toBe('どちらにする？');
    const result = press(run(['scroll_down'], state), 'tap');
    expect(result.action).toEqual({ type: 'question', sessionId: ID, answer: JSON.stringify({ 'どちらにする？': 'A 案' }) });
  });

  it('どの画面も 7 行に収める', () => {
    const long = 'とても長い返事。'.repeat(40);
    const data: SessionData = {
      entries: [{ kind: 'user', text: long, at: T0 }, { kind: 'tool', text: `Bash: ${long}`, at: T0 }, { kind: 'assistant', text: long, at: T0 }],
      live: live({ pending: { ...PERMISSION, detail: long } }),
    };
    const base = openSession(data);
    const screens = [base, choose(base, '承認待ち'), choose(base, '最新を読む'), choose(base, '指示から選ぶ')];
    for (const screen of screens) expect(lines(screen).length).toBeLessThanOrEqual(MAX_LINES);
  });
});

describe('データの読み込み', () => {
  function fakeApi(responses: Record<string, unknown>) {
    const paths: string[] = [];
    const api = new PcApi({
      getToken: () => 'pc',
      fetchFn: async (input) => {
        const path = String(input).replace('/api', '');
        paths.push(path);
        return Response.json(responses[path] ?? { error: 'not_found' }, { status: responses[path] ? 200 : 404 });
      },
    });
    return { api, paths };
  }

  it('ドキュメント・ブランチ・PR は、それぞれの道で読む（ブランチを指定したコードは ref を付ける）', async () => {
    const keys = [
      DOCS_KEY,
      docsPageKey('/docs/notes/認証/'),
      treeKey('me/app', 'src', 'claude/fix'),
      fileKey('me/app', 'src/a.ts', 'feature@x'),
      branchesKey('me/app'),
      pullsKey('me/app'),
      pullKey('me/app', 12),
    ];
    const expected = [
      '/docs/index',
      `/docs/page?path=${encodeURIComponent('/docs/notes/認証/')}`,
      '/github/tree?repo=me%2Fapp&path=src&ref=claude%2Ffix',
      '/github/file?repo=me%2Fapp&path=src%2Fa.ts&ref=feature%40x',
      '/github/branches?repo=me%2Fapp',
      '/github/pulls?repo=me%2Fapp',
      '/github/pull?repo=me%2Fapp&number=12',
    ];
    const { api, paths } = fakeApi(Object.fromEntries(expected.map((path) => [path, {}])));
    for (const key of keys) await loadKey(api, key);
    expect(paths).toEqual(expected);
  });


  it('古いセッションの一覧は、offset を付けて読む', async () => {
    const { api, paths } = fakeApi({ '/claude/sessions?offset=30': { evenTerminal: 'disconnected', sessions: [] } });
    await loadKey(api, sessionsPageKey(30));
    expect(paths).toEqual(['/claude/sessions?offset=30']);
  });

  it('Claude の会話は、続きだけを読み足す', async () => {
    const one: Entry = { kind: 'user', text: '1', at: null };
    const two: Entry = { kind: 'assistant', text: '2', at: null };
    const liveState: LiveState = { connected: true, managed: true, state: 'idle', pending: null };
    const { api, paths } = fakeApi({
      [`/claude/sessions/${ID}?after=0`]: { total: 1, start: 0, entries: [one], live: liveState },
      [`/claude/sessions/${ID}?after=1`]: { total: 2, start: 1, entries: [two], live: liveState },
    });
    const first = (await loadKey(api, sessionKey(ID))) as SessionData;
    const second = (await loadKey(api, sessionKey(ID), first)) as SessionData;
    expect(second.entries).toEqual([one, two]);
    expect(paths).toEqual([`/claude/sessions/${ID}?after=0`, `/claude/sessions/${ID}?after=1`]);
  });

  it('読み直す間隔: 会話は 2 秒、記事やコードは読み直さない、失敗は 5 秒あけて読む', () => {
    expect(shouldLoad(sessionKey(ID), undefined, T0)).toBe(true);
    expect(shouldLoad(sessionKey(ID), ok({}), T0 + 1_999)).toBe(false);
    expect(shouldLoad(sessionKey(ID), ok({}), T0 + 2_000)).toBe(true);
    expect(shouldLoad(articleKey('x'), ok({}), T0 + 3_600_000)).toBe(false);
    expect(shouldLoad(articleKey('x'), { status: 'loading', at: T0 }, T0 + 60_000)).toBe(false);
    expect(shouldLoad(articleKey('x'), { status: 'error', at: T0, message: '' }, T0 + 4_999)).toBe(false);
    expect(shouldLoad(articleKey('x'), { status: 'error', at: T0, message: '' }, T0 + 5_000)).toBe(true);
  });

  it('合言葉を付けて読み、失敗は分かる言葉にする', async () => {
    let headers = new Headers();
    const api = new PcApi({
      getToken: () => 'pc-token',
      fetchFn: async (_, init) => {
        headers = new Headers(init?.headers);
        return Response.json({ error: 'token' }, { status: 401 });
      },
    });
    await expect(api.get('/health')).rejects.toThrow('合言葉が違う');
    expect(headers.get('Authorization')).toBe('Bearer pc-token');

    const offline = new PcApi({
      getToken: () => null,
      fetchFn: async () => {
        throw new TypeError('Failed to fetch');
      },
    });
    await expect(offline.get('/health')).rejects.toEqual(new PcApiError(0, 'PC につながらない'));
  });
});
