import { BRIDGE_BASE_URL } from './bridge-client';

/**
 * Watch で話した、Claude Code への指示を、スマホのブリッジから受け取る。
 *
 * 指示は個人の内容なので、ブリッジは合言葉（通知と同じもの）がないと答えない。
 * ブリッジは、渡した文を消す（同じ指示を 2 回確かめさせない）。
 */

/**
 * 指示の字数の上限。PC 側の API（server/api.ts の PROMPT_MAX_CHARS）と、
 * Watch・ブリッジ（android/protocol の RemoteProtocol.PROMPT_MAX_CHARS）と同じにする
 */
export const PROMPT_MAX_CHARS = 2_000;

export interface Dictation {
  seq: number;
  text: string;
  /** Watch の時計での送信時刻（ミリ秒） */
  sentAt: number | null;
  /** ブリッジが受け取った時刻（スマホの時計、ミリ秒） */
  receivedAt: number;
}

/** ブリッジの答えを確かめて読む。形が違えば null */
export function parseDictations(json: unknown): Dictation[] | null {
  if (typeof json !== 'object' || json === null) return null;
  const { items } = json as { items?: unknown };
  if (!Array.isArray(items)) return null;
  const parsed: Dictation[] = [];
  for (const raw of items) {
    const d = raw as Partial<Record<keyof Dictation, unknown>>;
    if (typeof d.seq !== 'number' || typeof d.text !== 'string' || typeof d.receivedAt !== 'number') return null;
    if (d.sentAt !== null && typeof d.sentAt !== 'number') return null;
    parsed.push({ seq: d.seq, text: d.text, sentAt: d.sentAt as number | null, receivedAt: d.receivedAt });
  }
  return parsed;
}

/** 受け取れなかったときの理由（通知と同じ: 合言葉がない・違う・ブリッジにつながらない） */
export type DictationResult = { status: 'ok'; items: Dictation[] } | { status: 'no-token' | 'bad-token' | 'offline' };

export const DICTATION_ERRORS: Record<Exclude<DictationResult['status'], 'ok'>, string> = {
  'no-token': '話した指示: 合言葉を入れる（スマホ）',
  'bad-token': '話した指示: 合言葉が違う（スマホ）',
  offline: '話した指示: ブリッジから読めない',
};

/** ブリッジにたまっている、話した文を受け取る（古い順） */
export async function takeDictations(
  token: string | null,
  options: { baseUrl?: string; fetchFn?: typeof fetch } = {},
): Promise<DictationResult> {
  if (!token) return { status: 'no-token' };
  const fetchFn = options.fetchFn ?? ((input, init) => fetch(input, init));
  try {
    const response = await fetchFn(`${options.baseUrl ?? BRIDGE_BASE_URL}/dictation?token=${encodeURIComponent(token)}`, {
      cache: 'no-store',
    });
    if (response.status === 401) return { status: 'bad-token' };
    if (!response.ok) return { status: 'offline' };
    const items = parseDictations(await response.json());
    return items ? { status: 'ok', items } : { status: 'offline' };
  } catch {
    return { status: 'offline' };
  }
}
