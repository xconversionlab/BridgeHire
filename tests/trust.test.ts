import { describe, it, expect } from 'vitest'
import { buildPublicJobWhere, buildTalentWhere } from '../src/server/query-filters'
import { isSameOrgDuplicate, isSuspiciousCopy, normalizeTitle, textSimilarity } from '../src/server/duplicates'
import { assertFileSignature } from '../src/server/drivers/storage'
import { draftJobDescription } from '../src/lib/job-draft'
import { journeyIndex } from '../src/lib/constants'
import { ApiError } from '../src/server/errors'

describe('query filters do not drop earlier OR clauses', () => {
  it('keeps talent scope when a name search is added', () => {
    const where = buildTalentWhere({ orgId: 'org-1', scope: 'all', q: 'arjun' }) as { AND: unknown[] }
    expect(where.AND).toHaveLength(2)
    expect(JSON.stringify(where.AND[0])).toContain('poolOptIn')
    expect(JSON.stringify(where.AND[1])).toContain('arjun')
  })

  it('keeps job expiry when skills are filtered', () => {
    const where = buildPublicJobWhere({ skills: ['React'], now: new Date('2026-01-01T00:00:00Z') }) as { AND: unknown[] }
    expect(where.AND.some((clause) => JSON.stringify(clause).includes('expiresAt'))).toBe(true)
    expect(where.AND.some((clause) => JSON.stringify(clause).includes('React'))).toBe(true)
  })
})

describe('duplicate jobs', () => {
  it('normalizes titles', () => {
    expect(normalizeTitle('Senior React Developer!')).toBe('senior react developer')
  })

  it('blocks the same open role in one consultancy', () => {
    expect(isSameOrgDuplicate(
      { title: 'React Developer', locations: ['Chennai'] },
      { title: 'react developer', locations: ['Chennai'] },
    )).toBe(true)
  })

  it('does not treat a different city as a duplicate', () => {
    expect(isSameOrgDuplicate(
      { title: 'React Developer', locations: ['Chennai'] },
      { title: 'React Developer', locations: ['Pune'] },
    )).toBe(false)
  })

  it('flags a near-copy across consultancies only when the description matches', () => {
    const description = 'Build and ship React product features with TypeScript, review pull requests, and talk to hiring managers every week about candidate progress.'
    expect(textSimilarity(description, description)).toBe(1)
    expect(isSuspiciousCopy(
      { title: 'Frontend Engineer', locations: ['Chennai'], description },
      { title: 'Frontend Engineer', locations: ['Mumbai'], description },
    )).toBe(true)
    expect(isSuspiciousCopy(
      { title: 'Frontend Engineer', locations: ['Chennai'], description },
      { title: 'Backend Engineer', locations: ['Chennai'], description },
    )).toBe(false)
  })
})

describe('file signatures', () => {
  it('accepts a PDF header and rejects a renamed text file', () => {
    expect(() => assertFileSignature(Buffer.from('%PDF-1.7\n'), 'pdf')).not.toThrow()
    expect(() => assertFileSignature(Buffer.from('hello'), 'pdf')).toThrow(ApiError)
  })
})

describe('journey and drafts', () => {
  it('folds interview statuses onto one step', () => {
    expect(journeyIndex('NEW')).toBe(0)
    expect(journeyIndex('INTERVIEW_SCHEDULED')).toBe(journeyIndex('INTERVIEWED'))
    expect(journeyIndex('OFFER_ACCEPTED')).toBe(4)
    expect(journeyIndex('JOINED')).toBe(5)
    expect(journeyIndex('REJECTED')).toBe(-1)
  })

  it('drafts a description without a model', () => {
    const text = draftJobDescription({ title: 'Recruiter', mustSkills: ['Stakeholder Management'], locations: ['Coimbatore'], minExpYears: 2, jobType: 'FULL_TIME' })
    expect(text).toContain('Recruiter')
    expect(text).toContain('Stakeholder Management')
    expect(text.length).toBeGreaterThan(40)
  })
})
