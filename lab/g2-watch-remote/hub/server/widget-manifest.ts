import { WIDGET_FIELDS } from './widget.ts';

/**
 * Even Hub の Widget の 2 つのファイル（dist/widget/manifest.json と layout.json）を作る。
 *
 * manifest.json には、取りに行く先（この PC の Tailscale の HTTPS の名前）とウィジェットの合言葉が入るので、
 * リポジトリには置かず、組み立てるときに作る（vite-plugin.ts の g2Widget）。
 */

/** Even アプリが取りに来る間隔（秒。60 より短くはできない） */
export const WIDGET_INTERVAL_SECONDS = 60;

/** 1 行の高さ（文字は 20px、行の高さは 28px） */
const ROW_HEIGHT = 30;
/** 行と行の間隔 */
const ROW_STEP = 34;
const TOP = 6;

interface TextContainer {
  containerID: number;
  containerName: string;
  xPosition: number;
  yPosition: number;
  width: number;
  height: number;
  content: string;
}

interface WidgetView {
  containerTotalNum: number;
  textObject: TextContainer[];
  imageObject: never[];
}

/** 1 つの形（小さい形 352×288・広げた形 576×288）に、行を上から並べる */
function view(x: number, width: number): WidgetView {
  const textObject = WIDGET_FIELDS.map((name, index) => ({
    containerID: index + 1,
    containerName: name,
    xPosition: x,
    yPosition: TOP + index * ROW_STEP,
    width,
    height: ROW_HEIGHT,
    // 最初の中身は 32 バイトまで。取りに行くまでは defaultData が出る
    content: '',
  }));
  return { containerTotalNum: textObject.length, textObject, imageObject: [] };
}

export function widgetLayout(): { card: WidgetView; expanded: WidgetView } {
  return { card: view(8, 336), expanded: view(12, 552) };
}

/** 取りに行く先の URL（`baseUrl` は `https://名前`。合言葉は `?w=` で渡す） */
function endpoint(baseUrl: string, path: string, token: string): string {
  return `${baseUrl.replace(/\/+$/, '')}${path}?w=${encodeURIComponent(token)}`;
}

export function widgetManifest(baseUrl: string, token: string): Record<string, unknown> {
  const dataUrl = endpoint(baseUrl, '/widget', token);
  return {
    layout: 'layout.json',
    config: {},
    // 古い検査に合わせた、同じ意味の欄
    interval: { seconds: WIDGET_INTERVAL_SECONDS },
    data: {
      interval: WIDGET_INTERVAL_SECONDS,
      endpoint: dataUrl,
      request: { method: 'GET', url: dataUrl },
      responseMap: Object.fromEntries(WIDGET_FIELDS.map((field) => [field, `$.${field}`])),
    },
    defaultData: {
      config: {},
      response: Object.fromEntries(WIDGET_FIELDS.map((field) => [field, field === 'head' ? 'Claude Code' : field === 'counts' ? '読み込み中' : ''])),
    },
    bindings: Object.fromEntries(WIDGET_FIELDS.map((field) => [field, { from: `data.${field}` }])),
    notify: { interval: WIDGET_INTERVAL_SECONDS, endpoint: endpoint(baseUrl, '/notify', token) },
  };
}

/** dist に置くファイル（名前 → 中身） */
export function widgetFiles(baseUrl: string, token: string): Record<string, string> {
  return {
    'widget/manifest.json': `${JSON.stringify(widgetManifest(baseUrl, token), null, 2)}\n`,
    'widget/layout.json': `${JSON.stringify(widgetLayout(), null, 2)}\n`,
  };
}
