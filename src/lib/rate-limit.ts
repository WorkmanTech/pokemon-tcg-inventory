import "server-only";

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export type RateLimitResult = {
  ok: boolean;
  remaining: number;
  resetMs: number;
};

let identifyLimiter: Ratelimit | null = null;
let warned = false;

function getIdentifyLimiter(): Ratelimit | null {
  if (identifyLimiter) return identifyLimiter;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    if (!warned) {
      // Loud once-per-process warning so misconfiguration is visible in the
      // Vercel logs without page-load failures.
      console.warn(
        "UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN not set — identifyAction rate limit is DISABLED. See .env.example.",
      );
      warned = true;
    }
    return null;
  }
  identifyLimiter = new Ratelimit({
    redis: new Redis({ url, token }),
    limiter: Ratelimit.slidingWindow(10, "1 m"),
    analytics: true,
    prefix: "pci:identify",
  });
  return identifyLimiter;
}

export async function checkIdentifyRateLimit(
  identifier: string,
): Promise<RateLimitResult> {
  const limiter = getIdentifyLimiter();
  if (!limiter) {
    return { ok: true, remaining: Number.POSITIVE_INFINITY, resetMs: 0 };
  }
  const result = await limiter.limit(identifier);
  return {
    ok: result.success,
    remaining: result.remaining,
    resetMs: result.reset,
  };
}
