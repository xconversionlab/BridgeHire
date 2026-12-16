/**
 * Filter builders that must AND their clauses together.
 * Spreading a second `OR` onto a Prisma where-object silently replaces the first
 * and has leaked talent-pool scope and job-expiry rules. Keep that logic here.
 */

export interface TalentFilterInput {
  orgId: string
  scope?: 'all' | 'applied' | 'pool'
  q?: string
  skills?: string[]
  expMin?: number
  expMax?: number
  location?: string
  noticeMaxDays?: number
}

export function buildTalentWhere(params: TalentFilterInput): Record<string, unknown> {
  const appliedToOrg = { applications: { some: { job: { orgId: params.orgId } } } }
  const inPool = { poolOptIn: true, resumeFileKey: { not: null } }
  const scope =
    params.scope === 'applied' ? appliedToOrg : params.scope === 'pool' ? inPool : { OR: [appliedToOrg, inPool] }

  const and: Record<string, unknown>[] = [scope]
  if (params.q) {
    and.push({
      OR: [
        { user: { fullName: { contains: params.q, mode: 'insensitive' } } },
        { headline: { contains: params.q, mode: 'insensitive' } },
        { skills: { hasSome: [params.q] } },
      ],
    })
  }
  if (params.location) {
    and.push({
      OR: [
        { currentLocation: { contains: params.location, mode: 'insensitive' } },
        { preferredLocations: { hasSome: [params.location] } },
      ],
    })
  }

  return {
    AND: and,
    user: { deletedAt: null, isSuspended: false },
    ...(params.skills && params.skills.length > 0 && { skills: { hasSome: params.skills } }),
    ...(params.expMin != null && { experienceYears: { gte: params.expMin } }),
    ...(params.expMax != null && { experienceYears: { lte: params.expMax } }),
    ...(params.noticeMaxDays != null && { noticePeriodDays: { lte: params.noticeMaxDays } }),
  }
}

export interface PublicJobFilterInput {
  q?: string
  location?: string
  skills?: string[]
  expMax?: number
  salaryMin?: number
  jobType?: string
  org?: string
  now?: Date
}

/** Open jobs from verified consultancies that have not expired. */
export function buildPublicJobWhere(params: PublicJobFilterInput): Record<string, unknown> {
  const now = params.now ?? new Date()
  const and: Record<string, unknown>[] = [
    { status: 'OPEN' },
    {
      org: params.org
        ? { verificationStatus: 'VERIFIED', name: { contains: params.org, mode: 'insensitive' } }
        : { verificationStatus: 'VERIFIED' },
    },
    { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
  ]
  if (params.q) {
    and.push({
      OR: [
        { title: { contains: params.q, mode: 'insensitive' } },
        { description: { contains: params.q, mode: 'insensitive' } },
        { mustSkills: { hasSome: [params.q] } },
        { org: { name: { contains: params.q, mode: 'insensitive' } } },
      ],
    })
  }
  if (params.location) and.push({ locations: { hasSome: [params.location] } })
  if (params.skills && params.skills.length > 0) {
    and.push({ OR: [{ mustSkills: { hasSome: params.skills } }, { goodSkills: { hasSome: params.skills } }] })
  }
  if (params.expMax != null) and.push({ minExpYears: { lte: params.expMax } })
  if (params.salaryMin != null) and.push({ salaryDisclosed: true, salaryMax: { gte: params.salaryMin } })
  if (params.jobType) and.push({ jobType: params.jobType })
  return { AND: and }
}

export function openJobWindow(now = new Date()) {
  return { status: 'OPEN' as const, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }
}
