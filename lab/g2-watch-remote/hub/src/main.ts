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
import { BridgeClient, type BridgeEvent, type BridgeState } from './bridge-client';
import { inputFromHubEvent, type ReceivedInput } from './input';
import { DEFAULT_AUTO_ADVANCE, initialState, reduce, tick, withNotes, type AutoAdvance } from './menu';
import { NotificationsClient } from './notifications';
import { describeInput, pageCount, render } from './render';

/** G2 に出すのは、画面いっぱいの文字のコンテナ 1 つ。入力もここで受ける */
const MAIN = { id: 1, name: 'main' } as const;

const phoneStatus = document.getElementById('status');
const phoneLog = document.getElementById('log');
const tokenInput = document.getElementById('token') as HTMLInputElement | null;
const tokenSave = document.getElementById('save-token');
const tokenStatus = document.getElementById('token-status');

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

/** 自動送りを進めるかを確かめる間隔（ミリ秒） */
const TICK_MS = 100;

/** ブリッジとの合言葉の保存先（Even アプリの保存領域） */
const TOKEN_KEY = 'g2remote.token';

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

async function main(): Promise<void> {
  const bridge = await waitForEvenAppBridge();
  let state = initialState(Date.now(), await loadAutoAdvance(bridge));
  let bridgeState: BridgeState = 'connecting';
  let token = await loadToken(bridge);

  const mainText = (): TextContainerProperty =>
    new TextContainerProperty({
      xPosition: 0,
      yPosition: 0,
      width: 576,
      height: 288,
      borderWidth: 0,
      borderColor: 0,
      paddingLength: 8,
      containerID: MAIN.id,
      containerName: MAIN.name,
      content: render(state, { bridge: bridgeState }),
      isEventCapture: 1,
    });

  const created = await bridge.createStartUpPageContainer(
    new CreateStartUpPageContainer({ containerTotalNum: 1, textObject: [mainText()] }),
  );
  if (created !== StartUpPageCreateResult.success) {
    // 最初の画面は 1 回しか作れない。開発中にページを読み込み直したときは、作り直しで置き換える
    const rebuilt = await bridge.rebuildPageContainer(
      new RebuildPageContainer({ containerTotalNum: 1, textObject: [mainText()] }),
    );
    if (!rebuilt) {
      logOnPhone(`G2 の画面を作れませんでした（${created}）`);
      return;
    }
  }

  // 書き換えが重なったら、終わってから最新の状態で 1 回だけ書き直す（リューズを速く回したとき用）
  let drawing = false;
  let dirty = false;
  async function draw(): Promise<void> {
    if (drawing) {
      dirty = true;
      return;
    }
    drawing = true;
    try {
      do {
        dirty = false;
        await bridge.textContainerUpgrade(
          new TextContainerUpgrade({
            containerID: MAIN.id,
            containerName: MAIN.name,
            content: render(state, { bridge: bridgeState }),
          }),
        );
      } while (dirty);
    } finally {
      drawing = false;
    }
  }

  async function handle(received: ReceivedInput): Promise<void> {
    logOnPhone(describeInput(received));
    const before = state;
    const result = reduce(state, received, { now: Date.now(), pageCount: (page) => pageCount(page, before) });
    state = result.state;
    if (state.auto !== before.auto) {
      void bridge.setLocalStorage(AUTO_ADVANCE_KEY, JSON.stringify(state.auto));
    }
    if (result.effect === 'exit') {
      // 1: Even の終了の確認を出す（一番上の画面では 1 を使う決まり）。取り消されたら、そのまま続ける
      await bridge.shutDownPageContainer(1);
    }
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
}

main().catch((error: unknown) => {
  logOnPhone(`起動に失敗しました: ${String(error)}`);
});
