/**
 * つなぎ先と合言葉。
 *
 * - つなぎ先: ビルドのときに VITE_RELAY_URL で決める（app.json の network の whitelist と同じオリジンにする）。
 *   開発サーバーで動かすときだけ、URL の ?relay= で上書きできる
 * - 合言葉: スマホ側の画面で 1 回入れ、WebView の localStorage に置く。
 *   Meta のキーではない（キーは中継サーバーにだけある）
 */

const TOKEN_KEY = 'g2muse.token';

export function relayUrl(search: string = location.search): string | null {
  if (import.meta.env.DEV) {
    const fromQuery = new URLSearchParams(search).get('relay');
    if (fromQuery) return fromQuery;
  }
  const fromBuild = import.meta.env.VITE_RELAY_URL as string | undefined;
  return fromBuild || null;
}

/**
 * 開発サーバーで動かすときだけ、URL の ?token= で合言葉を渡せる（シミュレーターや QR で開くとき用）。
 * URL は記録に残りやすいので、ビルドしたもの（.ehpk）では読まない。
 */
export function takeTokenFromQuery(search: string = location.search): void {
  if (!import.meta.env.DEV) return;
  const token = new URLSearchParams(search).get('token');
  if (token) saveToken(token);
}

export function loadToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token.trim());
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}
