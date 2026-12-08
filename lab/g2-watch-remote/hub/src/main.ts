import {
  CreateStartUpPageContainer,
  OsEventTypeList,
  StartUpPageCreateResult,
  TextContainerProperty,
  TextContainerUpgrade,
  waitForEvenAppBridge,
} from '@evenrealities/even_hub_sdk';
import { BridgeClient, type BridgeEvent, type BridgeState } from './bridge-client';
import { inputFromHubEvent, type ReceivedInput } from './input';
import { initialState, reduce } from './menu';
import { describeInput, render } from './render';

/** G2 に出すのは、画面いっぱいの文字のコンテナ 1 つ。入力もここで受ける */
const MAIN = { id: 1, name: 'main' } as const;

const phoneStatus = document.getElementById('status');
const phoneLog = document.getElementById('log');

/** スマホ側（Even アプリの中の WebView）にも、状態と入力を出す。確かめやすくするため */
function logOnPhone(message: string): void {
  if (!phoneLog) return;
  const item = document.createElement('li');
  item.textContent = `${new Date().toLocaleTimeString()} ${message}`;
  phoneLog.prepend(item);
  while (phoneLog.children.length > 30) phoneLog.lastElementChild?.remove();
}

function fromBridge(event: BridgeEvent): ReceivedInput {
  return {
    input: event.input,
    source: event.origin,
    latencyMs: event.sentAt === null ? undefined : Date.now() - event.sentAt,
  };
}

async function main(): Promise<void> {
  const bridge = await waitForEvenAppBridge();
  let state = initialState();
  let bridgeState: BridgeState = 'connecting';

  const created = await bridge.createStartUpPageContainer(
    new CreateStartUpPageContainer({
      containerTotalNum: 1,
      textObject: [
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
        }),
      ],
    }),
  );
  if (created !== StartUpPageCreateResult.success) {
    logOnPhone(`G2 の画面を作れませんでした（${created}）`);
    return;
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
    const result = reduce(state, received);
    state = result.state;
    if (result.effect === 'exit') {
      // 1: Even の終了の確認を出す（一番上の画面では 1 を使う決まり）。取り消されたら、そのまま続ける
      await bridge.shutDownPageContainer(1);
    }
    await draw();
  }

  const client = new BridgeClient({
    onInput: (event) => void handle(fromBridge(event)),
    onState: (next) => {
      bridgeState = next;
      if (phoneStatus) phoneStatus.textContent = `ブリッジ: ${next}`;
      logOnPhone(`ブリッジ: ${next}`);
      void draw();
    },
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
}

main().catch((error: unknown) => {
  logOnPhone(`起動に失敗しました: ${String(error)}`);
});
