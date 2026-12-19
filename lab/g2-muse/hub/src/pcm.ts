/**
 * Even Hub の audioEvent.audioPcm を、送れるバイト列にそろえる。
 *
 * SDK の型は Uint8Array だが、型定義のコメントにあるとおり、
 * Even アプリ（Flutter）から JSON を通ると number[] や base64 の文字列で届くことがある。
 */
export function toPcmBytes(raw: unknown): Uint8Array<ArrayBuffer> | null {
  // 0.1 秒で 3.2 KB ほどなので、写して ArrayBuffer にそろえる（WebSocket.send に渡せる型にする）
  if (raw instanceof Uint8Array) return raw.length > 0 ? new Uint8Array(raw) : null;
  if (raw instanceof ArrayBuffer) return raw.byteLength > 0 ? new Uint8Array(raw) : null;
  if (Array.isArray(raw)) {
    if (raw.length === 0 || !raw.every((value) => Number.isInteger(value) && value >= 0 && value <= 255)) return null;
    return Uint8Array.from(raw as number[]);
  }
  if (typeof raw === 'string' && raw.length > 0) {
    try {
      const binary = atob(raw);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      return bytes;
    } catch {
      return null;
    }
  }
  return null;
}
