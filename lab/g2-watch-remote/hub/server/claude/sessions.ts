import { open, readdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, win32 } from 'node:path';
import { ApiError } from '../http.ts';
import { collectTitleHints, parseLine, titleFrom, type Entry, type TitleHints, type ToolUse } from './transcript.ts';

/**
 * PC の Claude Code の会話の記録を読む（~/.claude/projects）。
 *
 * - 一覧: 新しく書き込まれた順。名前は、付けた名前 → 自動で付いた名前 → 最初の指示 の順に選ぶ
 * - 中身: 一度読んだところは覚えておき、2 回目からは書き足された分だけを読む（大きい記録でも速い）
 * - ツールの呼び出しは、最近のものだけ覚えておく（承認の中身を出すため）
 */

/** 一覧の 1 回分の件数 */
export const SESSION_PAGE_SIZE = 30;

/** 覚えておくツールの呼び出しの数（セッションごと） */
const TOOL_USES_KEPT = 30;

export interface SessionPage {
  sessions: SessionSummary[];
  /** 記録の全部の数 */
  total: number;
}

export interface SessionSummary {
  id: string;
  /** 作業フォルダの名前（例: inv） */
  project: string;
  title: string;
  updatedAt: number;
  sizeBytes: number;
}

const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** 名前を探すのに読む、先頭と末尾の大きさ */
const HEAD_BYTES = 128 * 1024;
const TAIL_BYTES = 256 * 1024;

export function claudeProjectsDir(): string {
  const base = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude');
  return join(base, 'projects');
}

export function checkSessionId(id: string): string {
  if (!SESSION_ID.test(id)) throw new ApiError(400, 'session');
  return id;
}

async function readRange(path: string, start: number, length: number): Promise<Buffer> {
  const handle = await open(path, 'r');
  try {
    const buffer = Buffer.alloc(length);
    const { bytesRead } = await handle.read(buffer, 0, length, start);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

/** バイト列を行に分ける。最後の行が途中で切れていれば、その分の長さも返す */
function splitLines(bytes: Buffer): { lines: string[]; rest: number } {
  const lastNewline = bytes.lastIndexOf(0x0a);
  if (lastNewline < 0) return { lines: [], rest: bytes.length };
  const lines = bytes.subarray(0, lastNewline).toString('utf8').split('\n').filter(Boolean);
  return { lines, rest: bytes.length - lastNewline - 1 };
}

interface CachedTranscript {
  path: string;
  /** ここまで読んだ（次はここから読む） */
  offset: number;
  entries: Entry[];
  /** 最近のツールの呼び出し（id → 中身。古いものから捨てる） */
  toolUses: Map<string, ToolUse>;
}

interface CachedSummary {
  size: number;
  mtimeMs: number;
  summary: SessionSummary;
}

export class ClaudeSessions {
  private readonly transcripts = new Map<string, CachedTranscript>();
  private readonly summaries = new Map<string, CachedSummary>();
  private readonly paths = new Map<string, string>();

  constructor(private readonly projectsDir: string = claudeProjectsDir()) {}

  /** すべての記録のファイル（サブエージェントの記録は除く） */
  private async files(): Promise<{ id: string; path: string; size: number; mtimeMs: number }[]> {
    let dirs: string[];
    try {
      dirs = await readdir(this.projectsDir);
    } catch {
      return [];
    }
    const found: { id: string; path: string; size: number; mtimeMs: number }[] = [];
    await Promise.all(
      dirs.map(async (dir) => {
        let names: string[];
        try {
          names = await readdir(join(this.projectsDir, dir));
        } catch {
          return;
        }
        await Promise.all(
          names
            .filter((name) => name.endsWith('.jsonl') && SESSION_ID.test(name.slice(0, -'.jsonl'.length)))
            .map(async (name) => {
              const path = join(this.projectsDir, dir, name);
              try {
                const info = await stat(path);
                found.push({ id: name.slice(0, -'.jsonl'.length), path, size: info.size, mtimeMs: info.mtimeMs });
              } catch {
                // 読んでいる間に消えた
              }
            }),
        );
      }),
    );
    for (const file of found) this.paths.set(file.id, file.path);
    return found;
  }

  private async summarize(file: { id: string; path: string; size: number; mtimeMs: number }): Promise<SessionSummary> {
    const cached = this.summaries.get(file.id);
    if (cached && cached.size === file.size && cached.mtimeMs === file.mtimeMs) return cached.summary;
    const hints: TitleHints = {};
    const head = await readRange(file.path, 0, Math.min(HEAD_BYTES, file.size));
    for (const line of splitLines(head).lines) collectTitleHints(line, hints);
    if (file.size > HEAD_BYTES) {
      const start = Math.max(HEAD_BYTES, file.size - TAIL_BYTES);
      const tail = await readRange(file.path, start, file.size - start);
      // 途中から読むので、最初の行（切れているかもしれない）は使わない
      const lines = splitLines(tail).lines.slice(1);
      const tailHints: TitleHints = {};
      for (const line of lines) collectTitleHints(line, tailHints);
      hints.customTitle = tailHints.customTitle ?? hints.customTitle;
      hints.aiTitle = tailHints.aiTitle ?? hints.aiTitle;
    }
    const summary: SessionSummary = {
      id: file.id,
      // 記録の cwd は Windows のパスのこともある（win32.basename は / と \ のどちらでも切る）
      project: hints.cwd ? win32.basename(hints.cwd) : '',
      title: titleFrom(hints),
      updatedAt: Math.round(file.mtimeMs),
      sizeBytes: file.size,
    };
    this.summaries.set(file.id, { size: file.size, mtimeMs: file.mtimeMs, summary });
    return summary;
  }

  async list(limit = SESSION_PAGE_SIZE): Promise<SessionSummary[]> {
    return (await this.page(0, limit)).sessions;
  }

  /** 一覧の一部（新しい順で offset 件目から）。古いセッションも、順にたどれる */
  async page(offset = 0, limit = SESSION_PAGE_SIZE): Promise<SessionPage> {
    const all = (await this.files()).sort((a, b) => b.mtimeMs - a.mtimeMs);
    const files = all.slice(offset, offset + limit);
    return { sessions: await Promise.all(files.map((file) => this.summarize(file))), total: all.length };
  }

  /** セッションの作業フォルダ（記録の最初の方にある cwd）。分からなければ null */
  async cwdOf(idParam: string): Promise<string | null> {
    const path = await this.pathOf(checkSessionId(idParam));
    const { size } = await stat(path);
    const hints: TitleHints = {};
    for (const line of splitLines(await readRange(path, 0, Math.min(HEAD_BYTES, size))).lines) collectTitleHints(line, hints);
    return hints.cwd ?? null;
  }

  private async pathOf(id: string): Promise<string> {
    const known = this.paths.get(id);
    if (known) return known;
    await this.files();
    const path = this.paths.get(id);
    if (!path) throw new ApiError(404, 'session');
    return path;
  }

  /** 会話の中身（読む文の並び）。書き足された分だけを読み足す */
  async entries(idParam: string): Promise<Entry[]> {
    const id = checkSessionId(idParam);
    const path = await this.pathOf(id);
    let size: number;
    try {
      size = (await stat(path)).size;
    } catch {
      this.paths.delete(id);
      throw new ApiError(404, 'session');
    }
    let cached = this.transcripts.get(id);
    if (!cached || cached.path !== path || size < cached.offset) {
      cached = { path, offset: 0, entries: [], toolUses: new Map() };
    }
    // 最近読んだものを後ろに置き直す（古いものから捨てる）
    this.transcripts.delete(id);
    this.transcripts.set(id, cached);
    if (size > cached.offset) {
      const bytes = await readRange(path, cached.offset, size - cached.offset);
      const { lines, rest } = splitLines(bytes);
      for (const line of lines) {
        const parsed = parseLine(line);
        cached.entries.push(...parsed.entries);
        for (const use of parsed.toolUses) {
          cached.toolUses.set(use.id, use);
          if (cached.toolUses.size > TOOL_USES_KEPT) {
            const oldest = cached.toolUses.keys().next().value;
            if (oldest !== undefined) cached.toolUses.delete(oldest);
          }
        }
      }
      cached.offset = size - rest;
    }
    // 大きい記録をいくつも覚えすぎない（最近読んだ 8 件まで）
    if (this.transcripts.size > 8) {
      const oldest = this.transcripts.keys().next().value;
      if (oldest !== undefined) this.transcripts.delete(oldest);
    }
    return cached.entries;
  }

  /** 最近のツールの呼び出し（承認待ちの中身）。見つからなければ null */
  async toolUse(idParam: string, toolUseId: string): Promise<ToolUse | null> {
    const id = checkSessionId(idParam);
    await this.entries(id);
    return this.transcripts.get(id)?.toolUses.get(toolUseId) ?? null;
  }
}
