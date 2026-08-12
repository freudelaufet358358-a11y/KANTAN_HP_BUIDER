import Redis from 'ioredis';

import { serverEnv } from './env';

/**
 * Valkey/Redis client singleton, used for host resolution caching and rate
 * limiting. Both callers treat it as best-effort: if the cache is unavailable
 * the app falls back to the database rather than failing the request.
 */
const globalForRedis = globalThis as unknown as { redis?: Redis | null };

function createClient(): Redis | null {
  try {
    const client = new Redis(serverEnv.redisUrl, {
      maxRetriesPerRequest: 2,
      // Fail fast rather than queueing requests while the cache is down.
      enableOfflineQueue: false,
      // Connect on first use. Without this, importing this module during the
      // build (or in a process that never touches the cache) opens a socket
      // and floods the logs with connection errors.
      lazyConnect: true,
      retryStrategy: (times) => Math.min(times * 200, 3000),
    });

    client.on('error', (error) => {
      // ioredis reconnects on its own; log once per failure without crashing.
      console.warn('[redis] connection error:', error.message);
    });

    return client;
  } catch (error) {
    console.warn('[redis] failed to initialise, continuing without cache:', error);
    return null;
  }
}

export const redis: Redis | null = globalForRedis.redis ?? createClient();

if (process.env.NODE_ENV !== 'production') {
  globalForRedis.redis = redis;
}

/** Reads a JSON value, returning null on miss or any cache failure. */
export async function cacheGet<T>(key: string): Promise<T | null> {
  if (!redis) return null;
  try {
    const raw = await redis.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** Writes a JSON value with a TTL. Failures are swallowed. */
export async function cacheSet(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  if (!redis) return;
  try {
    await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch {
    // Cache writes are best-effort.
  }
}

export async function cacheDelete(...keys: string[]): Promise<void> {
  if (!redis || keys.length === 0) return;
  try {
    await redis.del(...keys);
  } catch {
    // Best-effort.
  }
}
