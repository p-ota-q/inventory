// 書き出した HTML の中で動く、再生の部品。ビルドのときに 1 つの文字にまとめて ui.ts に渡す。
// 外部とは通信しない（書き出す HTML の CSP でも止めている）。

import type { Point, Prototype, Screen, StepAction } from './prototype';
import { applyAction, currentView, startAt } from './viewer-state';
import type { History } from './viewer-state';

function byId<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

const { prototype, images } = JSON.parse(byId('data').textContent ?? '') as {
  prototype: Prototype;
  images: Record<string, string>;
};
const screens = new Map(prototype.screens.map((s) => [s.id, s]));
const stage = byId<HTMLDivElement>('stage');
const jump = byId<HTMLSelectElement>('jump');
const backButton = byId<HTMLButtonElement>('back');

let history: History = startAt(prototype.starts[0].screenId);
let timer: number | undefined;
let shownBase = '';

function run(actions: StepAction[], source: Point): void {
  for (const action of actions) {
    history = applyAction(prototype, history, action, source);
  }
  render();
}

function percent(value: number, whole: number): string {
  return `${(value / whole) * 100}%`;
}

/** 画面の画像に、押せる場所を重ねる。origin は土台の画面の中での位置 */
function drawScreen(screen: Screen, origin: Point): HTMLDivElement {
  const box = document.createElement('div');
  box.className = 'screen';
  box.style.aspectRatio = `${screen.width} / ${screen.height}`;
  const image = document.createElement('img');
  image.src = images[screen.id];
  image.alt = screen.name;
  image.draggable = false;
  box.append(image);
  for (const hotspot of screen.hotspots) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'hotspot';
    button.setAttribute('aria-label', hotspot.label);
    button.style.left = percent(hotspot.x, screen.width);
    button.style.top = percent(hotspot.y, screen.height);
    button.style.width = percent(hotspot.width, screen.width);
    button.style.height = percent(hotspot.height, screen.height);
    button.addEventListener('click', () => {
      run(hotspot.actions, { x: origin.x + hotspot.x, y: origin.y + hotspot.y });
    });
    box.append(button);
  }
  return box;
}

function render(): void {
  window.clearTimeout(timer);
  const view = currentView(history);
  const base = screens.get(view.base) as Screen;
  stage.style.width = `${base.width}px`;
  const baseBox = drawScreen(base, { x: 0, y: 0 });
  stage.replaceChildren(baseBox);

  let top = base;
  let topBox = baseBox;
  let topOrigin: Point = { x: 0, y: 0 };
  view.overlays.forEach((layer) => {
    // 下にある画面は、キーボードでも押せないようにする
    topBox.inert = true;
    top = screens.get(layer.id) as Screen;
    topOrigin = layer;
    const backdrop = document.createElement('div');
    backdrop.className = 'backdrop';
    backdrop.style.backgroundColor = top.overlay?.background ?? 'transparent';
    if (top.overlay?.closeOutside) {
      backdrop.addEventListener('click', () => run([{ type: 'close' }], { x: 0, y: 0 }));
    }
    topBox = drawScreen(top, layer);
    topBox.classList.add('overlay');
    topBox.style.left = percent(layer.x, base.width);
    topBox.style.top = percent(layer.y, base.height);
    topBox.style.width = percent(top.width, base.width);
    stage.append(backdrop, topBox);
  });

  if (shownBase !== view.base) {
    shownBase = view.base;
    window.scrollTo(0, 0);
  }
  if (topBox !== baseBox) {
    topBox.scrollIntoView({ block: 'nearest' });
  }
  jump.value = view.base;
  backButton.disabled = history.length < 2;

  if (top.timer !== null) {
    const { seconds, actions } = top.timer;
    timer = window.setTimeout(() => run(actions, topOrigin), seconds * 1000);
  }
}

function restart(screenId: string): void {
  history = startAt(screenId);
  render();
}

function addOptions(label: string, options: { name: string; screenId: string }[], prefix: string): void {
  const group = document.createElement('optgroup');
  group.label = label;
  for (const { name, screenId } of options) {
    const option = document.createElement('option');
    option.value = `${prefix}${screenId}`;
    option.textContent = name;
    group.append(option);
  }
  jump.append(group);
}

if (prototype.starts.length > 1) {
  addOptions('流れの開始点', prototype.starts, 'start:');
}
addOptions(
  '画面',
  prototype.screens.map((s) => ({ name: s.name, screenId: s.id })),
  '',
);
jump.addEventListener('change', () => restart(jump.value.replace(/^start:/, '')));
backButton.addEventListener('click', () => run([{ type: 'back' }], { x: 0, y: 0 }));
byId('home').addEventListener('click', () => restart(prototype.starts[0].screenId));
byId<HTMLInputElement>('hints').addEventListener('change', (event) => {
  stage.classList.toggle('hints', (event.target as HTMLInputElement).checked);
});
// 押せない所を押したら、押せる場所を少しのあいだ光らせる
stage.addEventListener('click', (event) => {
  if (event.target instanceof HTMLImageElement) {
    stage.classList.add('flash');
    window.setTimeout(() => stage.classList.remove('flash'), 500);
  }
});

render();
