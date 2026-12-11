import { randomInt } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

/**
 * PC 側の API の合言葉。はじめて使うときに作り、~/.g2remote/pc-token に保存する（リポジトリには入れない）。
 * 環境変数 G2_PC_TOKEN で上書きできる。
 */

const TOKEN_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789';
const TOKEN_LENGTH = 16;

export function pcTokenPath(): string {
  return join(homedir(), '.g2remote', 'pc-token');
}

export function loadOrCreatePcToken(path = pcTokenPath()): string {
  if (process.env.G2_PC_TOKEN) return process.env.G2_PC_TOKEN;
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
