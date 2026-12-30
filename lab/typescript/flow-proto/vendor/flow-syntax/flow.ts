// 画面の流れ（どの画面から、どのボタンで、どの画面へ）の型と、文字との行き来。
// figma-flow-sketch（Figma のプラグイン）と flow-proto（1 ファイルのプロトタイプ）の両方が、この 1 つを使う。
// 書き方の説明は docs/format.md。どこにも依存しない純粋な関数だけを置く（Figma の中・Node・ブラウザーのどこでも動くように）。
/** つながりの種類。navigate: 画面を移る、overlay: 上に重ねて開く、back: 前の画面に戻る */
export type LinkKind = 'navigate' | 'overlay' | 'back';

export interface FlowScreen {
  /** 文字の中で画面を指す名前（flowchart の `id[ラベル]` なら id） */
  key: string;
  /** 画面（フレーム）の名前 */
  name: string;
  /** 書き出しのとき、元の Figma のノードの ID */
  figmaId?: string;
}

export interface FlowLink {
  from: string;
  /** back のときは null */
  to: string | null;
  /** ボタンの文言。空なら作るときに決める */
  label: string;
  kind: LinkKind;
  /** 書き出しのとき、Figma のきっかけの種類（ON_CLICK など） */
  trigger?: string;
}

export interface Flow {
  screens: FlowScreen[];
  links: FlowLink[];
  /** プロトタイプの開始点にする画面の key */
  starts: string[];
}

export interface ParseIssue {
  line: number;
  message: string;
}

export interface ParseResult {
  flow: Flow;
  issues: ParseIssue[];
}

const START_TOKEN = '[*]';
const BACK_TOKENS = new Set(['[back]', '[戻る]']);

// 矢印のない行のうち、読み飛ばすもの（Mermaid の見出しや見た目の指定）
const IGNORED_LINE = /^(flowchart|graph|stateDiagram(-v2)?|direction|classDef|class|style|linkStyle|click|note|end|subgraph)\b/;

// 矢印。`-.->`（点線）は overlay、`-->`・`==>` は navigate
const ARROW = /(-\.+->|-{2,}>|={2,}>)/y;

type Endpoint =
  | { type: 'start' }
  | { type: 'back' }
  | { type: 'screen'; key: string; name: string | null };

/** `.flow.md` の流れのコードブロックの始まり（` ```flow `）。前後の空白を除いた行に当てる */
export const FLOW_FENCE = /^```\s*flow\s*$/;

const FENCE = /^```/;

export interface FlowSource {
  /** 流れの文字 */
  text: string;
  /** 元の文字での、流れの 1 行目の前の行の番号（コードブロックの始まりの行。そのままの文字なら 0） */
  lineOffset: number;
  /** `.flow.md` の流れのコードブロックから取り出したか */
  fenced: boolean;
}

/**
 * 流れの文字を取り出す。
 * `.flow.md`（流れのコードブロックを含む Markdown）なら、最初の流れのコードブロックの中身だけを返す。
 * そうでなければ、渡された文字をそのまま返す。
 */
export function flowSource(text: string): FlowSource {
  const lines = text.split(/\r?\n/);
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!FENCE.test(line)) {
      i++;
      continue;
    }
    const start = i;
    const body: string[] = [];
    i++;
    while (i < lines.length && !FENCE.test(lines[i].trim())) {
      body.push(lines[i]);
      i++;
    }
    i++; // 閉じの ```
    if (FLOW_FENCE.test(line)) {
      return { text: body.join('\n'), lineOffset: start + 1, fenced: true };
    }
  }
  return { text, lineOffset: 0, fenced: false };
}

/**
 * 流れの文字か `.flow.md` を読む。
 * `.flow.md` なら流れのコードブロックだけを読み、issues の行の番号は元の文字での番号にする。
 */
export function parseFlowSource(text: string): ParseResult & { fenced: boolean } {
  const source = flowSource(text);
  const result = parseFlow(source.text);
  return {
    flow: result.flow,
    issues: result.issues.map((issue) => ({ ...issue, line: issue.line + source.lineOffset })),
    fenced: source.fenced,
  };
}

/**
 * 流れの文字を読む。
 * 読めない行は issues に入れて、読める行だけで流れを作る。
 */
export function parseFlow(text: string): ParseResult {
  const screens: FlowScreen[] = [];
  const byKey = new Map<string, FlowScreen>();
  const links: FlowLink[] = [];
  const starts: string[] = [];
  const issues: ParseIssue[] = [];

  const touch = (key: string, name: string | null): void => {
    const found = byKey.get(key);
    if (found) {
      if (name !== null) {
        found.name = name;
      }
      return;
    }
    const screen: FlowScreen = { key, name: name ?? key };
    byKey.set(key, screen);
    screens.push(screen);
  };

  const lines = text.split(/\r?\n/);
  lines.forEach((raw, index) => {
    const lineNo = index + 1;
    const line = raw.trim();
    if (line === '' || line.startsWith('%%')) {
      return;
    }

    const parts = splitByArrows(line);
    if (parts.arrows.length === 0) {
      if (IGNORED_LINE.test(line)) {
        return;
      }
      if (!line.startsWith('"') && /--|==|-\./.test(line)) {
        issues.push({ line: lineNo, message: `矢印として読めません（\`-->\` か \`-.->\` を使ってください）: ${line}` });
        return;
      }
      // 矢印のない行は、画面だけを書いたものとして読む
      const ep = parseEndpoint(line);
      if (ep === null || ep.type !== 'screen') {
        issues.push({ line: lineNo, message: `画面の名前として読めません: ${line}` });
        return;
      }
      touch(ep.key, ep.name);
      return;
    }

    let prev: Endpoint | null = null;
    const lastIndex = parts.segments.length - 1;
    for (let i = 0; i < parts.segments.length; i++) {
      let segment = parts.segments[i].trim();
      let label = '';
      if (i > 0) {
        // `-->|文言| 画面`（flowchart の書き方）
        const pipe = /^\|([^|]*)\|\s*/.exec(segment);
        if (pipe) {
          label = pipe[1].trim();
          segment = segment.slice(pipe[0].length);
        }
      }
      if (i === lastIndex) {
        // 最後のかたまりの `: 文言`（stateDiagram の書き方）は、最後のつながりの文言にする
        const tail = splitTailLabel(segment);
        segment = tail.body;
        if (tail.label !== '') {
          label = tail.label;
        }
      }
      const ep = parseEndpoint(segment);
      if (ep === null) {
        issues.push({ line: lineNo, message: `矢印の${i === 0 ? '前' : '後'}に画面の名前がありません` });
        return;
      }
      if (ep.type === 'screen') {
        touch(ep.key, ep.name);
      }
      if (i > 0 && prev !== null) {
        const issue = addLink(prev, ep, parts.arrows[i - 1], label, links, starts);
        if (issue !== null) {
          issues.push({ line: lineNo, message: issue });
        }
      }
      prev = ep;
    }
  });

  return { flow: { screens, links, starts }, issues };
}

function addLink(
  from: Endpoint,
  to: Endpoint,
  arrow: string,
  label: string,
  links: FlowLink[],
  starts: string[],
): string | null {
  if (from.type === 'start') {
    if (to.type !== 'screen') {
      return '開始（[*]）の行き先は画面にしてください';
    }
    if (!starts.includes(to.key)) {
      starts.push(to.key);
    }
    return null;
  }
  if (from.type === 'back') {
    return '「戻る」（[back]）は矢印の後にだけ書けます';
  }
  if (to.type === 'start') {
    // `画面 --> [*]`（終わり）は Figma では表せないので読み飛ばす
    return null;
  }
  if (to.type === 'back') {
    links.push({ from: from.key, to: null, label, kind: 'back' });
    return null;
  }
  const kind: LinkKind = arrow.startsWith('-.') ? 'overlay' : 'navigate';
  links.push({ from: from.key, to: to.key, label, kind });
  return null;
}

/** 引用符とかっこの外にある矢印で区切る */
function splitByArrows(line: string): { segments: string[]; arrows: string[] } {
  const segments: string[] = [];
  const arrows: string[] = [];
  let depth = 0;
  let quoted = false;
  let start = 0;
  let i = 0;
  while (i < line.length) {
    const ch = line[i];
    if (quoted) {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === '"') {
        quoted = false;
      }
      i++;
      continue;
    }
    if (ch === '"') {
      quoted = true;
    } else if (ch === '[' || ch === '(' || ch === '{') {
      depth++;
    } else if (ch === ']' || ch === ')' || ch === '}') {
      depth = Math.max(0, depth - 1);
    } else if (depth === 0) {
      ARROW.lastIndex = i;
      const m = ARROW.exec(line);
      if (m !== null && m.index === i) {
        segments.push(line.slice(start, i));
        arrows.push(m[0]);
        i += m[0].length;
        start = i;
        continue;
      }
    }
    i++;
  }
  segments.push(line.slice(start));
  return { segments, arrows };
}

/** `画面: 文言` を分ける。引用符とかっこの中のコロンは区切りにしない */
function splitTailLabel(segment: string): { body: string; label: string } {
  let depth = 0;
  let quoted = false;
  for (let i = 0; i < segment.length; i++) {
    const ch = segment[i];
    if (quoted) {
      if (ch === '\\') {
        i++;
      } else if (ch === '"') {
        quoted = false;
      }
      continue;
    }
    if (ch === '"') {
      quoted = true;
    } else if (ch === '[' || ch === '(' || ch === '{') {
      depth++;
    } else if (ch === ']' || ch === ')' || ch === '}') {
      depth = Math.max(0, depth - 1);
    } else if (depth === 0 && (ch === ':' || ch === '：')) {
      return { body: segment.slice(0, i), label: segment.slice(i + 1).trim() };
    }
  }
  return { body: segment, label: '' };
}

function parseEndpoint(raw: string): Endpoint | null {
  const text = raw.trim();
  if (text === '') {
    return null;
  }
  if (text === START_TOKEN) {
    return { type: 'start' };
  }
  if (BACK_TOKENS.has(text.toLowerCase())) {
    return { type: 'back' };
  }
  if (text.startsWith('"')) {
    const name = unquote(text);
    return name === null || name === '' ? null : { type: 'screen', key: name, name };
  }
  // flowchart の `id[ラベル]`・`id(ラベル)`・`id{ラベル}`・`id(["ラベル"])` など
  const shaped = /^([^\s[\](){}"]+)\s*([[({].*[\])}])$/.exec(text);
  if (shaped) {
    const inner = shaped[2].replace(/^[[({]+/, '').replace(/[\])}]+$/, '').trim();
    const name = inner.startsWith('"') ? unquote(inner) : inner;
    return { type: 'screen', key: shaped[1], name: name === null || name === '' ? shaped[1] : name };
  }
  return { type: 'screen', key: text, name: null };
}

function unquote(text: string): string | null {
  if (!text.startsWith('"') || !text.endsWith('"') || text.length < 2) {
    return null;
  }
  return text.slice(1, -1).replace(/\\(.)/g, '$1').trim();
}

/** 作るときのボタンの文言（空なら決まった言い方にする） */
export function displayLabel(link: FlowLink, flow: Flow): string {
  if (link.label !== '') {
    return link.label;
  }
  if (link.kind === 'back') {
    return '戻る';
  }
  const target = flow.screens.find((s) => s.key === link.to);
  return `${target?.name ?? link.to ?? ''}へ`;
}

// ---- 文字に書き出す ----

const NEEDS_QUOTE = /[\s:：|"[\](){}%]|--|-\.|==/;

function formatName(name: string): string {
  if (
    name === '' ||
    NEEDS_QUOTE.test(name) ||
    IGNORED_LINE.test(name) ||
    name === START_TOKEN ||
    BACK_TOKENS.has(name.toLowerCase())
  ) {
    return `"${name.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
  }
  return name;
}

/** key と名前が違う画面（flowchart の `id[ラベル]`）は、`id["名前"]` の形で書く */
function formatScreen(screen: FlowScreen | undefined, fallback: string): string {
  if (screen === undefined) {
    return formatName(fallback);
  }
  if (screen.key === screen.name || !/^[^\s[\](){}"|:：%]+$/.test(screen.key) || /--|-\.|==/.test(screen.key)) {
    return formatName(screen.name);
  }
  return `${screen.key}["${screen.name.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`;
}

function oneLine(text: string): string {
  return text.replace(/\s*\r?\n\s*/g, ' ').trim();
}

/**
 * 流れの文字で書き出す。parseFlow で読み戻せる（flow-proto の流れのコードブロックにもそのまま入る）。
 * 画面は名前で書く（key は使わない）。
 */
export function toFlowText(flow: Flow): string {
  const byKey = new Map(flow.screens.map((s) => [s.key, s] as const));
  const out: string[] = ['%% figma-flow-sketch'];
  for (const key of flow.starts) {
    out.push(`[*] --> ${formatScreen(byKey.get(key), key)}`);
  }
  const linked = new Set<string>(flow.starts);
  for (const link of flow.links) {
    const from = formatScreen(byKey.get(link.from), link.from);
    const arrow = link.kind === 'overlay' ? '-.->' : '-->';
    const to = link.kind === 'back' ? '[back]' : formatScreen(byKey.get(link.to ?? ''), link.to ?? '');
    const label = oneLine(link.label);
    out.push(label === '' ? `${from} ${arrow} ${to}` : `${from} ${arrow} ${to}: ${label}`);
    linked.add(link.from);
    if (link.to !== null) {
      linked.add(link.to);
    }
  }
  // つながりのない画面も残す
  for (const screen of flow.screens) {
    if (!linked.has(screen.key)) {
      out.push(formatScreen(screen, screen.key));
    }
  }
  return `${out.join('\n')}\n`;
}

function mermaidText(text: string): string {
  return oneLine(text).replace(/"/g, '#quot;');
}

/**
 * Mermaid の flowchart で書き出す（GitHub などで図にする用）。
 * 開始は「開始」、戻るは「前の画面」という丸い印で表すので、読み戻すと形が変わる。
 */
export function toMermaid(flow: Flow): string {
  const ids = new Map(flow.screens.map((s, i) => [s.key, `s${i + 1}`] as const));
  const out: string[] = ['flowchart LR'];
  for (const screen of flow.screens) {
    out.push(`  ${ids.get(screen.key)}["${mermaidText(screen.name)}"]`);
  }
  if (flow.starts.length > 0) {
    out.push('  start(("開始"))');
    for (const key of flow.starts) {
      out.push(`  start --> ${ids.get(key)}`);
    }
  }
  if (flow.links.some((l) => l.kind === 'back')) {
    out.push('  back(("前の画面"))');
  }
  for (const link of flow.links) {
    const from = ids.get(link.from);
    const to = link.kind === 'back' ? 'back' : ids.get(link.to ?? '');
    if (from === undefined || to === undefined) {
      continue;
    }
    const arrow = link.kind === 'navigate' ? '-->' : '-.->';
    const label = mermaidText(link.label);
    out.push(label === '' ? `  ${from} ${arrow} ${to}` : `  ${from} ${arrow}|"${label}"| ${to}`);
  }
  return `${out.join('\n')}\n`;
}

/** JSON で書き出す（Claude Code やテストのシナリオ作りに渡す用） */
export function toJson(flow: Flow): string {
  const nameOf = new Map(flow.screens.map((s) => [s.key, s.name] as const));
  const data = {
    format: 'figma-flow-sketch',
    version: 1,
    screens: flow.screens.map((s) => ({ name: s.name, ...(s.figmaId ? { figmaId: s.figmaId } : {}) })),
    starts: flow.starts.map((k) => nameOf.get(k) ?? k),
    links: flow.links.map((l) => ({
      from: nameOf.get(l.from) ?? l.from,
      to: l.to === null ? null : nameOf.get(l.to) ?? l.to,
      label: l.label,
      kind: l.kind,
      ...(l.trigger ? { trigger: l.trigger } : {}),
    })),
  };
  return `${JSON.stringify(data, null, 2)}\n`;
}
