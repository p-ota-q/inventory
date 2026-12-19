import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * 端末の合言葉。サーバーにはハッシュ（SHA-256）だけを置き、合言葉そのものは置かない。
 *
 * いまは自分の端末だけで使う前提の、いちばん簡単な形。
 * 公開するときは、ユーザーのサインイン（OAuth など）で発行する短命のトークンに置きかえる（docs/design.md）。
 */
export interface DeviceToken {
  /** ログに出す名前（例: pixel9a） */
  label: string;
  /** 合言葉の SHA-256（16 進） */
  sha256: Buffer;
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

/** 「名前:ハッシュ」をカンマで並べた設定を読む */
export function parseDeviceTokens(value: string | undefined): DeviceToken[] {
  if (!value) return [];
  const tokens: DeviceToken[] = [];
  for (const entry of value.split(',')) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const [label, hex] = trimmed.split(':');
    if (!label || !hex || !/^[0-9a-f]{64}$/i.test(hex)) {
      throw new Error(`DEVICE_TOKENS の形が違います（名前:64 桁の 16 進）: ${label ?? ''}`);
    }
    tokens.push({ label, sha256: Buffer.from(hex, 'hex') });
  }
  return tokens;
}

/** 合言葉に合う端末の名前。合わなければ null */
export function findDevice(tokens: readonly DeviceToken[], token: string): string | null {
  const digest = Buffer.from(hashToken(token), 'hex');
  let found: string | null = null;
  // 早く抜けると、何番目で合ったかが時間でわかるので、全部と比べる
  for (const device of tokens) {
    if (timingSafeEqual(device.sha256, digest) && found === null) found = device.label;
  }
  return found;
}
