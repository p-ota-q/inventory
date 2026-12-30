// Figma の中で動く本体。画面（ui.html）からの指示で、ワイヤーを作る・つながりを書き出す。
// 外部とは通信しない（manifest の networkAccess も none）。

import { displayLabel, parseFlowSource, toFlowText, toJson, toMermaid } from './flow';
import type { Flow, FlowLink } from './flow';
import { SCREEN_PRESETS, isPresetName, layoutFlow } from './layout';
import type { ScreenSize } from './layout';
import type { PluginToUi, UiToPlugin } from './messages';
import { buildFlowFromPage } from './page-flow';
import type { PageAction, PageLink, PageScreen } from './page-flow';

figma.showUI(__html__, { width: 420, height: 640, themeColors: true });

function post(message: PluginToUi): void {
  figma.ui.postMessage(message);
}

figma.ui.onmessage = async (message: UiToPlugin) => {
  try {
    if (message.type === 'generate') {
      await generate(message.text, isPresetName(message.preset) ? SCREEN_PRESETS[message.preset] : SCREEN_PRESETS.mobile);
    } else if (message.type === 'export') {
      exportFlow();
    } else if (message.type === 'notify') {
      figma.notify(message.message);
    }
  } catch (error) {
    const text = error instanceof Error ? error.message : String(error);
    post({ type: 'error', message: `うまくいきませんでした: ${text}` });
  }
};

// ---- 作る ----

interface Fonts {
  regular: FontName;
  bold: FontName;
}

/** 日本語が出る Noto Sans JP を先に試し、読めなければ Inter にする */
async function loadFonts(): Promise<Fonts> {
  const candidates: Fonts[] = [
    { regular: { family: 'Noto Sans JP', style: 'Regular' }, bold: { family: 'Noto Sans JP', style: 'Bold' } },
    { regular: { family: 'Inter', style: 'Regular' }, bold: { family: 'Inter', style: 'Bold' } },
  ];
  for (const fonts of candidates) {
    try {
      await Promise.all([figma.loadFontAsync(fonts.regular), figma.loadFontAsync(fonts.bold)]);
      return fonts;
    } catch {
      // 次の候補へ
    }
  }
  throw new Error('フォントを読み込めませんでした');
}

const COLOR = {
  white: { r: 1, g: 1, b: 1 },
  ink: { r: 0.12, g: 0.12, b: 0.12 },
  muted: { r: 0.45, g: 0.45, b: 0.45 },
  panel: { r: 0.95, g: 0.95, b: 0.95 },
  line: { r: 0.8, g: 0.8, b: 0.8 },
} as const;

function solid(color: RGB): SolidPaint[] {
  return [{ type: 'SOLID', color }];
}

function makeText(characters: string, font: FontName, size: number, color: RGB): TextNode {
  const text = figma.createText();
  text.fontName = font;
  text.fontSize = size;
  text.characters = characters;
  text.fills = solid(color);
  return text;
}

function makeButton(link: FlowLink, flow: Flow, fonts: Fonts): FrameNode {
  const label = displayLabel(link, flow);
  const button = figma.createFrame();
  button.name = label;
  button.layoutMode = 'HORIZONTAL';
  button.primaryAxisAlignItems = 'CENTER';
  button.counterAxisAlignItems = 'CENTER';
  button.paddingTop = 14;
  button.paddingBottom = 14;
  button.paddingLeft = 16;
  button.paddingRight = 16;
  button.cornerRadius = 8;
  const primary = link.kind === 'navigate';
  button.fills = solid(primary ? COLOR.ink : link.kind === 'overlay' ? COLOR.white : COLOR.panel);
  if (link.kind === 'overlay') {
    button.strokes = solid(COLOR.ink);
    button.strokeWeight = 1;
  }
  button.appendChild(makeText(label, fonts.bold, 16, primary ? COLOR.white : COLOR.ink));
  return button;
}

function makeScreen(name: string, size: ScreenSize, fonts: Fonts): FrameNode {
  const frame = figma.createFrame();
  frame.name = name;
  frame.resize(size.width, size.height);
  frame.fills = solid(COLOR.white);
  frame.clipsContent = true;
  frame.layoutMode = 'VERTICAL';
  frame.primaryAxisSizingMode = 'FIXED';
  frame.counterAxisSizingMode = 'FIXED';
  frame.paddingTop = 48;
  frame.paddingBottom = 32;
  frame.paddingLeft = 24;
  frame.paddingRight = 24;
  frame.itemSpacing = 16;

  const title = makeText(name, fonts.bold, 24, COLOR.ink);
  frame.appendChild(title);
  title.layoutSizingHorizontal = 'FILL';
  title.textAutoResize = 'HEIGHT';

  // 中身はデザイナーが描く場所として空けておく
  const body = figma.createFrame();
  body.name = '中身';
  body.fills = solid(COLOR.panel);
  body.cornerRadius = 8;
  body.layoutMode = 'VERTICAL';
  body.primaryAxisAlignItems = 'CENTER';
  body.counterAxisAlignItems = 'CENTER';
  body.appendChild(makeText('ここに画面の中身を描く', fonts.regular, 14, COLOR.muted));
  frame.appendChild(body);
  body.layoutSizingHorizontal = 'FILL';
  body.layoutSizingVertical = 'FILL';
  return frame;
}

/** ページの今の中身の右に置く */
function findOrigin(page: PageNode): { x: number; y: number } {
  let right = -Infinity;
  let top = Infinity;
  for (const node of page.children) {
    right = Math.max(right, node.x + node.width);
    top = Math.min(top, node.y);
  }
  return Number.isFinite(right) ? { x: Math.round(right + 400), y: Math.round(top) } : { x: 0, y: 0 };
}

function overlaySize(size: ScreenSize): ScreenSize {
  return { width: Math.round(size.width * 0.85), height: Math.round(size.height * 0.5) };
}

async function generate(text: string, size: ScreenSize): Promise<void> {
  // flow-proto の .flow.md をそのまま貼っても、流れのコードブロックだけを読む
  const { flow, issues } = parseFlowSource(text);
  if (flow.screens.length === 0) {
    post({ type: 'error', message: '画面が 1 つも読めませんでした', issues });
    return;
  }

  const fonts = await loadFonts();
  const page = figma.currentPage;
  const origin = findOrigin(page);
  const positions = layoutFlow(flow, { size });

  // 重ねて開く（overlay）だけで使う画面は、小さめのパネルにする
  const navigated = new Set(flow.links.filter((l) => l.kind === 'navigate').map((l) => l.to));
  const overlayOnly = new Set(
    flow.links.filter((l) => l.kind === 'overlay' && !navigated.has(l.to) && !flow.starts.includes(l.to ?? '')).map((l) => l.to),
  );

  const frames = new Map<string, FrameNode>();
  for (const screen of flow.screens) {
    const frame = makeScreen(screen.name, overlayOnly.has(screen.key) ? overlaySize(size) : size, fonts);
    const pos = positions.get(screen.key) ?? { x: 0, y: 0 };
    frame.x = origin.x + pos.x;
    frame.y = origin.y + pos.y;
    page.appendChild(frame);
    frames.set(screen.key, frame);
  }

  for (const link of flow.links) {
    const from = frames.get(link.from);
    if (from === undefined) {
      continue;
    }
    const button = makeButton(link, flow, fonts);
    from.appendChild(button);
    button.layoutSizingHorizontal = 'FILL';
    button.layoutSizingVertical = 'HUG';

    let action: Action;
    if (link.kind === 'back') {
      action = { type: 'BACK' };
    } else {
      const to = frames.get(link.to ?? '');
      if (to === undefined) {
        continue;
      }
      action = {
        type: 'NODE',
        destinationId: to.id,
        navigation: link.kind === 'overlay' ? 'OVERLAY' : 'NAVIGATE',
        transition: null,
        resetScrollPosition: true,
      };
    }
    await button.setReactionsAsync([{ trigger: { type: 'ON_CLICK' }, actions: [action] }]);
  }

  // 開始点。書いていなければ、左上の画面から始める
  const startKeys = flow.starts.length > 0 ? flow.starts : [flow.screens[0].key];
  const newStarts = startKeys
    .map((key) => frames.get(key))
    .filter((frame): frame is FrameNode => frame !== undefined)
    .map((frame) => ({ nodeId: frame.id, name: `${frame.name}から` }));
  page.flowStartingPoints = [...page.flowStartingPoints, ...newStarts];

  const created = [...frames.values()];
  page.selection = created;
  figma.viewport.scrollAndZoomIntoView(created);
  figma.commitUndo();

  post({ type: 'generated', screens: created.length, links: flow.links.length, issues });
  figma.notify(`画面を ${created.length} 個、つながりを ${flow.links.length} 個作りました`);
}

// ---- 書き出す ----

type ScreenNode = FrameNode | ComponentNode | InstanceNode;

function isScreenNode(node: SceneNode): node is ScreenNode {
  return node.type === 'FRAME' || node.type === 'COMPONENT' || node.type === 'INSTANCE';
}

/** ページの直下と、セクションの中のフレームを画面とみなす */
function collectScreens(nodes: readonly SceneNode[], out: ScreenNode[]): void {
  for (const node of nodes) {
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
    const text = node.findOne((n) => n.type === 'TEXT') as TextNode | null;
    if (text !== null && text.characters.trim() !== '') {
      return text.characters;
    }
  }
  return node.name;
}

function exportFlow(): void {
  const page = figma.currentPage;
  const screens: ScreenNode[] = [];
  collectScreens(page.children, screens);

  const pageScreens: PageScreen[] = screens.map((s) => ({ id: s.id, name: s.name }));
  const pageLinks: PageLink[] = [];
  for (const screen of screens) {
    const nodes: SceneNode[] = [screen, ...screen.findAll(hasReactions)];
    for (const node of nodes) {
      if (!hasReactions(node)) {
        continue;
      }
      for (const reaction of node.reactions) {
        const actions = reaction.actions ?? (reaction.action ? [reaction.action] : []);
        for (const action of actions) {
          pageLinks.push({
            screenId: screen.id,
            sourceLabel: node === screen ? screen.name : labelOf(node),
            sourceIsScreen: node === screen,
            trigger: reaction.trigger === null ? null : { type: reaction.trigger.type },
            action: action as PageAction,
          });
        }
      }
    }
  }

  const { flow, notes } = buildFlowFromPage(pageScreens, pageLinks, [...page.flowStartingPoints]);
  if (flow.screens.length === 0) {
    post({ type: 'error', message: 'このページに画面（フレーム）がありません' });
    return;
  }
  post({
    type: 'exported',
    text: toFlowText(flow),
    mermaid: toMermaid(flow),
    json: toJson(flow),
    notes,
    screens: flow.screens.length,
    links: flow.links.length,
  });
}
