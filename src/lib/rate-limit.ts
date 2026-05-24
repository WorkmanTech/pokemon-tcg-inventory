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

// Vercel's Upstash Marketplace integration injects the connection under a
// storage-name prefix, so production exposes UPSTASH_REDIS_REST_KV_REST_API_URL
// / ..._TOKEN — NOT the @upstash/redis SDK defaults (UPSTASH_REDIS_REST_URL /
// ..._TOKEN). Read the production names first, then fall back to the SDK
// defaults so a re-provision without a prefix still works. See .env.example.
function resolveRedisCredentials(): { url: string; token: string } | null {
  const url =
    process.env.UPSTASH_REDIS_REST_KV_REST_API_URL ??
    process.env.UPSTASH_REDIS_REST_URL;
  const token =
    process.env.UPSTASH_REDIS_REST_KV_REST_API_TOKEN ??
    process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return { url, token };
}

function getIdentifyLimiter(): Ratelimit | null {
  if (identifyLimiter) return identifyLimiter;
  const creds = resolveRedisCredentials();
  if (!creds) {
    if (!warned) {
      // Loud once-per-process warning so misconfiguration is visible in the
      // Vercel logs without page-load failures.
      console.warn(
        "UPSTASH_REDIS_REST_KV_REST_API_URL / ..._TOKEN not set — identifyAction rate limit is DISABLED. See .env.example.",
      );
      warned = true;
    }
    return null;
  }
  identifyLimiter = new Ratelimit({
    redis: new Redis({ url: creds.url, token: creds.token }),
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
