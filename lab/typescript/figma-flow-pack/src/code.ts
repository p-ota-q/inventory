// Figma の中で動く本体。今のページの画面を画像にし、つながりと一緒に画面（ui.html）へ渡す。
// ファイルの中身は読むだけで、変えない。外部とは通信しない（manifest の networkAccess も none）。

import { buildPrototype } from './build-prototype';
import type { RawAction, RawReaction, RawScreen } from './build-prototype';
import type { ExportOptions, ExportedImage, PluginToUi, UiToPlugin } from './messages';
import type { OverlaySettings, Rect } from './prototype';

figma.showUI(__html__, { width: 360, height: 480, themeColors: true });
// 見えない部品の中は使わないので、たどらない
figma.skipInvisibleInstanceChildren = true;

function post(message: PluginToUi): void {
  figma.ui.postMessage(message);
}

figma.ui.onmessage = async (message: UiToPlugin) => {
  try {
    if (message.type === 'ready') {
      post({ type: 'init', title: figma.root.name });
    } else if (message.type === 'export') {
      await exportPage(message.options);
    } else if (message.type === 'notify') {
      figma.notify(message.message);
    }
  } catch (error) {
    const text = error instanceof Error ? error.message : String(error);
    post({ type: 'error', message: `うまくいきませんでした: ${text}` });
  }
};

type ScreenNode = FrameNode | ComponentNode | InstanceNode;

function isScreenNode(node: SceneNode): node is ScreenNode {
  return node.type === 'FRAME' || node.type === 'COMPONENT' || node.type === 'INSTANCE';
}

/** ページの直下と、セクションの中の、見えているフレームを画面とみなす */
function collectScreens(nodes: readonly SceneNode[], out: ScreenNode[]): void {
  for (const node of nodes) {
    if (!node.visible) {
      continue;
    }
    if (isScreenNode(node)) {
      out.push(node);
    } else if (node.type === 'SECTION') {
      collectScreens(node.children, out);
    }
  }
}

function hasReactions(node: SceneNode): node is SceneNode & ReactionMixin {
  return 'reactions' in node && node.reactions.length > 0;
}

function labelOf(node: SceneNode): string {
  if (node.type === 'TEXT') {
    return node.characters;
  }
  if ('findOne' in node) {
    const text = node.findOne((n) => n.type === 'TEXT' && n.characters.trim() !== '') as TextNode | null;
    if (text !== null) {
      return text.characters;
    }
  }
  return node.name;
}

function intersect(a: Rect, b: Rect): Rect | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const width = Math.min(a.x + a.width, b.x + b.width) - x;
  const height = Math.min(a.y + a.height, b.y + b.height) - y;
  return width > 0 && height > 0 ? { x, y, width, height } : null;
}

/** 画面の中で見えている範囲。隠れている・切り取られて見えないなら null */
function visibleRect(node: SceneNode, screen: ScreenNode, screenBox: Rect): Rect | null {
  let rect: Rect | null = node.absoluteBoundingBox;
  let current: BaseNode | null = node;
  while (rect !== null && current !== null && current.id !== screen.id) {
    if ('visible' in current && !current.visible) {
      return null;
    }
    if (current !== node && 'clipsContent' in current && current.clipsContent && current.absoluteBoundingBox !== null) {
      rect = intersect(rect, current.absoluteBoundingBox);
    }
    current = current.parent;
  }
  return rect === null
    ? null
    : { x: rect.x - screenBox.x, y: rect.y - screenBox.y, width: rect.width, height: rect.height };
}

function readReactions(node: ReactionMixin, rect: Rect | null, label: string): RawReaction[] {
  return node.reactions.map((reaction) => ({
    rect,
    label,
    trigger: reaction.trigger,
    actions: (reaction.actions ?? (reaction.action ? [reaction.action] : [])) as RawAction[],
  }));
}

function readOverlay(screen: ScreenNode): OverlaySettings {
  const background = screen.overlayBackground;
  const to255 = (value: number): number => Math.round(value * 255);
  return {
    position: screen.overlayPositionType,
    background:
      background.type === 'SOLID_COLOR'
        ? `rgba(${to255(background.color.r)}, ${to255(background.color.g)}, ${to255(background.color.b)}, ${background.color.a})`
        : null,
    closeOutside: screen.overlayBackgroundInteraction === 'CLOSE_ON_CLICK_OUTSIDE',
  };
}

function readScreen(screen: ScreenNode): RawScreen {
  const box = screen.absoluteBoundingBox ?? { x: screen.x, y: screen.y, width: screen.width, height: screen.height };
  const reactions = readReactions(screen, null, screen.name);
  for (const node of screen.findAll(hasReactions)) {
    const rect = visibleRect(node, screen, box);
    if (rect !== null && hasReactions(node)) {
      reactions.push(...readReactions(node, rect, labelOf(node)));
    }
  }
  return {
    id: screen.id,
    name: screen.name,
    x: box.x,
    y: box.y,
    width: box.width,
    height: box.height,
    overlay: readOverlay(screen),
    reactions,
  };
}

/** 選んでいるもの（画面の中の部品でもよい）が入っている画面 */
function findSelectedScreen(screens: ScreenNode[]): string | null {
  const ids = new Set(screens.map((s) => s.id));
  let current: BaseNode | null = figma.currentPage.selection[0] ?? null;
  while (current !== null && !ids.has(current.id)) {
    current = current.parent;
  }
  return current?.id ?? null;
}

async function exportPage(options: ExportOptions): Promise<void> {
  const page = figma.currentPage;
  const nodes: ScreenNode[] = [];
  collectScreens(page.children, nodes);
  if (nodes.length === 0) {
    post({ type: 'error', message: 'このページに画面（フレーム）がありません' });
    return;
  }

  const { prototype, figmaIds, notes } = buildPrototype({
    screens: nodes.map(readScreen),
    starts: [...page.flowStartingPoints],
    selectedId: findSelectedScreen(nodes),
    scope: options.scope,
  });

  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const images: ExportedImage[] = [];
  const total = prototype.screens.length;
  for (const screen of prototype.screens) {
    post({ type: 'progress', done: images.length, total });
    const node = nodeById.get(figmaIds.get(screen.id) ?? '') as ScreenNode;
    const format = screen.overlay === null ? options.format : 'PNG';
    try {
      const bytes = await node.exportAsync({
        format,
        constraint: { type: 'SCALE', value: options.scale },
        // 影やはみ出しで画像の大きさが変わると、押せる場所がずれるため
        useAbsoluteBounds: true,
      });
      images.push({ screenId: screen.id, format, bytes });
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      throw new Error(`「${screen.name}」を画像にできない（${text}）`);
    }
  }
  post({ type: 'exported', prototype, images, notes });
}
