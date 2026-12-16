import type { Prisma } from '@prisma/client'
import { differenceInCalendarDays, subDays, startOfDay, format } from 'date-fns'
import { db } from '../db'
import { PIPELINE_STAGES, STALE_STATUS_DAYS } from '@/lib/constants'
import { emitToMany } from '../notify'

/**
 * Notifications (FR-16/FR-17) + role dashboards (FR-18/FR-19) + analytics (FR-20/FR-21).
 * Analytics derive from the immutable application_events log — funnel
 * conversion, time-in-stage velocity, trends and per-recruiter activity.
 */

// ── Notifications ───────────────────────────────────────────────────────────

export async function listNotifications(userId: string, opts: { unreadOnly?: boolean; limit?: number }) {
  const [items, unreadCount] = await Promise.all([
    db.notification.findMany({
      where: { userId, ...(opts.unreadOnly && { isRead: false }) },
      orderBy: { createdAt: 'desc' },
      take: opts.limit ?? 30,
    }),
    db.notification.count({ where: { userId, isRead: false } }),
  ])
  return { items, unreadCount }
}

export async function markNotificationRead(userId: string, id: string) {
  await db.notification.updateMany({ where: { id, userId, isRead: false }, data: { isRead: true } })
}

export async function markAllNotificationsRead(userId: string) {
  await db.notification.updateMany({ where: { userId, isRead: false }, data: { isRead: true } })
}

export async function updateNotificationPrefs(userId: string, prefs: Record<string, { inApp: boolean; email: boolean }>) {
  await db.user.update({ where: { id: userId }, data: { notificationPrefs: prefs as Prisma.InputJsonValue } })
}

// ── Seeker dashboard (FR-18) ────────────────────────────────────────────────

export async function seekerDashboard(userId: string) {
  const profile = await db.seekerProfile.findUnique({
    where: { userId },
    select: { id: true, completenessScore: true, skills: true, experienceYears: true, resumeFileKey: true, parseStatus: true },
  })
  if (!profile) return null

  const [statusGroups, recent] = await Promise.all([
    db.application.groupBy({ by: ['status'], where: { seekerId: profile.id }, _count: true }),
    db.application.findMany({
      where: { seekerId: profile.id },
      orderBy: { updatedAt: 'desc' },
      take: 5,
      select: {
        id: true, status: true, updatedAt: true,
        job: { select: { title: true, org: { select: { name: true } } } },
      },
    }),
  ])
  const counts = Object.fromEntries(statusGroups.map((g) => [g.status, g._count]))
  const active = statusGroups.filter((g) => !['JOINED', 'REJECTED', 'WITHDRAWN'].includes(g.status)).reduce((s, g) => s + g._count, 0)
  return { profile, counts, active, recent }
}

// ── Consultancy dashboard (FR-19) ───────────────────────────────────────────

export async function consultancyDashboard(orgId: string) {
  const now = new Date()
  const thirtyAgo = subDays(now, 30)
  const staleBefore = subDays(now, STALE_STATUS_DAYS)
  const activeStatuses = ['NEW', 'SCREENING', 'SHORTLISTED', 'INTERVIEW_SCHEDULED', 'INTERVIEWED', 'OFFER_EXTENDED', 'OFFER_ACCEPTED'] as const
  const [openJobs, statusGroups, newThisWeek, expiring, recentApps, placements30, confirmedPlacements, staleApps] = await Promise.all([
    db.job.count({ where: { orgId, status: 'OPEN' } }),
    db.application.groupBy({ by: ['status'], where: { job: { orgId } }, _count: true }),
    db.application.count({ where: { job: { orgId }, createdAt: { gte: subDays(now, 7) } } }),
    db.job.findMany({
      where: { orgId, status: 'OPEN', expiresAt: { gte: now, lte: subDays(now, -7) } },
      select: { id: true, title: true, expiresAt: true },
      take: 5,
    }),
    db.application.findMany({
      where: { job: { orgId } },
      orderBy: { createdAt: 'desc' },
      take: 6,
      select: {
        id: true, status: true, matchScore: true, createdAt: true,
        seeker: { select: { user: { select: { fullName: true } } } },
        job: { select: { id: true, title: true } },
      },
    }),
    db.application.count({ where: { job: { orgId }, status: 'JOINED', updatedAt: { gte: thirtyAgo } } }),
    db.placementConfirmation.count({
      where: { application: { job: { orgId } }, recruiterConfirmedAt: { not: null }, seekerConfirmedAt: { not: null } },
    }),
    db.application.findMany({
      where: { job: { orgId }, status: { in: [...activeStatuses] }, lastStatusChangeAt: { lt: staleBefore } },
      orderBy: { lastStatusChangeAt: 'asc' },
      take: 8,
      select: {
        id: true, status: true, lastStatusChangeAt: true,
        seeker: { select: { user: { select: { fullName: true } } } },
        job: { select: { id: true, title: true } },
      },
    }),
  ])
  const counts = Object.fromEntries(statusGroups.map((g) => [g.status, g._count]))
  const totalApplications = statusGroups.reduce((s, g) => s + g._count, 0)
  const needsAction = (counts['NEW'] ?? 0) + (counts['SCREENING'] ?? 0)
  await remindConsultancy(orgId, { expiring, staleCount: staleApps.length }).catch(() => undefined)
  return {
    openJobs, counts, totalApplications, newThisWeek, needsAction, expiring, recentApps,
    placements30, confirmedPlacements, staleApps,
  }
}

async function remindConsultancy(orgId: string, input: { expiring: { id: string; title: string }[]; staleCount: number }) {
  const members = await db.orgMembership.findMany({ where: { orgId }, select: { userId: true } })
  if (members.length === 0) return
  const since = subDays(new Date(), 1)
  if (input.staleCount > 0) {
    const already = await db.notification.findFirst({
      where: {
        userId: { in: members.map((m) => m.userId) },
        type: 'SYSTEM',
        createdAt: { gte: since },
        metadata: { path: ['kind'], equals: 'stale_digest' },
      },
      select: { id: true },
    })
    if (!already) {
      await emitToMany(members.map((m) => m.userId), (userId) => ({
        userId,
        type: 'SYSTEM',
        title: input.staleCount === 1 ? '1 candidate is waiting on a status update' : `${input.staleCount} candidates are waiting on a status update`,
        body: `Nothing has changed for ${STALE_STATUS_DAYS} or more days. A short update keeps the journey honest.`,
        linkPath: '/consultancy',
        metadata: { kind: 'stale_digest', count: input.staleCount },
      }))
    }
  }
  for (const job of input.expiring) {
    const already = await db.notification.findFirst({
      where: {
        userId: { in: members.map((m) => m.userId) },
        type: 'JOB_EXPIRING',
        createdAt: { gte: subDays(new Date(), 3) },
        metadata: { path: ['jobId'], equals: job.id },
      },
      select: { id: true },
    })
    if (already) continue
    await emitToMany(members.map((m) => m.userId), (userId) => ({
      userId,
      type: 'JOB_EXPIRING',
      title: `“${job.title}” expires soon`,
      body: 'Renew or close it so candidates are not applying to a role that is about to disappear.',
      linkPath: `/consultancy/jobs/${job.id}/edit`,
      metadata: { jobId: job.id },
    }))
  }
}

// ── Analytics (FR-20/FR-21) ─────────────────────────────────────────────────

export interface AnalyticsRange {
  from: Date
  to: Date
  jobId?: string
}

export async function funnelMetrics(orgId: string, range: AnalyticsRange) {
  // A candidate "reached" a stage if any event moved them TO that stage (or beyond
  // counting is per-stage independent — standard recruiting funnel semantics).
  const events = await db.applicationEvent.findMany({
    where: {
      application: { job: { orgId, ...(range.jobId && { id: range.jobId }) }, createdAt: { gte: range.from, lte: range.to } },
    },
    select: { applicationId: true, toStatus: true },
  })
  const reached = new Map<string, Set<string>>()
  for (const stage of PIPELINE_STAGES) reached.set(stage, new Set())
  reached.set('REJECTED', new Set())
  for (const e of events) {
    reached.get(e.toStatus)?.add(e.applicationId)
  }
  const funnel = PIPELINE_STAGES.map((stage, i) => {
    const count = reached.get(stage)!.size
    const prev = i === 0 ? count : reached.get(PIPELINE_STAGES[i - 1]!)!.size
    return { stage, count, conversionFromPrev: prev > 0 ? Math.round((count / prev) * 100) : null }
  })
  return { funnel, rejected: reached.get('REJECTED')!.size }
}

export async function velocityMetrics(orgId: string, range: AnalyticsRange) {
  // Avg days spent in each stage: time between consecutive events per application.
  const apps = await db.application.findMany({
    where: { job: { orgId, ...(range.jobId && { id: range.jobId }) }, createdAt: { gte: range.from, lte: range.to } },
    select: { id: true, status: true, events: { orderBy: { createdAt: 'asc' }, select: { toStatus: true, createdAt: true } } },
  })
  const totals = new Map<string, { days: number; n: number }>()
  const now = new Date()
  for (const app of apps) {
    for (let i = 0; i < app.events.length; i++) {
      const cur = app.events[i]!
      const next = app.events[i + 1]
      const end = next ? next.createdAt : ['JOINED', 'REJECTED', 'WITHDRAWN'].includes(app.status) ? cur.createdAt : now
      const days = Math.max(0, (end.getTime() - cur.createdAt.getTime()) / 86_400_000)
      if (['JOINED', 'REJECTED', 'WITHDRAWN'].includes(cur.toStatus)) continue
      const t = totals.get(cur.toStatus) ?? { days: 0, n: 0 }
      t.days += days
      t.n += 1
      totals.set(cur.toStatus, t)
    }
  }
  const perStage = PIPELINE_STAGES.filter((s) => s !== 'JOINED').map((stage) => {
    const t = totals.get(stage)
    return { stage, avgDays: t && t.n > 0 ? Number((t.days / t.n).toFixed(1)) : null }
  })

  // Time-to-join: JOINED events in range vs application submission date
  const joinEvents = await db.applicationEvent.findMany({
    where: {
      toStatus: 'JOINED',
      createdAt: { gte: range.from, lte: range.to },
      application: { job: { orgId, ...(range.jobId && { id: range.jobId }) } },
    },
    select: { createdAt: true, application: { select: { appliedAt: true } } },
  })
  const avgTimeToJoin =
    joinEvents.length > 0
      ? Number((joinEvents.reduce((s, e) => s + differenceInCalendarDays(e.createdAt, e.application.appliedAt), 0) / joinEvents.length).toFixed(1))
      : null
  return { perStage, avgTimeToJoin, placements: joinEvents.length }
}

export async function trendMetrics(orgId: string, range: AnalyticsRange) {
  const apps = await db.application.findMany({
    where: { job: { orgId, ...(range.jobId && { id: range.jobId }) }, createdAt: { gte: range.from, lte: range.to } },
    select: { createdAt: true },
  })
  const joins = await db.applicationEvent.findMany({
    where: { toStatus: 'JOINED', createdAt: { gte: range.from, lte: range.to }, application: { job: { orgId, ...(range.jobId && { id: range.jobId }) } } },
    select: { createdAt: true },
  })
  const days = Math.max(1, differenceInCalendarDays(range.to, range.from))
  const bucketBy = days > 92 ? 'week' : 'day'
  const key = (d: Date) => (bucketBy === 'day' ? format(startOfDay(d), 'd MMM') : `W${format(d, 'w')}`)
  const series = new Map<string, { label: string; applications: number; placements: number }>()
  for (let i = 0; i <= days; i += bucketBy === 'day' ? 1 : 7) {
    const d = subDays(range.to, days - i)
    const k = key(d)
    if (!series.has(k)) series.set(k, { label: k, applications: 0, placements: 0 })
  }
  for (const a of apps) { const k = key(a.createdAt); const b = series.get(k); if (b) b.applications++ }
  for (const j of joins) { const k = key(j.createdAt); const b = series.get(k); if (b) b.placements++ }
  return Array.from(series.values())
}

export async function rejectionBreakdown(orgId: string, range: AnalyticsRange) {
  const groups = await db.application.groupBy({
    by: ['rejectionReason'],
    where: {
      job: { orgId, ...(range.jobId && { id: range.jobId }) },
      status: 'REJECTED',
      rejectionReason: { not: null },
      updatedAt: { gte: range.from, lte: range.to },
    },
    _count: true,
  })
  return groups.map((g) => ({ reason: g.rejectionReason!, count: g._count })).sort((a, b) => b.count - a.count)
}

export async function recruiterActivity(orgId: string, range: AnalyticsRange) {
  const events = await db.applicationEvent.groupBy({
    by: ['actorUserId'],
    where: {
      actorUserId: { not: null },
      createdAt: { gte: range.from, lte: range.to },
      application: { job: { orgId } },
      actor: { membership: { is: { orgId } } },
    },
    _count: { _all: true },
  })
  const joins = await db.applicationEvent.groupBy({
    by: ['actorUserId'],
    where: {
      toStatus: 'JOINED', actorUserId: { not: null },
      createdAt: { gte: range.from, lte: range.to },
      application: { job: { orgId } },
    },
    _count: { _all: true },
  })
  const users = await db.user.findMany({
    where: { id: { in: events.map((e) => e.actorUserId!).filter(Boolean) } },
    select: { id: true, fullName: true },
  })
  const nameOf = new Map(users.map((u) => [u.id, u.fullName]))
  const joinsOf = new Map(joins.map((j) => [j.actorUserId, j._count._all]))
  return events
    .map((e) => ({ userId: e.actorUserId!, name: nameOf.get(e.actorUserId!) ?? 'Teammate', actions: e._count._all, placements: joinsOf.get(e.actorUserId) ?? 0 }))
    .sort((a, b) => b.actions - a.actions)
}
