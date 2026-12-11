/**
 * Claude Code の会話の記録（~/.claude/projects/<フォルダ>/<セッション>.jsonl）を、G2 で読む形に縮める。
 *
 * 記録は 1 行 1 件の JSON。大きいもの（画像やツールの結果を含む）は 1 件で数十 MB になるので、
 * 読むのに要る文（指示・返事・ツールの呼び出しの 1 行の説明・エラー）だけを残す。
 * 考えている途中（thinking）・ツールの結果の中身・サブエージェントの記録は落とす。
 */

export type EntryKind = 'user' | 'assistant' | 'tool' | 'error' | 'note';

export interface Entry {
  kind: EntryKind;
  text: string;
  /** 記録された時刻（ミリ秒）。分からなければ null */
  at: number | null;
}

/**
 * 1 件の文の長さの上限（返事が長すぎるときは、ここで切る）。
 * 全角 20 字 × 5 行のページで 200 ページ分。さかのぼって読むのに困らない長さにしてある
 */
export const MAX_ENTRY_CHARS = 20_000;

/** 承認の中身（ツールに渡す値）の長さの上限 */
export const MAX_TOOL_INPUT_CHARS = 20_000;

/** ツールの呼び出し（承認の中身を出すのに使う） */
export interface ToolUse {
  id: string;
  name: string;
  input: Record<string, unknown>;
  at: number | null;
}

const MAX_TOOL_CHARS = 160;

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…（略）` : text;
}

/** パスの最後の 2 つ（例: `src/main.ts`）だけを出す */
function shortPath(value: unknown): string {
  if (typeof value !== 'string') return '';
  const parts = value.split(/[\\/]/).filter(Boolean);
  return parts.slice(-2).join('/');
}

function firstLine(value: unknown): string {
  return typeof value === 'string' ? (value.split('\n').find((line) => line.trim()) ?? '').trim() : '';
}

/** ツールの呼び出しを 1 行で説明する（例: `Bash: npm test`、`Edit: src/main.ts`） */
export function describeTool(name: string, input: Record<string, unknown>): string {
  let detail: string;
  switch (name) {
    case 'Bash':
    case 'PowerShell':
      detail = firstLine(input.command);
      break;
    case 'Read':
    case 'Write':
    case 'Edit':
    case 'MultiEdit':
    case 'NotebookEdit':
      detail = shortPath(input.file_path ?? input.notebook_path);
      break;
    case 'Grep':
    case 'Glob':
      detail = String(input.pattern ?? '');
      break;
    case 'WebFetch':
      detail = String(input.url ?? '');
      break;
    case 'WebSearch':
      detail = String(input.query ?? '');
      break;
    case 'Agent':
    case 'Task':
      detail = String(input.description ?? '');
      break;
    case 'TodoWrite':
      detail = 'TODO を更新';
      break;
    default: {
      const first = Object.values(input).find((value) => typeof value === 'string');
      detail = firstLine(first);
    }
  }
  return clip(detail ? `${name}: ${detail}` : name, MAX_TOOL_CHARS);
}

/**
 * 指示の文から、G2 で読むのに要らない部分を除く。
 * - `<system-reminder>` など、Claude Code が足した部分
 * - スラッシュコマンドは「/名前 引数」の形にする
 */
export function cleanPrompt(text: string): string {
  const command = /<command-name>([^<]*)<\/command-name>/.exec(text)?.[1];
  if (command) {
    const args = /<command-args>([^<]*)<\/command-args>/.exec(text)?.[1]?.trim();
    return args ? `${command.trim()} ${args}` : command.trim();
  }
  return text
    .replace(/<(system-reminder|local-command-stdout|local-command-stderr|local-command-caveat|bash-stdout|bash-stderr)>[\s\S]*?<\/\1>/g, '')
    .replace(/<bash-input>([\s\S]*?)<\/bash-input>/g, '! $1')
    .trim();
}

function timeOf(record: Record<string, unknown>): number | null {
  if (typeof record.timestamp !== 'string') return null;
  const ms = Date.parse(record.timestamp);
  return Number.isNaN(ms) ? null : ms;
}

type Block = Record<string, unknown>;

export interface ParsedLine {
  entries: Entry[];
  toolUses: ToolUse[];
}

const EMPTY: ParsedLine = { entries: [], toolUses: [] };

/** 記録の 1 行を、読む文の並びにする（読まない行は空） */
export function entriesFromLine(line: string): Entry[] {
  return parseLine(line).entries;
}

/** 記録の 1 行を、読む文の並びと、ツールの呼び出しにする */
export function parseLine(line: string): ParsedLine {
  let record: Record<string, unknown>;
  try {
    record = JSON.parse(line) as Record<string, unknown>;
  } catch {
    return EMPTY;
  }
  if (record.isSidechain === true) return EMPTY;
  const entries = entriesFromRecord(record);
  return { entries, toolUses: record.type === 'assistant' ? toolUsesFromRecord(record) : [] };
}

function toolUsesFromRecord(record: Record<string, unknown>): ToolUse[] {
  const content = (record.message as { content?: unknown } | undefined)?.content;
  if (!Array.isArray(content)) return [];
  const at = timeOf(record);
  return (content as Block[])
    .filter((block) => block.type === 'tool_use' && typeof block.id === 'string' && typeof block.name === 'string')
    .map((block) => ({
      id: block.id as string,
      name: block.name as string,
      input: (block.input ?? {}) as Record<string, unknown>,
      at,
    }));
}

function entriesFromRecord(record: Record<string, unknown>): Entry[] {
  const at = timeOf(record);

  if (record.type === 'system' && record.subtype === 'compact_boundary') {
    return [{ kind: 'note', text: '（ここで会話を要約して、続けた）', at }];
  }
  if (record.type !== 'user' && record.type !== 'assistant') return [];
  if (record.isMeta === true || record.isCompactSummary === true || record.isVisibleInTranscriptOnly === true) return [];

  const message = record.message as { content?: unknown } | undefined;
  const content = message?.content;

  if (record.type === 'user') {
    if (typeof content === 'string') {
      const text = cleanPrompt(content);
      return text ? [{ kind: 'user', text: clip(text, MAX_ENTRY_CHARS), at }] : [];
    }
    if (!Array.isArray(content)) return [];
    const entries: Entry[] = [];
    const texts: string[] = [];
    for (const block of content as Block[]) {
      if (block.type === 'text' && typeof block.text === 'string') texts.push(cleanPrompt(block.text));
      if (block.type === 'image') texts.push('（画像）');
      if (block.type === 'tool_result' && block.is_error === true) {
        const raw = Array.isArray(block.content)
          ? (block.content as Block[]).map((part) => (typeof part.text === 'string' ? part.text : '')).join('\n')
          : String(block.content ?? '');
        const reason = firstLine(raw.replace(/<\/?tool_use_error>/g, ''));
        if (reason) entries.push({ kind: 'error', text: clip(`エラー: ${reason}`, MAX_TOOL_CHARS), at });
      }
    }
    const text = texts.filter(Boolean).join('\n');
    if (text) entries.unshift({ kind: 'user', text: clip(text, MAX_ENTRY_CHARS), at });
    return entries;
  }

  // assistant: 1 行に 1 つのブロック（text・tool_use・thinking）が入っている
  if (!Array.isArray(content)) return [];
  const entries: Entry[] = [];
  for (const block of content as Block[]) {
    if (block.type === 'text' && typeof block.text === 'string' && block.text.trim()) {
      entries.push({ kind: 'assistant', text: clip(block.text.trim(), MAX_ENTRY_CHARS), at });
    }
    if (block.type === 'tool_use' && typeof block.name === 'string') {
      entries.push({ kind: 'tool', text: describeTool(block.name, (block.input ?? {}) as Record<string, unknown>), at });
    }
  }
  return entries;
}

/** 一覧に出す名前の候補（後から出てくるものほど新しい） */
export interface TitleHints {
  customTitle?: string;
  aiTitle?: string;
  firstPrompt?: string;
  cwd?: string;
}

/** 記録の 1 行から、名前と作業フォルダの手がかりを拾う */
export function collectTitleHints(line: string, hints: TitleHints): void {
  if (!line.includes('"type":"custom-title"') && !line.includes('"type":"ai-title"') && !line.includes('"type":"user"')) {
    return;
  }
  let record: Record<string, unknown>;
  try {
    record = JSON.parse(line) as Record<string, unknown>;
  } catch {
    return;
  }
  if (record.type === 'custom-title' && typeof record.customTitle === 'string') hints.customTitle = record.customTitle;
  if (record.type === 'ai-title' && typeof record.aiTitle === 'string') hints.aiTitle = record.aiTitle;
  if (record.type === 'user') {
    if (!hints.cwd && typeof record.cwd === 'string') hints.cwd = record.cwd;
    if (!hints.firstPrompt && record.isMeta !== true && record.isSidechain !== true) {
      const [entry] = entriesFromLine(line);
      if (entry?.kind === 'user') hints.firstPrompt = entry.text.split('\n')[0];
    }
  }
}

/** 文の各行の頭に印を付ける（差分の「- 」「+ 」） */
function prefixLines(text: unknown, mark: string): string[] {
  if (typeof text !== 'string' || text === '') return [];
  return text.split('\n').map((line) => `${mark}${line}`);
}

/**
 * 承認の中身を、G2 で読む文にする（Bash はコマンド全体、Edit は消す行と足す行）。
 * 1 行目は、何に対する操作か
 */
export function formatToolInput(name: string, input: Record<string, unknown>): string {
  const lines: string[] = [];
  const path = typeof (input.file_path ?? input.notebook_path) === 'string' ? String(input.file_path ?? input.notebook_path) : '';
  switch (name) {
    case 'Bash':
    case 'PowerShell':
      if (typeof input.description === 'string' && input.description) lines.push(`（${input.description}）`);
      lines.push(...prefixLines(input.command, ''));
      break;
    case 'Edit':
      lines.push(`ファイル: ${path}`);
      if (input.replace_all === true) lines.push('（同じ所をすべて置き換える）');
      lines.push(...prefixLines(input.old_string, '- '), ...prefixLines(input.new_string, '+ '));
      break;
    case 'MultiEdit': {
      lines.push(`ファイル: ${path}`);
      const edits = Array.isArray(input.edits) ? (input.edits as Record<string, unknown>[]) : [];
      edits.forEach((edit, index) => {
        lines.push(`── ${index + 1}/${edits.length}`, ...prefixLines(edit.old_string, '- '), ...prefixLines(edit.new_string, '+ '));
      });
      break;
    }
    case 'Write': {
      const content = typeof input.content === 'string' ? input.content : '';
      lines.push(`ファイル: ${path}（${content.split('\n').length} 行を書く）`, ...prefixLines(content, ''));
      break;
    }
    case 'NotebookEdit':
      lines.push(`ノートブック: ${path}`, ...prefixLines(input.new_source, '+ '));
      break;
    case 'WebFetch':
      lines.push(`URL: ${String(input.url ?? '')}`, ...prefixLines(input.prompt, ''));
      break;
    case 'WebSearch':
      lines.push(`検索: ${String(input.query ?? '')}`);
      break;
    default:
      lines.push(JSON.stringify(input, null, 2));
  }
  return clip(lines.join('\n'), MAX_TOOL_INPUT_CHARS);
}

export function titleFrom(hints: TitleHints): string {
  return (hints.customTitle || hints.aiTitle || hints.firstPrompt || '（名前なし）').slice(0, 80);
}
