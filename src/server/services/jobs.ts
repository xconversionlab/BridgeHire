import type { Prisma } from '@prisma/client'
import { db } from '../db'
import { ApiError } from '../errors'
import { audit } from '../audit'
import { emitToMany } from '../notify'
import { computeMatch } from '../matching'
import { buildPublicJobWhere, openJobWindow } from '../query-filters'
import { isSameOrgDuplicate, isSuspiciousCopy } from '../duplicates'
import type { JobUpsertInput } from '@/lib/validation'
import type { z } from 'zod'
import type { jobSearchSchema } from '@/lib/validation'

/**
 * Jobs domain (PRD FR-9..FR-11).
 * Public search returns jobs from VERIFIED orgs only (FR-10, §23 edge:
 * "unverified consultancy tries posting → blocked with clear reason").
 */

const publicJobSelect = {
  id: true, title: true, locations: true, jobType: true,
  minExpYears: true, maxExpYears: true,
  salaryDisclosed: true, salaryMin: true, salaryMax: true,
  mustSkills: true, goodSkills: true, postedAt: true, expiresAt: true, status: true,
  applicationCount: true,
  org: { select: { id: true, name: true, slug: true, city: true, state: true, verificationStatus: true, verifiedAt: true } },
} satisfies Prisma.JobSelect

export async function createJob(orgId: string, actorUserId: string, input: JobUpsertInput) {
  if (input.status === 'OPEN') {
    await assertNotDuplicate(orgId, null, input)
  }
  const job = await db.job.create({
    data: {
      orgId,
      postedByUserId: actorUserId,
      title: input.title,
      description: input.description,
      mustSkills: input.mustSkills,
      goodSkills: input.goodSkills,
      minExpYears: input.minExpYears,
      maxExpYears: input.maxExpYears ?? null,
      education: input.education || null,
      jobType: input.jobType,
      locations: input.locations,
      salaryDisclosed: input.salaryDisclosed,
      salaryMin: input.salaryDisclosed ? (input.salaryMin ?? null) : null,
      salaryMax: input.salaryDisclosed ? (input.salaryMax ?? null) : null,
      clientContext: input.clientContext || null,
      expiresAt: input.expiresAt ?? null,
      status: input.status,
      postedAt: input.status === 'OPEN' ? new Date() : null,
    },
  })
  const suspicious = input.status === 'OPEN' ? await flagSuspiciousCopies(job.id, orgId, input) : false
  await audit({ actorUserId, action: 'job.created', entityType: 'job', entityId: job.id, newValue: { title: job.title, status: job.status, suspicious } })
  return { ...job, duplicateWarning: suspicious ? 'This listing looks similar to one already published by another consultancy. It is live, and our team will review it.' : null }
}

export async function updateJob(orgId: string, actorUserId: string, jobId: string, input: Partial<JobUpsertInput>) {
  const existing = await db.job.findFirst({ where: { id: jobId, orgId } })
  if (!existing) throw ApiError.notFound('Job not found.')

  const nextStatus = input.status ?? existing.status
  if (nextStatus === 'OPEN') {
    await assertNotDuplicate(orgId, jobId, {
      title: input.title ?? existing.title,
      locations: input.locations ?? existing.locations,
    })
  }

  const becomesOpen = input.status === 'OPEN' && existing.status === 'DRAFT'
  const job = await db.job.update({
    where: { id: jobId },
    data: {
      ...(input.title !== undefined && { title: input.title }),
      ...(input.description !== undefined && { description: input.description }),
      ...(input.mustSkills !== undefined && { mustSkills: input.mustSkills }),
      ...(input.goodSkills !== undefined && { goodSkills: input.goodSkills }),
      ...(input.minExpYears !== undefined && { minExpYears: input.minExpYears }),
      ...(input.maxExpYears !== undefined && { maxExpYears: input.maxExpYears ?? null }),
      ...(input.education !== undefined && { education: input.education || null }),
      ...(input.jobType !== undefined && { jobType: input.jobType }),
      ...(input.locations !== undefined && { locations: input.locations }),
      ...(input.salaryDisclosed !== undefined && { salaryDisclosed: input.salaryDisclosed }),
      ...(input.salaryDisclosed === false ? { salaryMin: null } : input.salaryMin !== undefined ? { salaryMin: input.salaryMin ?? null } : {}),
      ...(input.salaryDisclosed === false ? { salaryMax: null } : input.salaryMax !== undefined ? { salaryMax: input.salaryMax ?? null } : {}),
      ...(input.clientContext !== undefined && { clientContext: input.clientContext || null }),
      ...(input.expiresAt !== undefined && { expiresAt: input.expiresAt ?? null }),
      ...(input.status !== undefined && { status: input.status }),
      ...(becomesOpen && { postedAt: new Date() }),
    },
  })
  await audit({ actorUserId, action: 'job.updated', entityType: 'job', entityId: jobId })
  const suspicious = nextStatus === 'OPEN'
    ? await flagSuspiciousCopies(jobId, orgId, {
        title: job.title,
        description: job.description,
        locations: job.locations,
      })
    : false
  return { ...job, duplicateWarning: suspicious ? 'This listing looks similar to one already published by another consultancy. It stays live while we review it.' : null }
}

/** Close (or mark filled). Notifies active applicants (PRD §16 JOB_CLOSED). */
export async function closeJob(orgId: string, actorUserId: string, jobId: string, filled = false) {
  const job = await db.job.findFirst({ where: { id: jobId, orgId }, select: { id: true, title: true, status: true } })
  if (!job) throw ApiError.notFound('Job not found.')
  if (job.status === 'CLOSED' || job.status === 'FILLED') return job

  await db.job.update({ where: { id: jobId }, data: { status: filled ? 'FILLED' : 'CLOSED', closedAt: new Date() } })

  const active = await db.application.findMany({
    where: { jobId, status: { notIn: ['JOINED', 'REJECTED', 'WITHDRAWN'] } },
    select: { seeker: { select: { userId: true } } },
  })
  await emitToMany(
    active.map((a) => a.seeker.userId),
    (userId) => ({
      userId,
      type: 'JOB_CLOSED',
      title: `“${job.title}” is no longer accepting candidates`,
      body: filled ? 'The position has been filled. Your profile stays active for similar roles.' : 'The consultancy closed this opening.',
      linkPath: '/seeker/applications',
    }),
  )
  await audit({ actorUserId, action: filled ? 'job.filled' : 'job.closed', entityType: 'job', entityId: jobId })
  return { ...job, status: filled ? 'FILLED' : 'CLOSED' }
}

export async function listOrgJobs(orgId: string) {
  return db.job.findMany({
    where: { orgId },
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    include: {
      _count: { select: { applications: true } },
      postedBy: { select: { fullName: true } },
    },
  })
}

export async function getOrgJob(orgId: string, jobId: string) {
  const job = await db.job.findFirst({ where: { id: jobId, orgId } })
  if (!job) throw ApiError.notFound('Job not found.')
  return job
}

async function assertNotDuplicate(
  orgId: string,
  exceptJobId: string | null,
  input: { title: string; locations: string[] },
) {
  const open = await db.job.findMany({
    where: {
      orgId,
      ...(exceptJobId ? { id: { not: exceptJobId } } : {}),
      ...openJobWindow(),
    },
    select: { id: true, title: true, locations: true },
  })
  const hit = open.find((job) => isSameOrgDuplicate(input, job))
  if (hit) {
    throw ApiError.conflict(`You already have an open role titled “${hit.title}”. Update that listing instead of posting a duplicate.`)
  }
}

async function flagSuspiciousCopies(
  jobId: string,
  orgId: string,
  input: { title: string; description: string; locations: string[] },
) {
  const others = await db.job.findMany({
    where: { orgId: { not: orgId }, ...openJobWindow() },
    select: { id: true, title: true, locations: true, description: true },
    take: 200,
    orderBy: { postedAt: 'desc' },
  })
  const hit = others.find((job) => isSuspiciousCopy(input, job))
  if (!hit) return false
  const existingFlag = await db.jobFlag.findFirst({
    where: { jobId, status: 'OPEN', reason: 'SUSPICIOUS_DUPLICATE' },
    select: { id: true },
  })
  if (!existingFlag) {
    await db.jobFlag.create({
      data: {
        jobId,
        reason: 'SUSPICIOUS_DUPLICATE',
        note: `Automatically flagged. Similar open listing ${hit.id}.`,
      },
    })
  }
  return true
}

// ── Public search (PRD FR-10, §14 GET /api/jobs) ────────────────────────────

export async function searchPublicJobs(params: z.infer<typeof jobSearchSchema>, seekerUserId?: string) {
  const skills = params.skills == null ? [] : Array.isArray(params.skills) ? params.skills : [params.skills]
  const where = buildPublicJobWhere({
    q: params.q,
    location: params.location,
    skills,
    expMax: params.expMax,
    salaryMin: params.salaryMin,
    jobType: params.jobType,
    org: params.org,
  }) as Prisma.JobWhereInput

  const orderBy: Prisma.JobOrderByWithRelationInput[] =
    params.sort === 'salary'
      ? [{ salaryMax: { sort: 'desc', nulls: 'last' } }, { postedAt: 'desc' }]
      : [{ postedAt: 'desc' }]

  const excludeApplied = params.excludeApplied === 'true' && !!seekerUserId
  const take = excludeApplied ? Math.min(50, params.limit * 4) : params.limit
  const skip = excludeApplied ? 0 : (params.page - 1) * params.limit

  const [total, jobs] = await Promise.all([
    db.job.count({ where }),
    db.job.findMany({
      where,
      select: publicJobSelect,
      orderBy,
      skip,
      take,
    }),
  ])

  // Per-seeker decoration: match score + already-applied flag (PRD §7 “match indicators”).
  let decorated = jobs as Array<(typeof jobs)[number] & { matchScore?: number; hasApplied?: boolean }>
  if (seekerUserId) {
    const profile = await db.seekerProfile.findUnique({
      where: { userId: seekerUserId },
      select: { id: true, skills: true, experienceYears: true },
    })
    if (profile) {
      const appliedSet = new Set(
        (
          await db.application.findMany({
            where: { seekerId: profile.id, jobId: { in: jobs.map((j) => j.id) } },
            select: { jobId: true },
          })
        ).map((a) => a.jobId),
      )
      decorated = jobs.map((j) => ({
        ...j,
        hasApplied: appliedSet.has(j.id),
        matchScore: computeMatch({
          seekerSkills: profile.skills,
          seekerExpYears: profile.experienceYears ?? 0,
          mustSkills: j.mustSkills,
          goodSkills: j.goodSkills,
          minExpYears: j.minExpYears,
          maxExpYears: j.maxExpYears,
        }).score,
      }))
      if (params.sort === 'match') decorated.sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0))
    }
  }

  if (excludeApplied) {
    decorated = decorated.filter((j) => !j.hasApplied).slice(0, params.limit)
    return { jobs: decorated, total: decorated.length, page: 1, pages: 1 }
  }

  return { jobs: decorated, total, page: params.page, pages: Math.max(1, Math.ceil(total / params.limit)) }
}

/** Public job detail; visible while org is verified. Closed jobs render with a banner. */
export async function getPublicJob(jobId: string, seekerUserId?: string) {
  const job = await db.job.findUnique({
    where: { id: jobId },
    select: { ...publicJobSelect, description: true, education: true, closedAt: true, viewsCount: true },
  })
  if (!job || job.org.verificationStatus !== 'VERIFIED' || job.status === 'DRAFT' || job.status === 'PAUSED') {
    throw ApiError.notFound('This job is not available.')
  }
  const expired = job.status === 'OPEN' && job.expiresAt && job.expiresAt < new Date()
  if (expired) {
    return { ...job, status: 'CLOSED' as const, matchScore: undefined, hasApplied: false, matchDetail: null, myApplication: null, expired: true }
  }
  // Best-effort view counter (no await race concerns — atomic increment)
  if (job.status === 'OPEN') {
    db.job.update({ where: { id: jobId }, data: { viewsCount: { increment: 1 } } }).catch(() => {})
  }

  if (!seekerUserId) return { ...job, matchScore: undefined, hasApplied: false, matchDetail: null, myApplication: null }

  const profile = await db.seekerProfile.findUnique({
    where: { userId: seekerUserId },
    select: { id: true, skills: true, experienceYears: true },
  })
  if (!profile) return { ...job, matchScore: undefined, hasApplied: false, matchDetail: null, myApplication: null }

  const [application, match] = await Promise.all([
    db.application.findUnique({ where: { jobId_seekerId: { jobId, seekerId: profile.id } }, select: { id: true, status: true } }),
    Promise.resolve(
      computeMatch({
        seekerSkills: profile.skills,
        seekerExpYears: profile.experienceYears ?? 0,
        mustSkills: job.mustSkills,
        goodSkills: job.goodSkills,
        minExpYears: job.minExpYears,
        maxExpYears: job.maxExpYears,
      }),
    ),
  ])
  return { ...job, matchScore: match.score, matchDetail: match, hasApplied: !!application, myApplication: application ?? null }
}
