// KeyValueStore を Valkey（Redis 互換）で実装する。
// クラウドでは ElastiCache for Valkey / Azure Managed Redis に置き換わる（接続文字列を変えるだけ）。
import { Valkey } from 'iovalkey';
import type { KeyValueStore } from './session.ts';

export class ValkeyStore implements KeyValueStore {
  #client: Valkey;

  constructor(url: string) {
    // rediss:// なら TLS で接続する（クラウドのマネージドサービスは TLS が既定）
    this.#client = new Valkey(url, { maxRetriesPerRequest: 2 });
  }

  async get(key: string) {
    return this.#client.get(key);
  }
  async set(key: string, value: string, ttlSeconds: number) {
    await this.#client.set(key, value, 'EX', ttlSeconds);
  }
  async take(key: string) {
    return this.#client.getdel(key);
  }
  async del(key: string) {
    await this.#client.del(key);
  }
  async expire(key: string, ttlSeconds: number) {
    await this.#client.expire(key, ttlSeconds);
  }
  async ping() {
    await this.#client.ping();
  }
  async close() {
    await this.#client.quit();
  }
}
