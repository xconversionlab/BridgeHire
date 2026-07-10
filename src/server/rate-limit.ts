import { ApiError } from './errors'

/**
 * Sliding-window in-memory rate limiter (per server instance).
 * Good enough for MVP abuse protection (PRD §6/§23); OTP issuance additionally
 * has a database-backed cap in auth/otp.ts which is correct across instances.
 * Production hardening path: swap store for Upstash/Redis (documented in
 * docs/DECISIONS.md) without changing call sites.
 */
const buckets = new Map<string, number[]>()

export function rateLimit(key: string, max: number, windowMs: number): void {
  const now = Date.now()
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs)
  if (hits.length >= max) {
    throw ApiError.rateLimited()
  }
  hits.push(now)
  buckets.set(key, hits)
  // Opportunistic cleanup
  if (buckets.size > 10_000) {
    for (const [k, v] of buckets) if (v.every((t) => now - t >= windowMs)) buckets.delete(k)
  }
}

/** Test helper — clears all buckets. Not used in production paths. */
export function __resetRateLimits(): void {
  buckets.clear()
}
