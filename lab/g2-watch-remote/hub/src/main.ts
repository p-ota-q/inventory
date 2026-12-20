import {
  CreateStartUpPageContainer,
  EvenAppBridge,
  OsEventTypeList,
  RebuildPageContainer,
  StartUpPageCreateResult,
  TextContainerProperty,
  TextContainerUpgrade,
  waitForEvenAppBridge,
} from '@evenrealities/even_hub_sdk';
import { BRIDGE_BASE_URL, BridgeClient, type BridgeEvent, type BridgeState } from './bridge-client';
import { CLAUDE_WATCH_MS, loadKey, SESSIONS_KEY, sessionKey, shouldLoad } from './data';
import { DICTATION_ERRORS, takeDictations } from './dictation';
import { inputFromHubEvent, type ReceivedInput } from './input';
import {
  DEFAULT_AUTO_ADVANCE,
  DEFAULT_DISPLAY,
  displayFromSaved,
  errorText,
  initialState,
  recover,
  reduce,
  tick,
  withData,
  withNotes,
  withSplit,
  withVoice,
  type Action,
  type AutoAdvance,
  type DisplaySettings,
  type ReduceResult,
} from './menu';
import { NotificationsClient } from './notifications';
import { PcApi } from './pc-api';
import { describeInput, lineCount, pageCount, render, renderSub } from './render';
import { dataKeyOfPage, describeKey, requiredKeys, settlePage } from './sources';
import { applyLayout, fitBytes, MAX_LINES } from './text';

/** G2 に出すのは、画面いっぱいの文字のコンテナ 1 つ。入力もここで受ける */
const MAIN = { id: 1, name: 'main' } as const;
/** 画面を分けたときの、小さい窓（見るだけ。入力は受けない） */
const SUB = { id: 2, name: 'sub' } as const;

/** 1 行の高さ（px）。公式シミュレーターで測った（2026-12-20） */
const LINE_PX = 27;
/** 画面を分けたときの枠の余白。2 つの枠の余白を足しても、10 行（270px）が 288px に収まるように小さくする */
const SPLIT_PADDING = 4;
/** 小さい窓の字の明るさ（0〜4。4 がいつもの明るさ）。見るだけの窓だと分かるように、少し暗くする */
const SUB_BRIGHTNESS = 3;

/**
 * G2 の画面の枠。分けないときは画面いっぱいの 1 つ、分けるときは上に大きい窓、下に小さい窓。
 * 大きい窓の行数は、applyLayout で決めた [MAX_LINES]（分けているときは、小さい窓の分を引いてある）
 */
function containersFor(split: boolean, main: string, sub: string): TextContainerProperty[] {
  const base = { xPosition: 0, width: 576, borderWidth: 0, borderColor: 0 };
  if (!split) {
    return [
      new TextContainerProperty({
        ...base,
        yPosition: 0,
        height: 288,
        paddingLength: 8,
        containerID: MAIN.id,
        containerName: MAIN.name,
        content: main,
        isEventCapture: 1,
      }),
    ];
  }
  const mainHeight = MAX_LINES * LINE_PX + SPLIT_PADDING * 2;
  return [
    new TextContainerProperty({
      ...base,
      yPosition: 0,
      height: mainHeight,
      paddingLength: SPLIT_PADDING,
      containerID: MAIN.id,
      containerName: MAIN.name,
      content: main,
      isEventCapture: 1,
    }),
    new TextContainerProperty({
      ...base,
      yPosition: mainHeight,
      height: 288 - mainHeight,
      paddingLength: SPLIT_PADDING,
      containerID: SUB.id,
      containerName: SUB.name,
      content: sub,
      isEventCapture: 0,
      textColor: SUB_BRIGHTNESS,
    }),
  ];
}

const phoneStatus = document.getElementById('status');
const phoneLog = document.getElementById('log');
const tokenInput = document.getElementById('token') as HTMLInputElement | null;
const tokenSave = document.getElementById('save-token');
const tokenStatus = document.getElementById('token-status');
const pcStatus = document.getElementById('pc-status');

const TOKEN_STATUS_LABELS: Record<string, string> = {
  loading: '通知: 読み込み中',
  ok: '通知: 読めています',
  'no-token': '通知: 合言葉を入れてください',
  'bad-token': '通知: 合言葉が違います',
  offline: '通知: ブリッジにつながりません',
};

/** スマホ側（Even アプリの中の WebView）にも、状態と入力を出す。確かめやすくするため */
function logOnPhone(message: string): void {
  if (!phoneLog) return;
  const item = document.createElement('li');
  item.textContent = `${new Date().toLocaleTimeString()} ${message}`;
  phoneLog.prepend(item);
  while (phoneLog.children.length > 30) phoneLog.lastElementChild?.remove();
}

/**
 * ブリッジに届かないときの切り分け（結果はスマホ側のページに出す）。
 * - cors だけ失敗して no-cors が通る → CORS やローカル ネットワークへのアクセスの制限（ブラウザ側）
 * - どちらも失敗 → 通信そのものが止められている（Even アプリの制限、またはブリッジが止まっている）
 */
async function diagnoseBridge(): Promise<void> {
  logOnPhone(`診断: ページ ${location.origin} / ${navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0] ?? '?'}`);
  const probes: [string, string, RequestInit][] = [
    ['cors 127.0.0.1', 'http://127.0.0.1:8787/health', {}],
    ['no-cors 127.0.0.1', 'http://127.0.0.1:8787/health', { mode: 'no-cors' }],
    ['cors localhost', 'http://localhost:8787/health', {}],
  ];
  for (const [label, url, init] of probes) {
    try {
      const response = await fetch(url, { cache: 'no-store', ...init });
      logOnPhone(`診断 ${label}: 通った（${response.type} ${response.status}）`);
    } catch (error) {
      logOnPhone(`診断 ${label}: 失敗（${String(error)}）`);
    }
  }
}

function fromBridge(event: BridgeEvent): ReceivedInput {
  return {
    input: event.input,
    source: event.origin,
    latencyMs: event.sentAt === null ? undefined : Date.now() - event.sentAt,
  };
}

/** 自動送りの設定の保存先（Even アプリの保存領域） */
const AUTO_ADVANCE_KEY = 'g2remote.autoAdvance';

/** 表示の設定（会話の空行・1 画面の量）の保存先 */
const DISPLAY_KEY = 'g2remote.display';

/** 開き直したセッションを、Even Terminal が受け持つまで読み直す間隔（ミリ秒） */
const REOPEN_RELOAD_MS = [3_000, 8_000, 15_000];

/** 開き直したあとの案内 */
const REOPEN_NOTICES = {
  launched: '開き直しました（数秒で送れる）',
  // 5 分以内にもう開き直している。大きな会話は、PC の窓で確認が出て止まっていることがある
  recent: 'さっき開き直した（PC で確認待ちかも）',
  managed: 'もう開いています',
} as const;

/** 自動送りを進めるかを確かめる間隔（ミリ秒） */
const TICK_MS = 100;

/** ブリッジとの合言葉の保存先（Even アプリの保存領域） */
const TOKEN_KEY = 'g2remote.token';

/** PC 側の API の合言葉の保存先。QR の URL の `?pc=` で渡される */
const PC_TOKEN_KEY = 'g2remote.pcToken';

/**
 * 一時的な案内（「許可しました」「自動送り: オン」など）を出しておく時間。
 * 残したままだと、一番下の行の承認待ちが隠れる
 */
const NOTICE_MS = 4_000;

/** 要るデータを読むかを確かめる間隔 */
const DATA_CHECK_MS = 500;

const ACTION_NOTICES: Record<string, string> = {
  allow: '許可しました',
  allowAlways: '今後も許可にしました',
  deny: '許可しませんでした',
};

/**
 * 合言葉を読む。開発中は、ページの URL の `?token=` でも渡せる（渡されたら保存する）
 */
async function loadToken(bridge: EvenAppBridge): Promise<string | null> {
  const fromUrl = new URLSearchParams(location.search).get('token');
  if (fromUrl) {
    void bridge.setLocalStorage(TOKEN_KEY, fromUrl);
    return fromUrl;
  }
  try {
    return (await bridge.getLocalStorage(TOKEN_KEY)) || null;
  } catch {
    return null;
  }
}

/** PC 側の API の合言葉を読む（URL の `?pc=` があれば保存する） */
async function loadPcToken(bridge: EvenAppBridge): Promise<string | null> {
  const fromUrl = new URLSearchParams(location.search).get('pc');
  if (fromUrl) {
    void bridge.setLocalStorage(PC_TOKEN_KEY, fromUrl);
    return fromUrl;
  }
  try {
    return (await bridge.getLocalStorage(PC_TOKEN_KEY)) || null;
  } catch {
    return null;
  }
}

async function loadAutoAdvance(bridge: EvenAppBridge): Promise<AutoAdvance> {
  try {
    const raw = await bridge.getLocalStorage(AUTO_ADVANCE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<AutoAdvance>;
      if (typeof saved.enabled === 'boolean' && typeof saved.intervalMs === 'number') {
        return { enabled: saved.enabled, intervalMs: saved.intervalMs };
      }
    }
  } catch {
    // 読めなければ、決まりの値で始める
  }
  return DEFAULT_AUTO_ADVANCE;
}

async function loadDisplay(bridge: EvenAppBridge): Promise<DisplaySettings> {
  try {
    const raw = await bridge.getLocalStorage(DISPLAY_KEY);
    if (raw) return displayFromSaved(JSON.parse(raw));
  } catch {
    // 読めなければ、決まりの値で始める
  }
  return DEFAULT_DISPLAY;
}

async function main(): Promise<void> {
  const bridge = await waitForEvenAppBridge();
  let state = { ...initialState(Date.now(), await loadAutoAdvance(bridge)), display: await loadDisplay(bridge) };
  if (state.display.split) state = withSplit(state, true);
  applyLayout(state.display.amount, state.display.split);
  let bridgeState: BridgeState = 'connecting';
  let token = await loadToken(bridge);
  const pcToken = await loadPcToken(bridge);
  // PC の開発サーバーから読み込んだときは、同じオリジンの /api を読む。
  // Even Hub に登録した版は、スマホのブリッジを通して読む（PC の行き先と合言葉は、ブリッジが持つ）
  const api = import.meta.env.DEV
    ? new PcApi({ getToken: () => pcToken, baseUrl: '/api' })
    : new PcApi({
        getToken: () => token,
        baseUrl: `${BRIDGE_BASE_URL}/pc`,
        unauthorizedMessage: 'ブリッジの合言葉が違う（スマホの画面で入れ直す）',
      });
  if (!import.meta.env.DEV && pcStatus) pcStatus.textContent = 'PC: ブリッジを通して読む（まだ読んでいない）';

  const firstContainers = (): TextContainerProperty[] =>
    containersFor(
      state.display.split,
      fitBytes(render(state, { bridge: bridgeState })),
      state.display.split ? fitBytes(renderSub(state, { bridge: bridgeState })) : '',
    );

  const created = await bridge.createStartUpPageContainer(
    new CreateStartUpPageContainer({ containerTotalNum: state.display.split ? 2 : 1, textObject: firstContainers() }),
  );
  if (created !== StartUpPageCreateResult.success) {
    // 最初の画面は 1 回しか作れない。開発中にページを読み込み直したときは、作り直しで置き換える
    const rebuilt = await bridge.rebuildPageContainer(
      new RebuildPageContainer({ containerTotalNum: state.display.split ? 2 : 1, textObject: firstContainers() }),
    );
    if (!rebuilt) {
      logOnPhone(`G2 の画面を作れませんでした（${created}）`);
      return;
    }
  }

  // 書き換えが重なったら、終わってから最新の状態で 1 回だけ書き直す（リューズを速く回したとき用）。
  // 中身が前と同じなら送らない（PC のデータを読み直すたびに、G2 へ送り直さない）
  let drawing = false;
  let dirty = false;
  let drawn = '';
  let drawnSub = '';
  /** いまの G2 の枠が、分けた形か（設定が変わったら、枠を作り直す） */
  let builtSplit = state.display.split;
  let noticeShown: { text: string; at: number } | null = null;

  /** 案内が出てから [NOTICE_MS] たったら消す（同じ案内が出し直されたら、そこから数え直す） */
  function expireNotice(now: number): void {
    if (!state.notice) {
      noticeShown = null;
      return;
    }
    if (!noticeShown || noticeShown.text !== state.notice) noticeShown = { text: state.notice, at: now };
    else if (now - noticeShown.at >= NOTICE_MS) state = { ...state, notice: null };
  }

  /** 思わぬエラーのあと、一番上の画面に戻す（G2 にも、スマホにも出す） */
  function fail(where: string, error: unknown): void {
    state = recover(state, error);
    logOnPhone(`${where}でエラー: ${errorText(error)}（最初の画面に戻した）`);
  }

  /** G2 に出す文。作れなかったら、一番上の画面に戻して作り直す */
  function safeRender(now: number): string {
    try {
      return render(state, { bridge: bridgeState, now });
    } catch (error) {
      fail('表示', error);
    }
    try {
      return render(state, { bridge: bridgeState, now });
    } catch (error) {
      return `表示できない: ${errorText(error)}\nR1 のダブルタップで閉じられます`;
    }
  }

  /** 小さい窓の文。作れなかったら、その理由を出す（大きい窓の操作は止めない） */
  function safeRenderSub(now: number): string {
    try {
      return renderSub(state, { bridge: bridgeState, now });
    } catch (error) {
      return `表示できない: ${errorText(error)}`;
    }
  }

  async function draw(): Promise<void> {
    if (drawing) {
      dirty = true;
      return;
    }
    drawing = true;
    try {
      do {
        dirty = false;
        const now = Date.now();
        expireNotice(now);
        // G2 は 999 バイトを超える文を受け取らない（画面が書き換わらなくなる）。枠ごとに数える
        const content = fitBytes(safeRender(now));
        const split = state.display.split;
        const sub = split ? fitBytes(safeRenderSub(now)) : '';
        if (split !== builtSplit) {
          // 分ける・やめるときは、枠を作り直す
          const rebuilt = await bridge.rebuildPageContainer(
            new RebuildPageContainer({ containerTotalNum: split ? 2 : 1, textObject: containersFor(split, content, sub) }),
          );
          if (!rebuilt) {
            logOnPhone('G2 の画面を分け直せませんでした');
            continue;
          }
          builtSplit = split;
          drawn = content;
          drawnSub = sub;
          continue;
        }
        if (content !== drawn) {
          await bridge.textContainerUpgrade(
            new TextContainerUpgrade({ containerID: MAIN.id, containerName: MAIN.name, content }),
          );
          drawn = content;
        }
        if (split && sub !== drawnSub) {
          await bridge.textContainerUpgrade(new TextContainerUpgrade({ containerID: SUB.id, containerName: SUB.name, content: sub }));
          drawnSub = sub;
        }
      } while (dirty);
    } finally {
      drawing = false;
    }
  }

  // ── PC 側の API（ニュース・GitHub・Claude Code） ──────────────
  const inFlight = new Set<string>();
  /** 最後にスマホへ出した、PC から読めなかった理由（同じ理由を何度も出さない） */
  let lastPcError: string | null = null;

  async function load(key: string): Promise<void> {
    if (inFlight.has(key)) return;
    inFlight.add(key);
    const previous = state.data[key];
    state = withData(state, key, { status: 'loading', at: Date.now(), value: previous?.value });
    try {
      const value = await loadKey(api, key, previous?.value);
      state = settlePage(withData(state, key, { status: 'ok', at: Date.now(), value }));
      if (pcStatus) pcStatus.textContent = 'PC: つながっている';
      lastPcError = null;
    } catch (error) {
      const message = errorText(error);
      state = withData(state, key, { status: 'error', at: Date.now(), message, value: previous?.value });
      if (pcStatus) pcStatus.textContent = `PC: ${message}`;
      if (message !== lastPcError) logOnPhone(`PC から読めない（${key}）: ${message}`);
      lastPcError = message;
    } finally {
      inFlight.delete(key);
    }
    void draw();
  }

  /** いまの画面に要るデータを読む。Claude Code の承認待ちは、どの画面でも見張る */
  function ensureData(): void {
    const now = Date.now();
    const keys = requiredKeys(state);
    for (const key of keys) {
      if (shouldLoad(key, state.data[key], now)) void load(key);
    }
    // PC の行き先がなければ、承認待ちは見張らない（読めないと分かっているので）
    if (!api.configured) return;
    const sessions = state.data[SESSIONS_KEY];
    if (!keys.includes(SESSIONS_KEY) && (!sessions || (sessions.status !== 'loading' && now - sessions.at >= CLAUDE_WATCH_MS))) {
      void load(SESSIONS_KEY);
    }
  }

  /** Claude Code の承認・質問への答え・中断・指示を PC に頼む */
  async function perform(action: Action): Promise<void> {
    const id = encodeURIComponent(action.sessionId);
    try {
      if (action.type === 'prompt') {
        const result = await api.post<{ ok: true; queued: boolean }>(`/claude/sessions/${id}/prompt`, { text: action.text });
        state = { ...state, voice: null, notice: result.queued ? '送りました（作業のあとに渡す）' : '送りました' };
        // 返事を読めるように、会話の最新を開く（ほかのページを読んでいるときは開かない）
        if (!state.page) {
          state = settlePage({ ...state, page: { id: 'doc', index: 0, param: `cc:read:${action.sessionId}`, follow: true } });
        }
        logOnPhone(`Claude Code: ${state.notice}`);
        void draw();
        void load(sessionKey(action.sessionId));
        return;
      }
      if (action.type === 'reopen') {
        const result = await api.post<{ ok: true; launched: boolean; reason?: 'recent' | 'managed' }>(`/claude/sessions/${id}/reopen`, {});
        state = { ...state, notice: REOPEN_NOTICES[result.launched ? 'launched' : (result.reason ?? 'managed')] };
        // Even Terminal がセッションを受け持つまで、少し時間がかかる。何回か読み直して「送れる」に変える
        for (const ms of REOPEN_RELOAD_MS) {
          setTimeout(() => {
            void load(SESSIONS_KEY);
            void load(sessionKey(action.sessionId));
          }, ms);
        }
      } else if (action.type === 'permission') {
        await api.post(`/claude/sessions/${id}/permission`, { decision: action.decision, toolUseId: action.toolUseId });
        state = { ...state, notice: ACTION_NOTICES[action.decision] ?? '答えました' };
      } else if (action.type === 'question') {
        await api.post(`/claude/sessions/${id}/question`, { answer: action.answer, toolUseId: action.toolUseId });
        state = { ...state, notice: '答えました' };
      } else if (action.type === 'interrupt') {
        await api.post(`/claude/sessions/${id}/interrupt`, {});
        state = { ...state, notice: '中断しました' };
      }
    } catch (error) {
      const failed = action.type === 'reopen' ? '開き直せない' : '送れない';
      state = { ...state, notice: `${failed}: ${error instanceof Error ? error.message : String(error)}` };
      // 指示が送れなかったら、確かめる画面に戻す（送り先を選び直せるように）
      if (action.type === 'prompt') state = withVoice(state, action.text, Date.now());
    }
    logOnPhone(`Claude Code: ${state.notice}`);
    void draw();
    void load(sessionKey(action.sessionId));
    void load(SESSIONS_KEY);
  }

  async function handle(received: ReceivedInput): Promise<void> {
    logOnPhone(describeInput(received));
    const before = state;
    let result: ReduceResult;
    try {
      result = reduce(state, received, {
        now: Date.now(),
        pageCount: (page) => pageCount(page, before),
        lineCount: (page) => lineCount(page, before),
      });
    } catch (error) {
      // 操作のたびに同じエラーになって止まらないよう、一番上の画面に戻す
      fail('操作', error);
      await draw();
      return;
    }
    if (result.state.display !== before.display) {
      // 1 画面の量を先に変えてから、読む位置を合わせ直す
      applyLayout(result.state.display.amount, result.state.display.split);
      void bridge.setLocalStorage(DISPLAY_KEY, JSON.stringify(result.state.display));
    }
    state = settlePage(result.state);
    if (state.auto !== before.auto) {
      void bridge.setLocalStorage(AUTO_ADVANCE_KEY, JSON.stringify(state.auto));
    }
    if (state.page && state.page !== before.page && state.page.param !== before.page?.param) {
      // 開いた記事・ファイルの元の場所を、スマホ側の画面に出す（スマホで開き直せるように）
      const key = dataKeyOfPage(state.page);
      if (key && !key.startsWith('cc:')) logOnPhone(`開いた: ${describeKey(key)}`);
    }
    if (result.effect === 'exit') {
      // 1: Even の終了の確認を出す（一番上の画面では 1 を使う決まり）。取り消されたら、そのまま続ける
      await bridge.shutDownPageContainer(1);
    }
    if (result.effect === 'action' && result.action) void perform(result.action);
    ensureData();
    await draw();
  }

  // 自動送り: 時間がたったらカーソルを 1 つ進める（進めるかどうかは tick が決める）
  setInterval(() => {
    const next = tick(state, Date.now());
    if (next !== state) {
      state = next;
      void draw();
    }
  }, TICK_MS);

  /** ブリッジにたまっている、Watch で話した指示を受け取り、確かめる画面を出す（新しい 1 件だけ） */
  async function takeVoice(): Promise<void> {
    const result = await takeDictations(token);
    if (result.status !== 'ok') {
      state = { ...state, notice: DICTATION_ERRORS[result.status] };
      logOnPhone(DICTATION_ERRORS[result.status]);
      void draw();
      return;
    }
    const latest = result.items[result.items.length - 1];
    if (!latest) return;
    // 中身はスマホ側の記録にも出さない（字数だけ）
    logOnPhone(`話した指示を受け取った（${latest.text.length} 字${result.items.length > 1 ? `、ほか ${result.items.length - 1} 件は捨てた` : ''}）`);
    state = withVoice(state, latest.text, Date.now());
    ensureData();
    await draw();
  }

  let diagnosed = false;
  const client = new BridgeClient({
    onInput: (event) => void handle(fromBridge(event)),
    onState: (next) => {
      bridgeState = next;
      if (phoneStatus) phoneStatus.textContent = `ブリッジ: ${next}`;
      logOnPhone(`ブリッジ: ${next}`);
      if (next === 'offline' && !diagnosed) {
        diagnosed = true;
        void diagnoseBridge();
      }
      void draw();
    },
    onError: (message) => logOnPhone(`ブリッジのエラー: ${message}`),
    onDictation: () => void takeVoice(),
  });

  // 通知（LINE・道案内）: ブリッジに決まった間隔で問い合わせる
  const notifications = new NotificationsClient({
    getToken: () => token,
    onSnapshot: (snapshot) => {
      state = withNotes(state, { ...state.notes, messages: snapshot.messages, navigation: snapshot.navigation });
      void draw();
    },
    onStatus: (status) => {
      state = withNotes(state, { ...state.notes, status });
      if (tokenStatus) tokenStatus.textContent = TOKEN_STATUS_LABELS[status];
      void draw();
    },
  });

  // スマホ側の画面: 合言葉を入れて保存する
  if (tokenInput) tokenInput.value = token ?? '';
  tokenSave?.addEventListener('click', () => {
    token = tokenInput?.value.trim() || null;
    void bridge.setLocalStorage(TOKEN_KEY, token ?? '');
    void notifications.refresh(true);
  });

  bridge.onEvenHubEvent((event) => {
    if (event.sysEvent?.eventType === OsEventTypeList.FOREGROUND_ENTER_EVENT) {
      // 前に戻ったら、ブリッジのやり直しの待ちを打ち切る
      client.nudge();
      void draw();
      return;
    }
    const received = inputFromHubEvent(event);
    if (received) void handle(received);
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) client.nudge();
  });

  client.start();
  notifications.start();
  setInterval(ensureData, DATA_CHECK_MS);
  // 承認の残り時間を書き換える（中身が変わったときだけ G2 に送る）
  setInterval(() => void draw(), 1_000);
  ensureData();
}

main().catch((error: unknown) => {
  logOnPhone(`起動に失敗しました: ${String(error)}`);
});
