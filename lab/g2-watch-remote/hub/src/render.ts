import type { BridgeState } from './bridge-client';
import type { InputSource, ReceivedInput, RemoteInput } from './input';
import { currentFrame, entriesOf, type AppState, type MenuEntry, type PageId } from './menu';

/**
 * G2 に出す文字を組み立てる。
 *
 * - 日本語は実機の G2 で出ることを確かめた（2026-12-08）。カーソルは ASCII の「>」。
 *   「<」は「く」に見えるので、戻るは「←」にした（実機で出なくても「戻る」は読める）
 * - 中身が画面（576×288）に収まっていないと、スワイプが「端に着いた」ときにしか届かなくなる。
 *   1 画面は 7 行まで、1 行は全角 20 字くらいまでにする
 */

export interface RenderContext {
  bridge: BridgeState;
}

/** 1 画面の行数の上限（見出し 1 行 ＋ 中身 ＋ 下の案内 1 行） */
export const MAX_LINES = 7;

/** メニューで一度に見せる項目の数 */
const VISIBLE_ENTRIES = 5;

/** ページの中身の行数（見出しと下の案内を除く） */
const PAGE_BODY_LINES = 4;

const SOURCE_LABELS: Record<InputSource, string> = {
  ring: 'R1',
  temple_r: '右テンプル',
  temple_l: '左テンプル',
  g2: 'G2',
  watch: 'Watch',
  phone: 'テスト入力',
};

const INPUT_LABELS: Record<RemoteInput, string> = {
  tap: '決定',
  double_tap: '戻る',
  scroll_up: '上',
  scroll_down: '下',
  long_press: '長押し',
};

const BRIDGE_LABELS: Record<BridgeState, string> = {
  connecting: '接続中',
  connected: 'OK',
  offline: 'なし',
};

export function describeInput(received: ReceivedInput): string {
  return `${SOURCE_LABELS[received.source]} ${INPUT_LABELS[received.input]}`;
}

function seconds(ms: number): string {
  return `${ms / 1000} 秒`;
}

/** メニューの項目の表示名（設定は、いまの値を出す） */
export function entryLabel(entry: MenuEntry, state: AppState): string {
  switch (entry.kind) {
    case 'back':
    case 'page':
      return entry.label;
    case 'menu':
      return `${entry.label} >`;
    case 'setting':
      return entry.setting === 'auto'
        ? `自動送り: ${state.auto.enabled ? 'オン' : 'オフ'}`
        : `自動送りの速さ: ${seconds(state.auto.intervalMs)}`;
  }
}

export function render(state: AppState, context: RenderContext): string {
  return (state.page ? renderPage(state, state.page, context) : renderMenu(state, context)).join('\n');
}

function renderMenu(state: AppState, context: RenderContext): string[] {
  const frame = currentFrame(state);
  const entries = entriesOf(state);
  // 項目が多いときは、カーソルが見える範囲だけを出す
  const start = Math.min(
    Math.max(0, frame.cursor - VISIBLE_ENTRIES + 1),
    Math.max(0, entries.length - VISIBLE_ENTRIES),
  );
  const auto = state.auto.enabled ? '　自動' : '';
  const lines = [`${frame.menu.title}　ブリッジ ${BRIDGE_LABELS[context.bridge]}${auto}`];
  entries.slice(start, start + VISIBLE_ENTRIES).forEach((entry, offset) => {
    const mark = start + offset === frame.cursor ? '>' : ' ';
    lines.push(`${mark} ${entryLabel(entry, state)}`);
  });
  while (lines.length < MAX_LINES - 1) lines.push('');
  lines.push(state.notice ?? (state.log[0] ? `最後: ${describeInput(state.log[0])}` : ''));
  return lines;
}

interface PageContent {
  title: string;
  body: string[];
}

function pageContent(id: PageId, state: AppState, context: RenderContext): PageContent {
  switch (id) {
    case 'log':
      return {
        title: '入力ログ（新しい順）',
        body: state.log.length > 0 ? state.log.map(describeInput) : ['まだない'],
      };
    case 'bridge':
      return {
        title: 'ブリッジの状態',
        body: [
          `状態: ${BRIDGE_LABELS[context.bridge]}`,
          '接続先: localhost:8787',
          context.bridge === 'connected' ? 'Watch の操作を受け取れる' : 'スマホのブリッジを開始する',
        ],
      };
    case 'howto':
      return {
        title: '使い方',
        body: [
          'カーソルは自動で動く',
          '選びたい所で決定する',
          '戻るはメニューの「← 戻る」',
          '自動送りは 設定 で変える',
          'Watch: ピンチ=決定',
          'Watch: 手首の回転=戻る',
          'Watch: リューズ=上下',
          'Watch の右: 自動送り',
          'R1: タップ=決定',
          'R1: ダブルタップ=戻る',
          'R1: スワイプ=上下',
          'R1: 長押し=自動送り',
        ],
      };
    case 'font':
      return {
        title: '文字の種類',
        body: ['ASCII: OK 0123 <>[]', 'かな: あいうえお アイウエオ', '漢字: 日本語 表示 眼鏡', '記号: ← → ▶ ・ ○ ×'],
      };
    case 'long':
      return {
        title: '長い文',
        body: [
          '1. 決定で次のページへ進む',
          '2. 最後のページで決定すると',
          '3. メニューに戻る',
          '4. 戻るでも、メニューに戻る',
          '5. R1 なら下へスワイプで次',
          '6. ページを読んでいる間は',
          '7. 自動送りは止まる',
          '8. ここが最後のページ',
          '9. （おわり）',
        ],
      };
  }
}

/** ページの数（[reduce] が「最後のページで決定したらメニューへ」を決めるのに使う） */
export function pageCount(id: PageId, state: AppState): number {
  const content = pageContent(id, state, { bridge: 'connected' });
  return Math.max(1, Math.ceil(content.body.length / PAGE_BODY_LINES));
}

function renderPage(state: AppState, page: { id: PageId; index: number }, context: RenderContext): string[] {
  const content = pageContent(page.id, state, context);
  const count = Math.max(1, Math.ceil(content.body.length / PAGE_BODY_LINES));
  const index = ((page.index % count) + count) % count;
  const body = content.body.slice(index * PAGE_BODY_LINES, (index + 1) * PAGE_BODY_LINES);
  const lines = [count > 1 ? `${content.title}（${index + 1}/${count}）` : content.title, ...body];
  while (lines.length < MAX_LINES - 1) lines.push('');
  lines.push(index + 1 < count ? '決定で次へ　戻るでメニュー' : '決定・戻るでメニュー');
  return lines;
}
