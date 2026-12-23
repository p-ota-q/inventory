import { execFileSync } from 'node:child_process';

/** この PC の Tailscale の IPv4 のアドレス（Tailscale が動いていなければ null） */
export function tailscaleIp(): string | null {
  try {
    return execFileSync('tailscale', ['ip', '-4'], { timeout: 3_000, windowsHide: true }).toString().trim().split('\n')[0] || null;
  } catch {
    return null;
  }
}

/**
 * この PC の Tailscale の HTTPS の名前（例: `pc.tailXXXX.ts.net`）。
 * 管理画面で HTTPS の証明書をオンにしていなければ（その名前の証明書を取れなければ）null。
 * 名前は人に見せない・リポジトリに書かない（ログにも出さない）
 */
export function tailscaleHttpsName(): string | null {
  try {
    const status = JSON.parse(execFileSync('tailscale', ['status', '--json'], { timeout: 5_000, windowsHide: true }).toString()) as {
      Self?: { DNSName?: string };
      CertDomains?: string[] | null;
    };
    const name = (status.Self?.DNSName ?? '').replace(/\.$/, '').toLowerCase();
    return name && (status.CertDomains ?? []).some((domain) => domain.toLowerCase() === name) ? name : null;
  } catch {
    return null;
  }
}
