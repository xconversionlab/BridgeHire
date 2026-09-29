import { describe, it, expect, beforeEach, vi } from 'vitest'
import { computeMatch } from '../src/server/matching'
import { computeCompleteness } from '../src/server/completeness'
import { encryptField, decryptField, generateToken, hashToken, safeEqual, generateOtp } from '../src/server/crypto'
import { rateLimit, __resetRateLimits } from '../src/server/rate-limit'
import { statusChangeSchema, applySchema, jobUpsertSchema, phoneSchema, emailSchema } from '../src/lib/validation'
import { ApiError } from '../src/server/errors'

// ── Matching (FR-09) ─────────────────────────────────────────────────────────
describe('computeMatch', () => {
  const base = { mustSkills: ['React', 'TypeScript'], goodSkills: ['GraphQL'], minExpYears: 3, maxExpYears: 8 }

  it('scores 100 for perfect skill + exp fit', () => {
    const r = computeMatch({ seekerSkills: ['react', 'typescript', 'graphql'], seekerExpYears: 5, ...base })
    expect(r.score).toBe(100)
    expect(r.missingMust).toEqual([])
  })

  it('is case-insensitive on skills', () => {
    const r = computeMatch({ seekerSkills: ['REACT', 'TypeScript'], seekerExpYears: 5, ...base })
    expect(r.matchedMust).toEqual(['React', 'TypeScript'])
  })

  it('weights must-skills double', () => {
    const onlyMust = computeMatch({ seekerSkills: ['React', 'TypeScript'], seekerExpYears: 5, ...base })
    const onlyGood = computeMatch({ seekerSkills: ['GraphQL'], seekerExpYears: 5, ...base })
    expect(onlyMust.score).toBeGreaterThan(onlyGood.score)
  })

  it('penalises under-experience', () => {
    const fit = computeMatch({ seekerSkills: ['React', 'TypeScript', 'GraphQL'], seekerExpYears: 5, ...base })
    const under = computeMatch({ seekerSkills: ['React', 'TypeScript', 'GraphQL'], seekerExpYears: 1, ...base })
    expect(under.score).toBeLessThan(fit.score)
  })

  it('reports missing must-skills', () => {
    const r = computeMatch({ seekerSkills: ['React'], seekerExpYears: 5, ...base })
    expect(r.missingMust).toEqual(['TypeScript'])
  })

  it('handles empty skill requirements without NaN', () => {
    const r = computeMatch({ seekerSkills: ['React'], seekerExpYears: 5, mustSkills: [], goodSkills: [], minExpYears: 0, maxExpYears: null })
    expect(Number.isFinite(r.score)).toBe(true)
    expect(r.score).toBeGreaterThanOrEqual(0)
    expect(r.score).toBeLessThanOrEqual(100)
  })
})

// ── Completeness (FR-08) ─────────────────────────────────────────────────────
describe('computeCompleteness', () => {
  it('scores 0-ish for an empty profile and gives tips', () => {
    const r = computeCompleteness({ skills: [], preferredLocations: [], hasResume: false, emailVerified: false })
    expect(r.score).toBeLessThan(30)
    expect(r.tips.length).toBeGreaterThan(0)
  })

  it('scores 100 for a full profile', () => {
    const r = computeCompleteness({
      fullName: 'Test User', headline: 'Engineer',
      summary: 'A seasoned engineer with years of experience building and shipping production systems end to end.',
      skills: ['React', 'Node', 'TypeScript'], experienceYears: 4, currentLocation: 'Coimbatore',
      preferredLocations: ['Coimbatore'], expectedCtcMin: 1000000, expectedCtcMax: 1500000,
      noticePeriodDays: 30, hasResume: true, emailVerified: true,
    })
    expect(r.score).toBe(100)
    expect(r.tips).toEqual([])
  })

  it('is monotonic: adding a resume never lowers the score', () => {
    const without = computeCompleteness({ fullName: 'T', skills: ['x'], preferredLocations: [], hasResume: false, emailVerified: false })
    const withR = computeCompleteness({ fullName: 'T', skills: ['x'], preferredLocations: [], hasResume: true, emailVerified: false })
    expect(withR.score).toBeGreaterThanOrEqual(without.score)
  })
})

// ── Crypto (§13 KYC encryption, session tokens) ─────────────────────────────
describe('crypto', () => {
  it('encryptField/decryptField round-trips', () => {
    const secret = '33AABCA1234C1Z9'
    const enc = encryptField(secret)
    expect(enc).not.toContain(secret)
    expect(decryptField(enc)).toBe(secret)
  })

  it('produces unique ciphertexts per call (random IV)', () => {
    expect(encryptField('same')).not.toBe(encryptField('same'))
  })

  it('generateToken is url-safe and unique', () => {
    const a = generateToken()
    const b = generateToken()
    expect(a).not.toBe(b)
    expect(a).toMatch(/^[A-Za-z0-9_-]+$/)
  })

  it('hashToken is deterministic and one-way-ish', () => {
    const t = generateToken()
    expect(hashToken(t)).toBe(hashToken(t))
    expect(hashToken(t)).not.toBe(t)
  })

  it('safeEqual compares without throwing on length mismatch', () => {
    expect(safeEqual('abc', 'abc')).toBe(true)
    expect(safeEqual('abc', 'abd')).toBe(false)
    expect(safeEqual('abc', 'abcd')).toBe(false)
  })

  it('generateOtp is 6 digits', () => {
    expect(generateOtp()).toMatch(/^\d{6}$/)
  })
})

// ── Rate limit ───────────────────────────────────────────────────────────────
describe('rateLimit', () => {
  beforeEach(() => __resetRateLimits())

  it('allows up to the limit then throws RATE_LIMITED', () => {
    for (let i = 0; i < 3; i++) rateLimit('k', 3, 60_000)
    expect(() => rateLimit('k', 3, 60_000)).toThrowError(ApiError)
    try {
      rateLimit('k', 3, 60_000)
    } catch (e) {
      expect((e as ApiError).code).toBe('RATE_LIMITED')
    }
  })

  it('separates keys', () => {
    rateLimit('a', 1, 60_000)
    expect(() => rateLimit('b', 1, 60_000)).not.toThrow()
  })

  it('window expiry resets the counter', () => {
    vi.useFakeTimers()
    rateLimit('w', 1, 1000)
    expect(() => rateLimit('w', 1, 1000)).toThrow()
    vi.advanceTimersByTime(1100)
    expect(() => rateLimit('w', 1, 1000)).not.toThrow()
    vi.useRealTimers()
  })
})

// ── Validation rules (§9 transitions, apply, job) ────────────────────────────
describe('statusChangeSchema', () => {
  it('accepts canonical field names', () => {
    const r = statusChangeSchema.safeParse({ status: 'SCREENING', expectedVersion: 2 })
    expect(r.success).toBe(true)
  })

  it('accepts client aliases toStatus/version', () => {
    const r = statusChangeSchema.safeParse({ toStatus: 'SHORTLISTED', version: 3 })
    expect(r.success).toBe(true)
    if (r.success) {
      expect(r.data.status).toBe('SHORTLISTED')
      expect(r.data.expectedVersion).toBe(3)
    }
  })

  it('requires a rejection reason when rejecting', () => {
    expect(statusChangeSchema.safeParse({ status: 'REJECTED' }).success).toBe(false)
    expect(statusChangeSchema.safeParse({ status: 'REJECTED', rejectionReason: 'NOT_A_FIT' }).success).toBe(true)
  })

  it('does not allow transitioning to NEW or WITHDRAWN via this schema', () => {
    expect(statusChangeSchema.safeParse({ status: 'NEW' }).success).toBe(false)
    expect(statusChangeSchema.safeParse({ status: 'WITHDRAWN' }).success).toBe(false)
  })
})

describe('applySchema', () => {
  it('requires a job id', () => {
    expect(applySchema.safeParse({}).success).toBe(false)
    expect(applySchema.safeParse({ jobId: 'b3b8c1a0-1234-4e5f-9abc-1234567890ab' }).success).toBe(true)
  })
})

describe('jobUpsertSchema', () => {
  const valid = {
    title: 'Engineer', description: 'A description well over the forty character minimum for postings.',
    mustSkills: ['React'], goodSkills: [], minExpYears: 2, maxExpYears: 5,
    jobType: 'FULL_TIME', locations: ['Remote'], salaryDisclosed: true, salaryMin: 1000000, salaryMax: 1500000,
  }

  it('accepts a valid job', () => {
    expect(jobUpsertSchema.safeParse(valid).success).toBe(true)
  })

  it('rejects salaryMax < salaryMin', () => {
    expect(jobUpsertSchema.safeParse({ ...valid, salaryMin: 2000000, salaryMax: 1000000 }).success).toBe(false)
  })

  it('rejects maxExp < minExp', () => {
    expect(jobUpsertSchema.safeParse({ ...valid, minExpYears: 6, maxExpYears: 3 }).success).toBe(false)
  })

  it('requires at least one must-skill and location', () => {
    expect(jobUpsertSchema.safeParse({ ...valid, mustSkills: [] }).success).toBe(false)
    expect(jobUpsertSchema.safeParse({ ...valid, locations: [] }).success).toBe(false)
  })
})


describe('emailSchema', () => {
  it('normalises email addresses', () => {
    expect(emailSchema.parse('  USER@Example.COM ')).toBe('user@example.com')
  })

  it('rejects malformed addresses', () => {
    expect(emailSchema.safeParse('not-an-email').success).toBe(false)
  })
})

describe('phoneSchema', () => {
  it('normalises Indian numbers to E.164', () => {
    expect(phoneSchema.parse('98765 43210')).toBe('+919876543210')
    expect(phoneSchema.parse('09876543210')).toBe('+919876543210')
    expect(phoneSchema.parse('+91 9876543210')).toBe('+919876543210')
  })

  it('rejects non-Indian / malformed numbers', () => {
    expect(phoneSchema.safeParse('12345').success).toBe(false)
    expect(phoneSchema.safeParse('+15551234567').success).toBe(false)
  })
})
