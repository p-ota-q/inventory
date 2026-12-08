import type { BridgeState } from './bridge-client';
import type { InputSource, ReceivedInput, RemoteInput } from './input';
import { currentFrame, entriesOf, type AppState, type PageId } from './menu';

/**
 * G2 に出す文字を組み立てる。
 *
 * - 日本語は実機の G2 で出ることを確かめた（2026-12-08）。カーソルは ASCII の「>」。「<」は「く」に見えるので、戻るは「←」にした（実機で出なくても「戻る」は読める）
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
  tap: 'タップ',
  double_tap: 'ダブルタップ',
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
  const lines = [`${frame.menu.title}　ブリッジ ${BRIDGE_LABELS[context.bridge]}`];
  entries.slice(start, start + VISIBLE_ENTRIES).forEach((entry, offset) => {
    const mark = start + offset === frame.cursor ? '>' : ' ';
    const suffix = entry.kind === 'menu' ? ' >' : '';
    lines.push(`${mark} ${entry.label}${suffix}`);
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
        title: 'Watch での操作',
        body: [
          '両手モード',
          'ピンチ: タップ　手首: 戻る',
          'リューズ: 上下',
          '',
          '片手モード',
          'ピンチ: 次へ　手首: 決定',
          '戻るはメニューの「← 戻る」',
          'ページは ピンチで次へ',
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
          '1. ピンチで次のページへ進む',
          '2. 最後のページの次は',
          '3. 最初のページに戻る',
          '4. 手首の回転でメニューへ',
          '5. R1 なら下へスワイプで次',
          '6. タップでメニューへ戻る',
          '7. ページ数は見出しに出る',
          '8. ここが最後のページ',
          '9. （おわり）',
        ],
      };
  }
}

function renderPage(state: AppState, page: { id: PageId; index: number }, context: RenderContext): string[] {
  const content = pageContent(page.id, state, context);
  const pageCount = Math.max(1, Math.ceil(content.body.length / PAGE_BODY_LINES));
  const index = ((page.index % pageCount) + pageCount) % pageCount;
  const body = content.body.slice(index * PAGE_BODY_LINES, (index + 1) * PAGE_BODY_LINES);
  const lines = [pageCount > 1 ? `${content.title}（${index + 1}/${pageCount}）` : content.title, ...body];
  while (lines.length < MAX_LINES - 1) lines.push('');
  lines.push(pageCount > 1 ? '下で次のページ　タップで戻る' : 'タップで戻る');
  return lines;
}
