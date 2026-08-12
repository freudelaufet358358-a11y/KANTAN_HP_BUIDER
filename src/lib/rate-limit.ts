import 'server-only';

import { redis } from './redis';

export interface RateLimitOptions {
  /** Maximum number of calls allowed inside the window. */
  limit: number;
  windowSeconds: number;
}

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
}

/**
 * Fixed-window rate limiter backed by Valkey.
 *
 * Fails open: if the cache is unavailable the request proceeds rather than
 * locking every user out of the product. The limits here protect against
 * casual abuse and runaway clients, not a determined attacker — Cloudflare
 * sits in front for that.
 */
export async function rateLimit(
  key: string,
  { limit, windowSeconds }: RateLimitOptions,
): Promise<RateLimitResult> {
  if (!redis) return { ok: true, remaining: limit };

  const redisKey = `ratelimit:${key}`;

  try {
    // INCR then EXPIRE in one round trip; the TTL is only set on the first
    // call of a window, so the window does not slide on every request.
    const [count] = await redis
      .multi()
      .incr(redisKey)
      .expire(redisKey, windowSeconds, 'NX')
      .exec()
      .then((results) => (results ?? []).map(([, value]) => Number(value)));

    return { ok: count <= limit, remaining: Math.max(0, limit - count) };
  } catch {
    return { ok: true, remaining: limit };
  }
}
