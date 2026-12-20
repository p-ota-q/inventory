import { execFileSync } from 'node:child_process';

/** この PC の Tailscale の IPv4 のアドレス（Tailscale が動いていなければ null） */
export function tailscaleIp(): string | null {
  try {
    return execFileSync('tailscale', ['ip', '-4'], { timeout: 3_000, windowsHide: true }).toString().trim().split('\n')[0] || null;
  } catch {
    return null;
  }
}
