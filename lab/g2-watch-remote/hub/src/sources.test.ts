import { describe, expect, it } from 'vitest';
import {
  articleKey,
  feedKey,
  fileKey,
  loadKey,
  reposKey,
  SESSIONS_KEY,
  sessionKey,
  shouldLoad,
  treeKey,
  type Entry,
  type LiveState,
  type SessionData,
  type SessionList,
} from './data';
import type { RemoteInput } from './input';
import { currentFrame, entriesOf, initialState, reduce, withData, type AppState } from './menu';
import { PcApi, PcApiError } from './pc-api';
import { lineCount, MAX_LINES, pageCount, render } from './render';
import { requiredKeys, settlePage } from './sources';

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

const lines = (state: AppState) => render(state, { bridge: 'connected' }).split('\n');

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
    expect(lines(state)[2]).toBe('  読み込み中');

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
    expect(lines(state).slice(0, 3)).toEqual(['zenn.dev（1/3）', '■ 記事 A', '段落 1']);
  });

  it('読めないときは、理由を出す', () => {
    let state = choose(initialState(T0), 'ニュース');
    state = withData(state, 'news', { status: 'error', at: T0, message: 'PC につながらない' });
    expect(lines(state)[2]).toBe('  読めない: PC につながらない');
  });
});

describe('GitHub', () => {
  it('リポジトリ → フォルダ → ファイル。コードは行番号を見出しに出す', () => {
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
    expect(entriesOf(state).map((entry) => ('label' in entry ? entry.label : ''))).toEqual(['← 戻る', 'src/', 'main.ts']);

    state = choose(state, 'main.ts');
    const code = Array.from({ length: 7 }, (_, i) => `\tline${i + 1}();`).join('\n');
    state = put(state, fileKey('me/app', 'main.ts'), { repo: 'me/app', path: 'main.ts', text: `${code}\n`, size: 100 });
    expect(lines(state).slice(0, 3)).toEqual(['main.ts 1-5行', '  line1();', '  line2();']);
    // 最後の画面は、末尾の行までちょうど出す。その先には行かない（長い文は折り返さない）
    state = press(state, 'scroll_down').state;
    expect(lines(state).slice(0, 2)).toEqual(['main.ts 3-7行', '  line3();']);
    expect(press(state, 'scroll_down').state.page?.index).toBe(2);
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

  it('承認待ちは、一番上のメニューと一番下の行に出る', () => {
    const state = put(initialState(T0), SESSIONS_KEY, list(live({ state: 'awaiting', pending: PERMISSION })));
    expect(lines(state)[1]).toBe('> Claude Code（承認待ち 1） >');
    expect(lines(state)[MAX_LINES - 1]).toBe('Claude: 承認待ち（inv）');
  });

  it('承認待ちを開くと、中身と選択肢が出て、決定すると PC に頼んで戻る', () => {
    let state = openSession({ entries: entries(4), live: live({ state: 'awaiting', pending: PERMISSION }) });
    expect(lines(state)[0]).toBe('inv: 承認待ち　ブリッジ OK　自動');
    state = choose(state, '承認待ち: Bash');
    expect(lines(state).slice(1, 5)).toEqual(['Bash: git push origin main', '> ← 戻る', '  許可する', '  今後も許可する']);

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
    const last = lineCount(state.page!, state) - 5;
    expect(state.page?.index).toBe(last);
    expect(lines(state)[5]).toBe('返事 29');

    state = put(state, sessionKey(ID), { entries: entries(40), live: live() });
    const grown = lineCount(state.page!, state) - 5;
    expect(grown).toBeGreaterThan(last);
    expect(state.page?.index).toBe(grown);

    state = press(state, 'scroll_up').state;
    expect(state.page?.follow).toBe(false);
    state = put(state, sessionKey(ID), { entries: entries(50), live: live() });
    expect(state.page?.index).toBe(grown - 5);
  });

  it('「指示から選ぶ」は新しい順に並び、選ぶとその指示のページから読む', () => {
    let state = openSession({ entries: entries(30), live: live() });
    state = choose(state, '指示から選ぶ（10）');
    const labels = entriesOf(state).map((entry) => ('label' in entry ? entry.label : ''));
    expect(labels.slice(1, 3)).toEqual(['指示 27', '指示 24']);
    state = choose(state, '指示 3');
    expect(state.page?.anchor).toBeUndefined();
    // 選んだ指示が、画面の一番上から出る
    expect(lines(state).slice(1, 3)).toEqual(['【指示】', '指示 3']);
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
