import "server-only";

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 5000;

/**
 * Minimal in-memory fixed-window limiter. State is per server process, so it
 * slows brute-force attempts on a single instance; use a shared store (Redis,
 * a WAF or the host's rate limiting) when running several instances.
 */
export function checkRateLimit(key: string, limit: number, windowMs: number): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  if (buckets.size > MAX_BUCKETS) {
    for (const [bucketKey, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(bucketKey);
    if (buckets.size > MAX_BUCKETS) buckets.clear();
  }
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  existing.count += 1;
  if (existing.count > limit) return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) };
  return { allowed: true, retryAfterSeconds: 0 };
}

export function clientAddress(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",", 1)[0]?.trim() || headers.get("x-real-ip")?.trim() || "unknown";
}
