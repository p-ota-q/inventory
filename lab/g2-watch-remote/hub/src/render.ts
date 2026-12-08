import type { BridgeState } from './bridge-client';
import type { InputSource, ReceivedInput } from './input';
import { MENU_ITEMS, type AppState, type MenuItemId } from './menu';

/**
 * G2 に出す文字を組み立てる。
 *
 * - G2 の内蔵フォントにない文字は、何も出ずに消える。公式の対応言語に日本語がないため、
 *   表示は英数字にしている（日本語が出るかは「Font test」で確かめる）
 * - 中身が画面（576×288）に収まっていないと、スワイプが「端に着いた」ときにしか届かなくなる。
 *   1 画面は 7 行までにする
 */

export interface RenderContext {
  bridge: BridgeState;
}

const SOURCE_LABELS: Record<InputSource, string> = {
  ring: 'R1',
  temple_r: 'Temple R',
  temple_l: 'Temple L',
  g2: 'G2',
  watch: 'Watch',
  phone: 'Phone test',
};

const BRIDGE_LABELS: Record<BridgeState, string> = {
  connecting: '...',
  connected: 'OK',
  offline: 'offline',
};

export function describeInput(received: ReceivedInput): string {
  const latency = received.latencyMs === undefined ? '' : ` ${Math.max(0, Math.round(received.latencyMs))}ms`;
  return `${SOURCE_LABELS[received.source]} ${received.input}${latency}`;
}

export function render(state: AppState, context: RenderContext): string {
  if (state.screen.kind === 'detail') return renderDetail(state.screen.itemId, state, context);

  const lines = [`G2 Remote   bridge: ${BRIDGE_LABELS[context.bridge]}`];
  MENU_ITEMS.forEach((item, index) => {
    lines.push(`${index === state.cursor ? '>' : ' '} ${item.label}`);
  });
  lines.push('');
  lines.push(state.notice ?? (state.log[0] ? `last: ${describeInput(state.log[0])}` : 'last: -'));
  return lines.join('\n');
}

function renderDetail(itemId: MenuItemId, state: AppState, context: RenderContext): string {
  const back = '(tap: back)';
  switch (itemId) {
    case 'log':
      return ['Input log (newest first)', ...state.log.map(describeInput), back].join('\n');
    case 'font':
      return [
        'Font test',
        'ASCII: OK 0123 <>[]',
        'Hiragana: あいうえお',
        'Katakana: アイウエオ',
        'Kanji: 日本語 表示',
        back,
      ].join('\n');
    case 'bridge':
      return [
        'Bridge status',
        `state: ${BRIDGE_LABELS[context.bridge]}`,
        'url: 127.0.0.1:8787',
        context.bridge === 'connected' ? 'Watch input: ready' : 'Start the bridge app',
        back,
      ].join('\n');
    case 'about':
      return [
        'How to use (Watch)',
        'pinch: tap / wrist: back',
        'crown: up / down',
        'R1 works the same',
        back,
      ].join('\n');
  }
}
