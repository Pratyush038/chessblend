import { Redis } from "@upstash/redis";

/**
 * Small key-value cache. Uses Upstash Redis (HTTP, works on serverless) when
 * UPSTASH_REDIS_REST_URL/TOKEN (or Vercel's KV_REST_API_URL/TOKEN) are set,
 * otherwise an in-memory map so local dev works without any setup.
 */
export interface Cache {
  readonly kind: "redis" | "memory";
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSec: number): Promise<void>;
  /** Set only if the key is absent. Returns true if this call took it (used as a lock). */
  setIfAbsent(key: string, value: string, ttlSec: number): Promise<boolean>;
  del(key: string): Promise<void>;
}

class RedisCache implements Cache {
  readonly kind = "redis" as const;
  constructor(private redis: Redis) {}
  async get<T>(key: string) {
    return (await this.redis.get<T>(key)) ?? null;
  }
  async set<T>(key: string, value: T, ttlSec: number) {
    await this.redis.set(key, value, { ex: ttlSec });
  }
  async setIfAbsent(key: string, value: string, ttlSec: number) {
    return (await this.redis.set(key, value, { nx: true, ex: ttlSec })) === "OK";
  }
  async del(key: string) {
    await this.redis.del(key);
  }
}

class MemoryCache implements Cache {
  readonly kind = "memory" as const;
  private store = new Map<string, { value: unknown; expires: number }>();
  private live(key: string) {
    const hit = this.store.get(key);
    if (hit && hit.expires <= Date.now()) this.store.delete(key);
    return this.store.get(key);
  }
  async get<T>(key: string) {
    return (this.live(key)?.value as T) ?? null;
  }
  async set<T>(key: string, value: T, ttlSec: number) {
    this.store.set(key, { value, expires: Date.now() + ttlSec * 1000 });
  }
  async setIfAbsent(key: string, value: string, ttlSec: number) {
    if (this.live(key)) return false;
    await this.set(key, value, ttlSec);
    return true;
  }
  async del(key: string) {
    this.store.delete(key);
  }
}

function createCache(): Cache {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  if (url && token) return new RedisCache(new Redis({ url, token }));
  return new MemoryCache();
}

// One instance per server process (survives Next.js dev hot reloads via globalThis).
const g = globalThis as unknown as { __chessblendCache?: Cache };
export const cache: Cache = (g.__chessblendCache ??= createCache());
