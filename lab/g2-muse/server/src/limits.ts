/**
 * 端末ごとの使用量の上限。キーが漏れていなくても、端末の合言葉が漏れれば料金が増えるため。
 *
 * - 1 日（UTC）の問いかけの回数
 * - 同時につなげるのは 1 本（新しくつないだら、古いほうを閉じる。WebView の読み込み直し用）
 *
 * いまはメモリに持つ。サーバーを複数台にするときは、Redis などに移す。
 */
export class TurnLimiter {
  private readonly used = new Map<string, { day: string; count: number }>();

  constructor(
    private readonly maxPerDay: number,
    private readonly now: () => number = Date.now,
  ) {}

  private today(): string {
    return new Date(this.now()).toISOString().slice(0, 10);
  }

  remaining(device: string): number {
    const entry = this.used.get(device);
    if (!entry || entry.day !== this.today()) return this.maxPerDay;
    return Math.max(0, this.maxPerDay - entry.count);
  }

  /** 1 回使う。上限を超えていれば false */
  take(device: string): boolean {
    const day = this.today();
    const entry = this.used.get(device);
    const count = entry && entry.day === day ? entry.count : 0;
    if (count >= this.maxPerDay) return false;
    this.used.set(device, { day, count: count + 1 });
    return true;
  }
}
