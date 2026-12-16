import type { Prisma } from '@prisma/client'
import { db } from '../db'
import { ApiError } from '../errors'
import { audit } from '../audit'
import { emitEvent, emitToMany } from '../notify'
import { DEFAULT_SUBSCRIPTION_CONFIG, type SubscriptionConfig, type PlanDefinition } from '@/lib/plans'

const SETTINGS_KEY = 'subscriptions'

export async function saveJob(seekerUserId: string, jobId: string) {
  const profile = await db.seekerProfile.findUnique({ where: { userId: seekerUserId }, select: { id: true } })
  if (!profile) throw ApiError.notFound('Complete your profile before saving jobs.')
  const job = await db.job.findFirst({
    where: {
      id: jobId,
      status: 'OPEN',
      org: { verificationStatus: 'VERIFIED' },
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
    select: { id: true },
  })
  if (!job) throw ApiError.notFound('This job is not available to save.')
  await db.savedJob.upsert({
    where: { seekerId_jobId: { seekerId: profile.id, jobId } },
    create: { seekerId: profile.id, jobId },
    update: {},
  })
  return { saved: true }
}

export async function unsaveJob(seekerUserId: string, jobId: string) {
  const profile = await db.seekerProfile.findUnique({ where: { userId: seekerUserId }, select: { id: true } })
  if (!profile) return { saved: false }
  await db.savedJob.deleteMany({ where: { seekerId: profile.id, jobId } })
  return { saved: false }
}

export async function listSavedJobs(seekerUserId: string) {
  const profile = await db.seekerProfile.findUnique({ where: { userId: seekerUserId }, select: { id: true } })
  if (!profile) return []
  const rows = await db.savedJob.findMany({
    where: { seekerId: profile.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: {
      job: {
        select: {
          id: true, title: true, locations: true, jobType: true, minExpYears: true, maxExpYears: true,
          salaryDisclosed: true, salaryMin: true, salaryMax: true, mustSkills: true, postedAt: true, status: true,
          expiresAt: true,
          org: { select: { name: true, slug: true, city: true, state: true, verificationStatus: true } },
        },
      },
    },
  })
  return rows
    .filter((row) => row.job.org.verificationStatus === 'VERIFIED' && row.job.status === 'OPEN' && (!row.job.expiresAt || row.job.expiresAt > new Date()))
    .map((row) => ({ savedAt: row.createdAt, job: row.job }))
}

export async function isJobSaved(seekerUserId: string, jobId: string) {
  const profile = await db.seekerProfile.findUnique({ where: { userId: seekerUserId }, select: { id: true } })
  if (!profile) return false
  const row = await db.savedJob.findUnique({ where: { seekerId_jobId: { seekerId: profile.id, jobId } }, select: { id: true } })
  return !!row
}

export async function scheduleInterview(opts: {
  orgId: string
  actorUserId: string
  applicationId: string
  scheduledAt: Date
  mode: 'VIDEO' | 'PHONE' | 'IN_PERSON'
  detail?: string
  note?: string
}) {
  if (opts.scheduledAt.getTime() < Date.now() - 5 * 60 * 1000) {
    throw ApiError.badRequest('Choose an interview time in the future.')
  }
  const app = await db.application.findFirst({
    where: { id: opts.applicationId, job: { orgId: opts.orgId } },
    include: { job: { select: { title: true } }, seeker: { select: { userId: true } } },
  })
  if (!app) throw ApiError.notFound('Application not found.')
  if (['REJECTED', 'WITHDRAWN', 'JOINED'].includes(app.status)) {
    throw ApiError.conflict('This application is already closed.')
  }

  const beforeInterview = app.status === 'NEW' || app.status === 'SCREENING' || app.status === 'SHORTLISTED'
  if (beforeInterview) {
    await db.application.update({
      where: { id: app.id },
      data: { status: 'INTERVIEW_SCHEDULED', version: { increment: 1 }, lastStatusChangeAt: new Date() },
    })
    await db.applicationEvent.create({
      data: {
        applicationId: app.id,
        fromStatus: app.status,
        toStatus: 'INTERVIEW_SCHEDULED',
        actorUserId: opts.actorUserId,
        note: 'Interview scheduled',
      },
    })
  }

  const interview = await db.interview.upsert({
    where: { applicationId: app.id },
    create: {
      applicationId: app.id,
      scheduledAt: opts.scheduledAt,
      mode: opts.mode,
      detail: opts.detail || null,
      note: opts.note || null,
      createdById: opts.actorUserId,
    },
    update: {
      scheduledAt: opts.scheduledAt,
      mode: opts.mode,
      detail: opts.detail || null,
      note: opts.note || null,
      createdById: opts.actorUserId,
    },
  })

  const when = opts.scheduledAt.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
  const where = opts.detail ? ` Details: ${opts.detail}.` : ''
  await emitEvent({
    userId: app.seeker.userId,
    type: 'STATUS_CHANGED',
    title: `Interview for ${app.job.title}`,
    body: `${when} · ${opts.mode === 'IN_PERSON' ? 'In person' : opts.mode === 'PHONE' ? 'Phone' : 'Video'}.${where}${opts.note ? ` ${opts.note}` : ''}`,
    linkPath: `/seeker/applications/${app.id}`,
  })
  await audit({
    actorUserId: opts.actorUserId,
    action: 'application.interview_scheduled',
    entityType: 'application',
    entityId: app.id,
    newValue: { scheduledAt: opts.scheduledAt.toISOString(), mode: opts.mode },
  })
  return interview
}

export async function confirmPlacement(seekerUserId: string, applicationId: string) {
  const app = await db.application.findFirst({
    where: { id: applicationId, seeker: { userId: seekerUserId } },
    include: { job: { select: { id: true, title: true, orgId: true } }, placement: true },
  })
  if (!app) throw ApiError.notFound('Application not found.')
  if (app.status !== 'JOINED' || !app.placement?.recruiterConfirmedAt) {
    throw ApiError.badRequest('You can confirm a placement after the consultancy records that you joined.')
  }
  if (app.placement.seekerConfirmedAt) return app.placement
  const updated = await db.placementConfirmation.update({
    where: { applicationId: app.id },
    data: { seekerConfirmedAt: new Date() },
  })
  const members = await db.orgMembership.findMany({ where: { orgId: app.job.orgId }, select: { userId: true } })
  await emitToMany(members.map((m) => m.userId), (userId) => ({
    userId,
    type: 'SYSTEM',
    title: `Placement confirmed — ${app.job.title}`,
    body: 'The candidate confirmed they joined. This now counts as a verified placement.',
    linkPath: `/consultancy/jobs/${app.job.id}/pipeline`,
  }))
  await audit({ actorUserId: seekerUserId, action: 'application.placement_confirmed', entityType: 'application', entityId: app.id })
  return updated
}

export async function getSubscriptionConfig(): Promise<SubscriptionConfig> {
  const row = await db.platformSetting.findUnique({ where: { key: SETTINGS_KEY } })
  if (!row) return DEFAULT_SUBSCRIPTION_CONFIG
  const value = row.value as Partial<SubscriptionConfig> | null
  if (!value || !Array.isArray(value.plans) || value.plans.length !== 3) return DEFAULT_SUBSCRIPTION_CONFIG
  return { billingEnabled: false, plans: value.plans as PlanDefinition[] }
}

export async function saveSubscriptionConfig(actorUserId: string, plans: PlanDefinition[]) {
  const value: SubscriptionConfig = { billingEnabled: false, plans }
  await db.platformSetting.upsert({
    where: { key: SETTINGS_KEY },
    create: { key: SETTINGS_KEY, value: value as unknown as Prisma.InputJsonValue },
    update: { value: value as unknown as Prisma.InputJsonValue },
  })
  await audit({ actorUserId, action: 'platform.subscriptions_updated', entityType: 'platform_setting', entityId: SETTINGS_KEY })
  return value
}

export async function listJobsForModeration() {
  return db.job.findMany({
    where: { status: { in: ['OPEN', 'PAUSED'] } },
    orderBy: { updatedAt: 'desc' },
    take: 100,
    select: {
      id: true, title: true, status: true, postedAt: true, expiresAt: true,
      org: { select: { name: true, slug: true, verificationStatus: true } },
      _count: { select: { flags: true, applications: true } },
    },
  })
}

export async function moderateJob(actorUserId: string, jobId: string, action: 'pause' | 'reopen' | 'close') {
  const job = await db.job.findUnique({ where: { id: jobId }, select: { id: true, title: true, status: true, orgId: true } })
  if (!job) throw ApiError.notFound('Job not found.')
  const status = action === 'pause' ? 'PAUSED' : action === 'reopen' ? 'OPEN' : 'CLOSED'
  if (action === 'reopen' && job.status !== 'PAUSED') throw ApiError.badRequest('Only a paused job can be reopened from here.')
  await db.job.update({
    where: { id: jobId },
    data: {
      status,
      ...(action === 'close' ? { closedAt: new Date() } : {}),
      ...(action === 'reopen' ? { postedAt: new Date() } : {}),
    },
  })
  await audit({ actorUserId, action: `job.moderated_${action}`, entityType: 'job', entityId: jobId, oldValue: { status: job.status }, newValue: { status } })
  return { id: job.id, status, title: job.title }
}

export function interviewLabel(mode: string) {
  if (mode === 'PHONE') return 'Phone'
  if (mode === 'IN_PERSON') return 'In person'
  return 'Video'
}
