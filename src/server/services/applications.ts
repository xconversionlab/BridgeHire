import type { ApplicationStatus, Prisma, RejectionReason } from '@prisma/client'
import { db } from '../db'
import { ApiError } from '../errors'
import { audit } from '../audit'
import { emitEvent } from '../notify'
import { computeMatch } from '../matching'
import { PIPELINE_STAGES, STATUS_META, TERMINAL_STATUSES } from '@/lib/constants'
import { buildTalentWhere } from '../query-filters'
import type { z } from 'zod'
import type { talentSearchSchema } from '@/lib/validation'

/**
 * Applications domain — the ATS core (PRD FR-12..FR-15, §9 state machine).
 * Rules encoded here (server-authoritative):
 *  - one application per (job, seeker) — DB unique + friendly 409 (PRD §23)
 *  - apply only to OPEN, non-expired jobs of VERIFIED orgs
 *  - transitions: any active → any pipeline stage or REJECTED
 *    ("logical progression encouraged but not strictly blocked", PRD §9);
 *    terminal states (JOINED / REJECTED / WITHDRAWN) are immutable
 *  - REJECTED requires a reason code (FR-11)
 *  - optimistic concurrency via `version`; stale writes → 409 STALE_UPDATE
 *    with fresh state so the UI can reconcile (PRD §23)
 *  - every transition appends an immutable ApplicationEvent (FR-12 audit trail)
 */

export const ACTIVE_STATUSES = PIPELINE_STAGES.filter((s) => s !== 'JOINED') as ApplicationStatus[]

// ── Apply (seeker) ──────────────────────────────────────────────────────────

export async function applyToJob(input: {
  seekerUserId: string
  jobId: string
  seekerNote?: string
  expectedCtc?: number | null
}) {
  const profile = await db.seekerProfile.findUnique({
    where: { userId: input.seekerUserId },
    include: { user: { select: { fullName: true } } },
  })
  if (!profile) throw ApiError.notFound('Complete your profile before applying.')
  if (!profile.resumeFileKey) {
    throw ApiError.badRequest('Upload your resume before applying — consultancies need it to screen you.')
  }

  const job = await db.job.findUnique({
    where: { id: input.jobId },
    select: {
      id: true, title: true, status: true, expiresAt: true,
      mustSkills: true, goodSkills: true, minExpYears: true, maxExpYears: true,
      org: { select: { id: true, name: true, verificationStatus: true } },
    },
  })
  if (!job || job.org.verificationStatus !== 'VERIFIED') throw ApiError.notFound('This job is not available.')
  if (job.status !== 'OPEN' || (job.expiresAt && job.expiresAt < new Date())) {
    // PRD §23: "job closed while applying → clear message"
    throw new ApiError('JOB_NOT_OPEN', 'This job just stopped accepting applications.')
  }

  const match = computeMatch({
    seekerSkills: profile.skills,
    seekerExpYears: profile.experienceYears ?? 0,
    mustSkills: job.mustSkills,
    goodSkills: job.goodSkills,
    minExpYears: job.minExpYears,
    maxExpYears: job.maxExpYears,
  })

  let application
  try {
    application = await db.$transaction(async (tx) => {
      const app = await tx.application.create({
        data: {
          jobId: job.id,
          seekerId: profile.id,
          status: 'NEW',
          matchScore: match.score,
          seekerNote: input.seekerNote || null,
          expectedCtc: input.expectedCtc ?? null,
          events: { create: { toStatus: 'NEW', actorUserId: input.seekerUserId, note: 'Application submitted' } },
        },
      })
      await tx.job.update({ where: { id: job.id }, data: { applicationCount: { increment: 1 } } })
      return app
    })
  } catch (e) {
    if ((e as { code?: string }).code === 'P2002') {
      // PRD §23: duplicate application → friendly message
      throw new ApiError('DUPLICATE_APPLICATION', 'You’ve already applied to this job. Track it under My Applications.')
    }
    throw e
  }

  // Confirmation to seeker (PRD §16)
  await emitEvent({
    userId: input.seekerUserId,
    type: 'APPLICATION_CONFIRMED',
    title: `Application sent — ${job.title}`,
    body: `${job.org.name} has received your application. Verified consultancies typically respond within 3–5 working days.`,
    linkPath: `/seeker/applications/${application.id}`,
  })
  // New-application ping to org members (PRD §16)
  const members = await db.orgMembership.findMany({ where: { orgId: job.org.id }, select: { userId: true } })
  await Promise.all(
    members.map((m) =>
      emitEvent({
        userId: m.userId,
        type: 'NEW_APPLICATION',
        title: `New application — ${job.title}`,
        body: `${profile.user.fullName} applied (${match.score}% match).`,
        linkPath: `/consultancy/jobs/${job.id}/pipeline`,
      }),
    ),
  )
  await audit({ actorUserId: input.seekerUserId, action: 'application.created', entityType: 'application', entityId: application.id, newValue: { jobId: job.id, matchScore: match.score } })
  return { applicationId: application.id, matchScore: match.score }
}

// ── Seeker views (FR-15: My Applications + timeline) ────────────────────────

export async function listMyApplications(seekerUserId: string) {
  const profile = await db.seekerProfile.findUnique({ where: { userId: seekerUserId }, select: { id: true } })
  if (!profile) return []
  return db.application.findMany({
    where: { seekerId: profile.id },
    orderBy: { updatedAt: 'desc' },
    select: {
      id: true, status: true, appliedAt: true, updatedAt: true, matchScore: true, lastStatusChangeAt: true,
      job: {
        select: {
          id: true, title: true, locations: true, jobType: true, status: true,
          salaryDisclosed: true, salaryMin: true, salaryMax: true,
          org: { select: { name: true, slug: true, city: true } },
        },
      },
    },
  })
}

export async function getMyApplication(seekerUserId: string, applicationId: string) {
  const app = await db.application.findFirst({
    where: { id: applicationId, seeker: { userId: seekerUserId } },
    select: {
      id: true, status: true, appliedAt: true, updatedAt: true, lastStatusChangeAt: true,
      matchScore: true, seekerNote: true, expectedCtc: true, rejectionReason: true, withdrawnReason: true,
      job: {
        select: {
          id: true, title: true, description: true, locations: true, jobType: true, status: true,
          minExpYears: true, maxExpYears: true, salaryDisclosed: true, salaryMin: true, salaryMax: true,
          org: { select: { name: true, slug: true, city: true, state: true } },
        },
      },
      // Seeker-visible history: status changes only, WITHOUT internal notes (PRD §8:
      // notes are consultancy-internal). Rejection reason IS shown per FR transparency.
      events: { orderBy: { createdAt: 'asc' }, select: { id: true, fromStatus: true, toStatus: true, createdAt: true } },
      interview: { select: { scheduledAt: true, mode: true, detail: true, note: true } },
      placement: { select: { recruiterConfirmedAt: true, seekerConfirmedAt: true } },
    },
  })
  if (!app) throw ApiError.notFound('Application not found.')
  return app
}

export async function withdrawApplication(seekerUserId: string, applicationId: string, reason?: string) {
  const app = await db.application.findFirst({
    where: { id: applicationId, seeker: { userId: seekerUserId } },
    include: { job: { select: { id: true, title: true, orgId: true } }, seeker: { include: { user: { select: { fullName: true } } } } },
  })
  if (!app) throw ApiError.notFound('Application not found.')
  if ((TERMINAL_STATUSES as readonly string[]).includes(app.status)) {
    throw ApiError.conflict('This application is already closed.')
  }

  await db.$transaction([
    db.application.update({
      where: { id: applicationId },
      data: { status: 'WITHDRAWN', lastStatusChangeAt: new Date(), withdrawnReason: reason || null, version: { increment: 1 } },
    }),
    db.applicationEvent.create({
      data: { applicationId, fromStatus: app.status, toStatus: 'WITHDRAWN', actorUserId: seekerUserId, note: reason || null },
    }),
  ])

  const members = await db.orgMembership.findMany({ where: { orgId: app.job.orgId }, select: { userId: true } })
  await Promise.all(
    members.map((m) =>
      emitEvent({
        userId: m.userId,
        type: 'CANDIDATE_WITHDRAWN',
        title: `Candidate withdrew — ${app.job.title}`,
        body: `${app.seeker.user.fullName} withdrew their application.`,
        linkPath: `/consultancy/jobs/${app.job.id}/pipeline`,
      }),
    ),
  )
  await audit({ actorUserId: seekerUserId, action: 'application.withdrawn', entityType: 'application', entityId: applicationId })
}

// ── Consultancy pipeline (FR-12..FR-14) ─────────────────────────────────────

const candidateCardSelect = {
  id: true, status: true, matchScore: true, tags: true, appliedAt: true, lastStatusChangeAt: true, updatedAt: true, version: true,
  expectedCtc: true, rejectionReason: true,
  seeker: {
    select: {
      id: true, headline: true, skills: true, experienceYears: true, currentLocation: true,
      noticePeriodDays: true, resumeFileKey: true,
      user: { select: { fullName: true, email: true, phone: true } },
    },
  },
  job: { select: { id: true, title: true } },
  _count: { select: { notes: true } },
} satisfies Prisma.ApplicationSelect

export async function getPipeline(orgId: string, opts: { jobId?: string; q?: string; tag?: string }) {
  const where: Prisma.ApplicationWhereInput = {
    job: { orgId },
    ...(opts.jobId && { jobId: opts.jobId }),
    ...(opts.tag && { tags: { has: opts.tag } }),
    ...(opts.q && {
      OR: [
        { seeker: { user: { fullName: { contains: opts.q, mode: 'insensitive' } } } },
        { seeker: { skills: { hasSome: [opts.q] } } },
        { seeker: { headline: { contains: opts.q, mode: 'insensitive' } } },
      ],
    }),
  }
  const applications = await db.application.findMany({
    where,
    select: candidateCardSelect,
    orderBy: { updatedAt: 'desc' },
    take: 500,
  })
  return applications.map(({ _count, ...a }) => ({ ...a, noteCount: _count.notes }))
}

export async function getCandidateDetail(orgId: string, applicationId: string) {
  const app = await db.application.findFirst({
    where: { id: applicationId, job: { orgId } },
    include: {
      seeker: {
        select: {
          id: true, headline: true, summary: true, skills: true, experienceYears: true,
          currentLocation: true, preferredLocations: true, expectedCtcMin: true, expectedCtcMax: true,
          currentCtc: true, noticePeriodDays: true, resumeFileKey: true, resumeFileName: true,
          parsedData: true, completenessScore: true,
          user: { select: { fullName: true, email: true, phone: true } },
        },
      },
      job: { select: { id: true, title: true, mustSkills: true, goodSkills: true, minExpYears: true, maxExpYears: true } },
      interview: { select: { scheduledAt: true, mode: true, detail: true, note: true } },
      events: {
        orderBy: { createdAt: 'asc' },
        include: { actor: { select: { fullName: true } } },
      },
      notes: {
        orderBy: { createdAt: 'desc' },
        include: { author: { select: { id: true, fullName: true } } },
      },
    },
  })
  if (!app) throw ApiError.notFound('Application not found.')
  const matchDetail = computeMatch({
    seekerSkills: app.seeker.skills,
    seekerExpYears: app.seeker.experienceYears ?? 0,
    mustSkills: app.job.mustSkills,
    goodSkills: app.job.goodSkills,
    minExpYears: app.job.minExpYears,
    maxExpYears: app.job.maxExpYears,
  })
  return { ...app, matchDetail }
}

export interface StatusChangeInput {
  status: ApplicationStatus
  note?: string
  rejectionReason?: RejectionReason
  expectedVersion?: number
}

export async function changeStatus(opts: {
  orgId: string
  actorUserId: string
  applicationId: string
  input: StatusChangeInput
}) {
  const { input } = opts
  const app = await db.application.findFirst({
    where: { id: opts.applicationId, job: { orgId: opts.orgId } },
    include: {
      job: { select: { id: true, title: true } },
      seeker: { select: { userId: true, user: { select: { fullName: true } } } },
    },
  })
  if (!app) throw ApiError.notFound('Application not found.')

  if ((TERMINAL_STATUSES as readonly string[]).includes(app.status)) {
    throw ApiError.conflict(`This application is already ${STATUS_META[app.status as keyof typeof STATUS_META].shortLabel.toLowerCase()} and can’t be moved.`)
  }
  if (app.status === input.status) {
    return { application: app, unchanged: true }
  }
  if (input.status === 'REJECTED' && !input.rejectionReason) {
    throw new ApiError('VALIDATION_ERROR', 'A rejection reason is required.', [{ path: 'rejectionReason', message: 'Required' }])
  }

  // Optimistic concurrency (PRD §23): conditional update on version.
  await db.$transaction(async (tx) => {
    const result = await tx.application.updateMany({
      where: { id: app.id, version: app.version, AND: input.expectedVersion === undefined ? [] : [{ version: input.expectedVersion }] },
      data: {
        status: input.status,
        version: { increment: 1 },
        lastStatusChangeAt: new Date(),
        ...(input.status === 'REJECTED'
          ? { rejectionReason: input.rejectionReason, rejectionNote: input.note || null }
          : {}),
      },
    })
    if (result.count === 0) {
      const fresh = await tx.application.findUnique({
        where: { id: app.id }, select: { status: true, version: true, updatedAt: true },
      })
      throw new ApiError('STALE_UPDATE', 'A teammate updated this candidate just now. Refreshed the latest status for you.', { current: fresh })
    }
    await tx.applicationEvent.create({
      data: {
        applicationId: app.id, fromStatus: app.status, toStatus: input.status,
        actorUserId: opts.actorUserId,
        note: input.note || (input.status === 'REJECTED' ? input.rejectionReason : null),
      },
    })
    if (input.status === 'JOINED') {
      const confirmation = { recruiterConfirmedAt: new Date(), recruiterUserId: opts.actorUserId }
      await tx.placementConfirmation.upsert({
        where: { applicationId: app.id },
        create: { applicationId: app.id, ...confirmation },
        update: confirmation,
      })
    }
  })

  // Seeker-facing status notification (PRD §16). Copy is stage-aware.
  const meta = STATUS_META[input.status as keyof typeof STATUS_META]
  await emitEvent({
    userId: app.seeker.userId,
    type: 'STATUS_CHANGED',
    title: `${app.job.title}: ${meta.label}`,
    body: meta.seekerHint,
    linkPath: `/seeker/applications/${app.id}`,
  })
  await audit({
    actorUserId: opts.actorUserId, action: 'application.status_changed', entityType: 'application', entityId: app.id,
    oldValue: { status: app.status }, newValue: { status: input.status, reason: input.rejectionReason ?? null },
  })

  const updated = await db.application.findUnique({ where: { id: app.id }, select: { id: true, status: true, version: true, updatedAt: true } })
  return { application: updated!, unchanged: false }
}

export async function addNote(orgId: string, actorUserId: string, applicationId: string, body: string) {
  const app = await db.application.findFirst({ where: { id: applicationId, job: { orgId } }, select: { id: true } })
  if (!app) throw ApiError.notFound('Application not found.')
  return db.applicationNote.create({
    data: { applicationId, authorUserId: actorUserId, body },
    include: { author: { select: { id: true, fullName: true } } },
  })
}

export async function setTags(orgId: string, actorUserId: string, applicationId: string, tags: string[]) {
  const app = await db.application.findFirst({ where: { id: applicationId, job: { orgId } }, select: { id: true } })
  if (!app) throw ApiError.notFound('Application not found.')
  const clean = Array.from(new Set(tags.map((t) => t.trim()).filter(Boolean))).slice(0, 10)
  await db.application.update({ where: { id: applicationId }, data: { tags: clean } })
  await audit({ actorUserId, action: 'application.tags_set', entityType: 'application', entityId: applicationId, newValue: { tags: clean } })
  return clean
}

/** Bulk stage move / tag (FR-14). Returns per-item outcome; partial success OK. */
export async function bulkAction(opts: {
  orgId: string
  actorUserId: string
  applicationIds: string[]
  action: 'move' | 'tag'
  status?: ApplicationStatus
  rejectionReason?: RejectionReason
  tag?: string
}) {
  const results: Array<{ id: string; ok: boolean; error?: string }> = []
  for (const id of opts.applicationIds) {
    try {
      if (opts.action === 'move') {
        if (!opts.status) throw ApiError.badRequest('Status required for move.')
        await changeStatus({
          orgId: opts.orgId, actorUserId: opts.actorUserId, applicationId: id,
          input: { status: opts.status, rejectionReason: opts.rejectionReason },
        })
      } else {
        const app = await db.application.findFirst({ where: { id, job: { orgId: opts.orgId } }, select: { tags: true } })
        if (!app) throw ApiError.notFound()
        if (opts.tag && !app.tags.includes(opts.tag)) {
          await db.application.update({ where: { id }, data: { tags: [...app.tags, opts.tag].slice(0, 10) } })
        }
      }
      results.push({ id, ok: true })
    } catch (e) {
      results.push({ id, ok: false, error: e instanceof ApiError ? e.message : 'Failed' })
    }
  }
  return results
}

// ── Talent search (FR: consultancy searches applied candidates + opt-in pool) ─

export async function talentSearch(orgId: string, params: z.infer<typeof talentSearchSchema>) {
  const skills = params.skills == null ? [] : Array.isArray(params.skills) ? params.skills : [params.skills]
  const where = buildTalentWhere({
    orgId,
    scope: params.scope,
    q: params.q,
    skills,
    expMin: params.expMin,
    expMax: params.expMax,
    location: params.location,
    noticeMaxDays: params.noticeMaxDays,
  }) as Prisma.SeekerProfileWhereInput

  const [total, profiles] = await Promise.all([
    db.seekerProfile.count({ where }),
    db.seekerProfile.findMany({
      where,
      select: {
        id: true, headline: true, skills: true, experienceYears: true, currentLocation: true,
        preferredLocations: true, noticePeriodDays: true, expectedCtcMin: true, expectedCtcMax: true,
        resumeFileKey: true, poolOptIn: true, completenessScore: true,
        user: { select: { fullName: true } },
        applications: { where: { job: { orgId } }, select: { id: true, status: true, job: { select: { title: true } } } },
      },
      orderBy: { updatedAt: 'desc' },
      skip: (params.page - 1) * params.limit,
      take: params.limit,
    }),
  ])
  return { profiles, total, page: params.page, pages: Math.max(1, Math.ceil(total / params.limit)) }
}

// ── CSV export (FR-21) ──────────────────────────────────────────────────────

export async function exportApplicationsCsv(orgId: string, jobId?: string): Promise<string> {
  const apps = await db.application.findMany({
    where: { job: { orgId }, ...(jobId && { jobId }) },
    include: {
      job: { select: { title: true } },
      seeker: { select: { experienceYears: true, currentLocation: true, skills: true, user: { select: { fullName: true, email: true, phone: true } } } },
    },
    orderBy: { createdAt: 'desc' },
    take: 5000,
  })
  const esc = (v: unknown) => {
    const s = v == null ? '' : String(v)
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
  }
  const header = ['Candidate', 'Email', 'Phone', 'Job', 'Status', 'Match %', 'Experience (yrs)', 'Location', 'Skills', 'Tags', 'Applied on', 'Last update', 'Rejection reason']
  const rows = apps.map((a) =>
    [
      a.seeker.user.fullName, a.seeker.user.email ?? '', a.seeker.user.phone ?? '',
      a.job.title, a.status, a.matchScore ?? '', a.seeker.experienceYears ?? '',
      a.seeker.currentLocation ?? '', a.seeker.skills.join('; '), a.tags.join('; '),
      a.appliedAt.toISOString().slice(0, 10), a.lastStatusChangeAt.toISOString().slice(0, 10), a.rejectionReason ?? '',
    ].map(esc).join(','),
  )
  return [header.join(','), ...rows].join('\n')
}
