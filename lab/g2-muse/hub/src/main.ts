import {
  AudioInputSource,
  CreateStartUpPageContainer,
  RebuildPageContainer,
  StartUpPageCreateResult,
  TextContainerProperty,
  TextContainerUpgrade,
  waitForEvenAppBridge,
  type EvenAppBridge,
} from '@evenrealities/even_hub_sdk';
import { initialState, onAudio, onInput, onLink, onServer, render, type AppState, type Effect, type Step } from './app.ts';
import { inputFromHubEvent } from './input.ts';
import { toPcmBytes } from './pcm.ts';
import { RelayClient } from './relay-client.ts';
import { clearToken, loadToken, relayUrl, saveToken, takeTokenFromQuery } from './settings.ts';

/** G2 に出すのは、画面いっぱいの文字のコンテナ 1 つ。入力もここで受ける */
const MAIN = { id: 1, name: 'main' } as const;

const phoneStatus = document.getElementById('status');
const phoneLog = document.getElementById('log');
const tokenInput = document.getElementById('token') as HTMLInputElement | null;
const tokenSave = document.getElementById('save-token');
const tokenClear = document.getElementById('clear-token');

/** スマホ側の画面にも、状態を出す（中身＝声・文字は出さない） */
function logOnPhone(message: string): void {
  if (!phoneLog) return;
  const item = document.createElement('li');
  item.textContent = `${new Date().toLocaleTimeString()} ${message}`;
  phoneLog.prepend(item);
  while (phoneLog.children.length > 30) phoneLog.lastElementChild?.remove();
}

async function main(): Promise<void> {
  takeTokenFromQuery();
  const url = relayUrl();
  const bridge: EvenAppBridge = await waitForEvenAppBridge();
  let state: AppState = initialState(loadToken() && url ? 'connecting' : 'no-token');
  let micOn = false;
  let relay: RelayClient | null = null;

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
      content: render(state),
      isEventCapture: 1,
    });

  const created = await bridge.createStartUpPageContainer(
    new CreateStartUpPageContainer({ containerTotalNum: 1, textObject: [mainText()] }),
  );
  if (created !== StartUpPageCreateResult.success) {
    // 最初の画面は 1 回しか作れない。開発中に読み込み直したときは、作り直しで置き換える
    const rebuilt = await bridge.rebuildPageContainer(
      new RebuildPageContainer({ containerTotalNum: 1, textObject: [mainText()] }),
    );
    if (!rebuilt) {
      logOnPhone(`G2 の画面を作れませんでした（${created}）`);
      return;
    }
  }

  // 書き換えが重なったら、終わってから最新の状態で 1 回だけ書き直す（答えが少しずつ届くため）
  let drawing = false;
  let dirty = false;
  let drawn = render(state);
  async function draw(): Promise<void> {
    if (drawing) {
      dirty = true;
      return;
    }
    drawing = true;
    try {
      do {
        dirty = false;
        const content = render(state);
        if (content === drawn) continue;
        await bridge.textContainerUpgrade(
          new TextContainerUpgrade({ containerID: MAIN.id, containerName: MAIN.name, content }),
        );
        drawn = content;
      } while (dirty);
    } finally {
      drawing = false;
    }
  }

  async function run(effect: Effect): Promise<void> {
    switch (effect.type) {
      case 'mic':
        micOn = effect.on;
        // 話しているときだけマイクを開ける（電池と、聞かなくてよい声を送らないため）
        if (!(await bridge.audioControl(effect.on, AudioInputSource.Glasses))) {
          logOnPhone(`マイクを${effect.on ? '開け' : '閉じ'}られませんでした`);
        }
        return;
      case 'send':
        if (!relay?.send(effect.command)) logOnPhone(`送れませんでした（${effect.command}）`);
        return;
      case 'exit':
        relay?.close();
        await bridge.shutDownPageContainer(1);
        return;
    }
  }

  function apply(step: Step): void {
    state = step.state;
    if (phoneStatus) phoneStatus.textContent = `中継サーバー: ${state.link} / ${state.phase}`;
    void draw();
    for (const effect of step.effects) void run(effect);
  }

  function connect(): void {
    relay?.close();
    relay = null;
    const token = loadToken();
    if (!url || !token) {
      apply(onLink(state, 'no-token'));
      if (!url) logOnPhone('つなぎ先（VITE_RELAY_URL）がありません');
      return;
    }
    relay = new RelayClient({
      url,
      token,
      onMessage: (message) => {
        if (message.type === 'error') logOnPhone(`サーバー: ${message.code}`);
        apply(onServer(state, message));
      },
      onLink: (link) => {
        logOnPhone(`中継サーバー: ${link}`);
        apply(onLink(state, link));
      },
    });
    relay.connect();
  }

  bridge.onEvenHubEvent((event) => {
    if (event.audioEvent) {
      // 聞いている間だけ送る。マイクを閉じた直後に届いた分は捨てる
      if (!micOn || state.phase !== 'listening') return;
      const pcm = toPcmBytes(event.audioEvent.audioPcm);
      if (!pcm) return;
      relay?.sendAudio(pcm);
      if (!state.micLive) apply(onAudio(state));
      return;
    }
    const input = inputFromHubEvent(event);
    if (input) apply(onInput(state, input));
  });

  tokenSave?.addEventListener('click', () => {
    const value = tokenInput?.value.trim() ?? '';
    if (!value) return;
    saveToken(value);
    if (tokenInput) tokenInput.value = '';
    logOnPhone('合言葉を保存しました');
    connect();
  });
  tokenClear?.addEventListener('click', () => {
    clearToken();
    logOnPhone('合言葉を消しました');
    connect();
  });

  connect();
}

main().catch((error: unknown) => logOnPhone(`起動に失敗しました: ${String(error)}`));
