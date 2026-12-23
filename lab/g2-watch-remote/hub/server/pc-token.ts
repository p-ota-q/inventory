import { randomInt } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

/**
 * PC 側の API の合言葉。はじめて使うときに作り、~/.g2remote/pc-token に保存する（リポジトリには入れない）。
 * 環境変数 G2_PC_TOKEN で上書きできる。
 *
 * G2 のダッシュボードのウィジェット用には、読むだけの別の合言葉を ~/.g2remote/widget-token に置く
 * （Even Hub に上げるパッケージに入るので、PC 側の API の合言葉とは分ける）。環境変数 G2_WIDGET_TOKEN で上書きできる。
 */

const TOKEN_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789';
const TOKEN_LENGTH = 16;

export function pcTokenPath(): string {
  return join(homedir(), '.g2remote', 'pc-token');
}

export function widgetTokenPath(): string {
  return join(homedir(), '.g2remote', 'widget-token');
}

export function loadOrCreatePcToken(path = pcTokenPath()): string {
  return loadOrCreateToken(path, process.env.G2_PC_TOKEN);
}

export function loadOrCreateWidgetToken(path = widgetTokenPath()): string {
  return loadOrCreateToken(path, process.env.G2_WIDGET_TOKEN);
}

function loadOrCreateToken(path: string, override: string | undefined): string {
  if (override) return override;
  try {
    const saved = readFileSync(path, 'utf8').trim();
    if (saved) return saved;
  } catch {
    // まだない
  }
  const token = Array.from({ length: TOKEN_LENGTH }, () => TOKEN_CHARS[randomInt(TOKEN_CHARS.length)]).join('');
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${token}\n`, { encoding: 'utf8', mode: 0o600 });
  return token;
}
