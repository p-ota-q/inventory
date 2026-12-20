import type { BridgeState } from './bridge-client';
import type { InputSource, ReceivedInput, RemoteInput } from './input';
import { currentFrame, entriesOf, type AppState, type MenuEntry, type PageRef } from './menu';
import type { BridgeNote, NotificationAppId } from './notifications';
import { claudeAttention, docOf, docPageTitle, remainingText, sourceHeader, sourceTitle } from './sources';
import { clock, displayPx, type LayoutName, LINE_UNITS, MAX_LINES, maxTop, PAGE_BODY_LINES, pagesOf, SUB_LINES, truncate, wrapText } from './text';

export { LINE_UNITS, MAX_LINES, truncate, wrapText } from './text';

/**
 * G2 に出す文字を組み立てる。
 *
 * - 日本語は実機の G2 で出ることを確かめた（2026-12-08）。カーソルは ASCII の「>」。
 *   「<」は「く」に見えるので、戻るは「←」にした（実機で出なくても「戻る」は読める）
 * - 1 画面は 7 行まで、1 行は全角 20 字まで（text.ts）
 */

export interface RenderContext {
  bridge: BridgeState;
  /** いまの時刻（承認の残り時間に使う。省けば Date.now()） */
  now?: number;
}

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

/** 設定の「1 画面の量」の呼び名 */
const AMOUNT_LABELS: Record<LayoutName, string> = { normal: 'ふつう', dense: '多め', max: '最大' };

/**
 * 「画面の端」: いまの 1 画面の量で、行と幅をいっぱいまで使う。
 * 実機で、どの行も折り返さず、右の「｜」と一番下の案内まで見えれば、その量は画面に収まっている
 */
function edgePage(): PageContent {
  const rulers = '１２３４５６７８９０';
  const body = Array.from({ length: PAGE_BODY_LINES }, (_, i) => {
    const head = `${i + 2}行目`;
    const room = LINE_UNITS * 10 - displayPx(head) - 20;
    const fill = Array.from({ length: Math.max(0, Math.floor(room / 20)) }, (_, k) => rulers[k % 10]).join('');
    return `${head}${fill}｜`;
  });
  return { title: `画面の端（${MAX_LINES} 行・全角 ${LINE_UNITS / 2} 字）`, body };
}

const BRIDGE_LABELS: Record<BridgeState, string> = {
  connecting: '接続中',
  connected: 'OK',
  offline: 'なし',
};

const APP_LABELS: Record<NotificationAppId, string> = {
  line: 'LINE',
  maps: 'Google Maps',
  test: 'テスト',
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
      return entry.label;
    case 'label':
    case 'action':
    case 'page':
      return truncate(entry.label, LINE_UNITS - 2);
    case 'menu': {
      if (entry.menu.source === 'notifications') return `${entry.label}（${state.notes.messages.length}） >`;
      if (entry.menu.source === 'cc:sessions') {
        const { count } = claudeAttention(state);
        if (count > 0) return `${entry.label}（承認待ち ${count}） >`;
      }
      return `${truncate(entry.label, LINE_UNITS - 4)} >`;
    }
    case 'setting':
      switch (entry.setting) {
        case 'auto':
          return `自動送り: ${state.auto.enabled ? 'オン' : 'オフ'}`;
        case 'speed':
          return `自動送りの速さ: ${seconds(state.auto.intervalMs)}`;
        case 'spacing':
          return `会話の空行: ${state.display.spacing ? 'あり' : 'なし'}`;
        case 'amount':
          return `1 画面の量: ${AMOUNT_LABELS[state.display.amount]}`;
        case 'split':
          return `画面を分ける: ${state.display.split ? 'あり' : 'なし'}`;
      }
  }
}

export function render(state: AppState, context: RenderContext): string {
  return (state.page ? renderPage(state, state.page, context) : renderMenu(state, context)).join('\n');
}

/**
 * 画面を 2 つに分けたときの、小さい窓（[SUB_LINES] 行）。見るだけで、操作は大きい窓でする（長押しで入れ替える）。
 * - 長い文: 「最新を読む」なら一番新しい行、そうでなければ読んでいた位置から
 * - ページ: 見出しと、読んでいたページの初めの行
 * - メニュー: 見出しと、カーソルのある項目から
 */
export function renderSub(state: AppState, context: RenderContext): string {
  const other = state.other;
  if (!other) return '';
  const view: AppState = { ...state, stack: other.stack, page: other.page, notice: null };
  const body = SUB_LINES - 1;
  const page = view.page;
  if (page?.id === 'doc') {
    const doc = docOf(page, view);
    const last = Math.max(0, doc.lines.length - body);
    const top = page.follow ? last : Math.max(0, Math.min(last, page.index));
    const title = doc.ready ? doc.title : `${doc.title || '読む'}（読み込み中）`;
    // 中身の行は、大きい窓と同じ幅で折り返し済み
    return [truncate(title, LINE_UNITS), ...doc.lines.slice(top, top + body)].join('\n');
  }
  if (page) {
    const content = pageContent(page, view, context);
    const start = Math.max(0, page.index) * PAGE_BODY_LINES;
    return [content.title, ...content.body.slice(start, start + body)].map((line) => truncate(line, LINE_UNITS)).join('\n');
  }
  const frame = currentFrame(view);
  const entries = entriesOf(view);
  const start = Math.min(frame.cursor, Math.max(0, entries.length - body));
  const items = entries.slice(start, start + body).map((entry, offset) => `${start + offset === frame.cursor ? '>' : ' '} ${entryLabel(entry, view)}`);
  return [sourceTitle(frame.menu, view), ...items].map((line) => truncate(line, LINE_UNITS)).join('\n');
}

/**
 * 一番下の行に割り込んで出すもの: 案内 → Claude の承認待ち（残り時間つき）→ 道案内。
 * どの画面でも出す（記事を読んでいる間も、承認待ちに気づけるように）
 */
function urgentLine(state: AppState, now: number): string | null {
  if (state.notice) return truncate(state.notice, LINE_UNITS);
  const { first } = claudeAttention(state);
  if (first) {
    const pending = first.live?.pending;
    const what = pending?.kind === 'question' ? '質問' : '承認待ち';
    const left = pending?.expiresAt ? ` ${remainingText(pending.expiresAt, now)}` : '';
    return truncate(`Claude: ${what}${left}（${first.project || first.title}）`, LINE_UNITS);
  }
  const nav = state.notes.navigation;
  if (nav) return truncate(`ナビ: ${nav.title} ${nav.text}`, LINE_UNITS);
  return null;
}

/** メニューの一番下の行: 割り込み（[urgentLine]）がなければ、最後の操作 */
function bottomLine(state: AppState, now: number): string {
  return urgentLine(state, now) ?? (state.log[0] ? `最後: ${describeInput(state.log[0])}` : '');
}

function renderMenu(state: AppState, context: RenderContext): string[] {
  const frame = currentFrame(state);
  const entries = entriesOf(state);
  const header = sourceHeader(frame.menu, state);
  // 項目は、見出しと一番下の行を除いた分まで出す（1 画面の量の設定で変わる）
  const visible = Math.max(2, MAX_LINES - 2 - header.length);
  // 項目が多いときは、カーソルが見える範囲だけを出す
  const start = Math.min(Math.max(0, frame.cursor - visible + 1), Math.max(0, entries.length - visible));
  const auto = state.auto.enabled ? '　自動' : '';
  const title = sourceTitle(frame.menu, state);
  const lines = [`${truncate(title, LINE_UNITS - 16)}　ブリッジ ${BRIDGE_LABELS[context.bridge]}${auto}`];
  lines.push(...header.slice(0, MAX_LINES - 2 - Math.min(visible, entries.length)));
  entries.slice(start, start + visible).forEach((entry, offset) => {
    const mark = start + offset === frame.cursor ? '>' : ' ';
    lines.push(`${mark} ${entryLabel(entry, state)}`);
  });
  while (lines.length < MAX_LINES - 1) lines.push('');
  lines.push(bottomLine(state, context.now ?? Date.now()));
  return lines;
}

interface PageContent {
  title: string;
  body: string[];
}

function findNote(state: AppState, key: string | undefined): BridgeNote | undefined {
  return state.notes.messages.find((note) => note.key === key);
}

function pageContent(page: PageRef, state: AppState, context: RenderContext): PageContent {
  switch (page.id) {
    case 'doc': {
      const doc = docOf(page, state);
      return { title: doc.title, body: doc.lines };
    }
    case 'note': {
      const note = findNote(state, page.param);
      if (!note) return { title: '通知', body: ['（この通知はもうない）'] };
      return {
        title: `${APP_LABELS[note.app]} ${clock(note.postedAt)}`,
        body: wrapText(`${note.title}\n${note.text}`),
      };
    }
    case 'nav': {
      const nav = state.notes.navigation;
      if (!nav) {
        return {
          title: '道案内',
          body: ['ナビ中ではない', 'Google Maps でナビを始めると', 'ここに出る'],
        };
      }
      return { title: `道案内 ${clock(nav.postedAt)}`, body: wrapText(`${nav.title}\n${nav.text}`) };
    }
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
          '読む画面: 決定で次・戻るでメニュー',
          '何ページ目かは 送った直後だけ上に出る',
          '自動送りは 設定 で変える',
          'Watch: ピンチ=決定',
          'Watch: 手首の回転=戻る',
          'Watch: リューズ=上下',
          'Watch の右: 自動送り',
          'Watch の長押し: 話す',
          '話した指示はピンチで送る',
          'R1: タップ=決定',
          'R1: ダブルタップ=戻る',
          'R1: スワイプ=上下',
          'R1: 長押し=自動送り',
          '画面を分けたとき: 長押し=入れ替え',
        ],
      };
    case 'font':
      return {
        title: '文字の種類',
        body: ['ASCII: OK 0123 <>[]', 'かな: あいうえお アイウエオ', '漢字: 日本語 表示 眼鏡', '記号: ← → ▶ ・ ○ ×'],
      };
    case 'edge':
      return edgePage();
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
export function pageCount(page: PageRef, state: AppState): number {
  return pagesOf(pageContent(page, state, { bridge: 'connected' }).body.length);
}

/** 長い文（doc）の行の数（[reduce] が、どこまで進めるかを決めるのに使う） */
export function lineCount(page: PageRef, state: AppState): number {
  return page.id === 'doc' ? docOf(page, state).lines.length : 0;
}

/** 読む画面の見出し（何ページ目か）を、開いた・送ったあと一番上の行に出しておく時間 */
export const POSITION_MS = 3_000;

function renderPage(state: AppState, page: PageRef, context: RenderContext): string[] {
  const now = context.now ?? Date.now();
  const urgent = urgentLine(state, now);
  if (page.id === 'doc') return renderDoc(state, page, urgent, now - state.changedAt < POSITION_MS);
  const content = pageContent(page, state, context);
  const count = pagesOf(content.body.length);
  const index = ((page.index % count) + count) % count;
  const body = content.body.slice(index * PAGE_BODY_LINES, (index + 1) * PAGE_BODY_LINES);
  const title = count > 1 ? `${content.title}（${index + 1}/${count}）` : content.title;
  const lines = [truncate(title, LINE_UNITS), ...body];
  return urgent ? withUrgent(lines, urgent) : lines;
}

/**
 * 長い文: 画面の行をすべて中身に使い、見出しの行は置かない（本人の判断、2026-12-20）。
 * - 見出し（何ページ目か）は、開いた直後・送った直後の [POSITION_MS] だけ、一番上の行に重ねる。
 *   送ったあとの一番上の行は、前の画面の最後の行と同じなので、隠しても読み落とさない
 * - 短くて見出しと一緒に収まるときは、見出しを出したままにする（読み込み中もここ）
 * - 知らせ（承認待ちなど）は一番下の行に重ねる
 */
function renderDoc(state: AppState, page: PageRef, urgent: string | null, recent: boolean): string[] {
  // index は画面の一番上の行。はみ出した値は端に寄せる
  const doc = docOf(page, state);
  const lastTop = maxTop(doc.lines.length);
  const top = Math.max(0, Math.min(lastTop, page.index));
  const title = truncate(docPageTitle(doc, top), LINE_UNITS);
  if (doc.lines.length <= MAX_LINES - 1 - (urgent ? 1 : 0)) {
    const lines = [title, ...doc.lines];
    return urgent ? withUrgent(lines, urgent) : lines;
  }
  let body: string[];
  if (!urgent) body = doc.lines.slice(top, top + MAX_LINES);
  else {
    // 知らせで 1 行減る。途中の画面は最後の 1 行を隠す（次の画面の一番上に出るので、読み落とさない）。
    // 最後の画面は 1 行上へずらし、一番新しい行を残す
    const shown = MAX_LINES - 1;
    const from = top >= lastTop ? Math.max(0, doc.lines.length - shown) : top;
    body = doc.lines.slice(from, from + shown);
  }
  if (recent) body = [title, ...body.slice(1)];
  return urgent ? withUrgent(body, urgent) : body;
}

/** 知らせ（承認待ちなど）を一番下の行に出す。中身がその行まであれば、最後の 1 行と入れ替える */
function withUrgent(lines: string[], urgent: string): string[] {
  const kept = lines.slice(0, MAX_LINES - 1);
  while (kept.length < MAX_LINES - 1) kept.push('');
  return [...kept, urgent];
}
