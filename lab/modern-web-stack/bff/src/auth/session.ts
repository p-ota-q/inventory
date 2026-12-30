// サーバー側のセッション。トークンはブラウザに渡さず、ここ（Valkey）に暗号化して置く。
// ブラウザが持つのは、推測できないセッション ID を入れた HttpOnly クッキーだけ。
import { webcrypto } from 'node:crypto';

const { subtle } = webcrypto;
const enc = new TextEncoder();
const dec = new TextDecoder();

/** Valkey（Redis 互換）の、ここで使う操作だけ。テストではメモリーで代える。 */
export interface KeyValueStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  /** 読んで、同時に消す（1 回しか使えない値に使う） */
  take(key: string): Promise<string | null>;
  del(key: string): Promise<void>;
  expire(key: string, ttlSeconds: number): Promise<void>;
  ping(): Promise<void>;
}

export type SessionData = {
  sub: string;
  displayName: string;
  email?: string | undefined;
  roles: string[];
  accessToken: string;
  /** アクセストークンの期限（ミリ秒） */
  accessTokenExpiresAt: number;
  refreshToken?: string | undefined;
  idToken?: string | undefined;
  createdAt: number;
  /** これを過ぎたら、操作があってもログインし直し */
  absoluteExpiresAt: number;
};

/** ログインの途中（IdP へ送ってから戻ってくるまで）の情報 */
export type LoginTransaction = {
  state: string;
  nonce: string;
  codeVerifier: string;
  returnTo: string;
};

const LOGIN_TTL_SECONDS = 600;

function base64url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64url');
}

export function randomId(): string {
  return base64url(webcrypto.getRandomValues(new Uint8Array(32)));
}

async function sha256(s: string): Promise<string> {
  const digest = await subtle.digest('SHA-256', enc.encode(s));
  return Buffer.from(digest).toString('hex');
}

export class SessionManager {
  #key: Promise<webcrypto.CryptoKey>;
  readonly store: KeyValueStore;
  readonly idleSeconds: number;
  readonly absoluteSeconds: number;

  constructor(store: KeyValueStore, secret: string, idleSeconds: number, absoluteSeconds: number) {
    this.store = store;
    this.idleSeconds = idleSeconds;
    this.absoluteSeconds = absoluteSeconds;
    // 鍵の元（文字列）から、AES-GCM の鍵を HKDF で作る
    this.#key = subtle
      .importKey('raw', enc.encode(secret), 'HKDF', false, ['deriveKey'])
      .then((base) =>
        subtle.deriveKey(
          {
            name: 'HKDF',
            hash: 'SHA-256',
            salt: enc.encode('taskboard-bff'),
            info: enc.encode('session-aes-gcm'),
          },
          base,
          { name: 'AES-GCM', length: 256 },
          false,
          ['encrypt', 'decrypt'],
        ),
      );
  }

  // 置き場所の名前はセッション ID のハッシュにする。Valkey の中身が漏れても、そのままクッキーに使えない
  async #storageKey(kind: 'sess' | 'login', id: string): Promise<string> {
    return `tb:${kind}:${await sha256(id)}`;
  }

  async #seal(value: unknown, aad: string): Promise<string> {
    const iv = webcrypto.getRandomValues(new Uint8Array(12));
    const data = await subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: enc.encode(aad) },
      await this.#key,
      enc.encode(JSON.stringify(value)),
    );
    return `${base64url(iv)}.${base64url(new Uint8Array(data))}`;
  }

  async #open<T>(sealed: string, aad: string): Promise<T | null> {
    const [iv, data] = sealed.split('.');
    if (!iv || !data) return null;
    try {
      const plain = await subtle.decrypt(
        { name: 'AES-GCM', iv: Buffer.from(iv, 'base64url'), additionalData: enc.encode(aad) },
        await this.#key,
        Buffer.from(data, 'base64url'),
      );
      return JSON.parse(dec.decode(plain)) as T;
    } catch {
      return null; // 鍵が変わった・書き換えられた → 無いものとして扱う
    }
  }

  newSessionTimes(now = Date.now()) {
    return { createdAt: now, absoluteExpiresAt: now + this.absoluteSeconds * 1000 };
  }

  /** セッションを作って、その ID を返す。ログインのたびに新しい ID にする（セッション固定攻撃を防ぐ） */
  async create(data: SessionData): Promise<string> {
    const id = randomId();
    await this.save(id, data);
    return id;
  }

  async save(id: string, data: SessionData): Promise<void> {
    const key = await this.#storageKey('sess', id);
    await this.store.set(key, await this.#seal(data, key), this.#ttl(data));
  }

  /** 読み込む。期限切れなら消して null。読めたら操作が無い時間の期限を延ばす */
  async load(id: string, now = Date.now()): Promise<SessionData | null> {
    const key = await this.#storageKey('sess', id);
    const sealed = await this.store.get(key);
    if (!sealed) return null;
    const data = await this.#open<SessionData>(sealed, key);
    if (!data || data.absoluteExpiresAt <= now) {
      await this.store.del(key);
      return null;
    }
    await this.store.expire(key, this.#ttl(data, now));
    return data;
  }

  async destroy(id: string): Promise<void> {
    await this.store.del(await this.#storageKey('sess', id));
  }

  #ttl(data: SessionData, now = Date.now()): number {
    const untilAbsolute = Math.floor((data.absoluteExpiresAt - now) / 1000);
    return Math.max(1, Math.min(this.idleSeconds, untilAbsolute));
  }

  async saveLogin(tx: LoginTransaction): Promise<string> {
    const id = randomId();
    const key = await this.#storageKey('login', id);
    await this.store.set(key, await this.#seal(tx, key), LOGIN_TTL_SECONDS);
    return id;
  }

  /** ログインの途中の情報を取り出す。1 回しか使えない（戻りの URL を使い回させない） */
  async takeLogin(id: string): Promise<LoginTransaction | null> {
    const key = await this.#storageKey('login', id);
    const sealed = await this.store.take(key);
    return sealed ? this.#open<LoginTransaction>(sealed, key) : null;
  }
}

/** テストと、Valkey 無しで動かすとき用 */
export class MemoryStore implements KeyValueStore {
  #items = new Map<string, { value: string; expiresAt: number }>();

  async get(key: string) {
    const item = this.#items.get(key);
    if (!item || item.expiresAt <= Date.now()) return null;
    return item.value;
  }
  async set(key: string, value: string, ttlSeconds: number) {
    this.#items.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }
  async take(key: string) {
    const v = await this.get(key);
    this.#items.delete(key);
    return v;
  }
  async del(key: string) {
    this.#items.delete(key);
  }
  async expire(key: string, ttlSeconds: number) {
    const item = this.#items.get(key);
    if (item) item.expiresAt = Date.now() + ttlSeconds * 1000;
  }
  async ping() {}
}
