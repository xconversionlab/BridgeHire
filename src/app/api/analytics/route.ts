import { z } from 'zod'
import { subDays } from 'date-fns'
import { handler, ok, parseQuery } from '@/server/http'
import { requireVerifiedOrg } from '@/server/auth/guards'
import {
  funnelMetrics, velocityMetrics, trendMetrics, rejectionBreakdown, recruiterActivity,
} from '@/server/services/insights'
import { STATUS_META, REJECTION_REASONS, type AppStatus } from '@/lib/constants'

const rejectLabel = (v: string) => REJECTION_REASONS.find((r) => r.value === v)?.label ?? v

/**
 * One-shot analytics payload (FR-20/21): funnel + velocity + trend + rejections
 * + recruiters + headline totals, all decorated with display labels so the
 * client renders directly. Accepts either `days` (preset) or explicit from/to.
 */
export const GET = handler(async (req) => {
  const ctx = await requireVerifiedOrg()
  const q = parseQuery(
    req,
    z.object({
      days: z.coerce.number().int().min(1).max(730).optional(),
      from: z.coerce.date().optional(),
      to: z.coerce.date().optional(),
      jobId: z.string().uuid().optional(),
    }),
  )
  const to = q.to ?? new Date()
  const from = q.from ?? subDays(to, q.days ?? 30)
  const range = { from, to, jobId: q.jobId }

  const [funnelRaw, velocityRaw, trend, rejectionsRaw, recruiters] = await Promise.all([
    funnelMetrics(ctx.org.id, range),
    velocityMetrics(ctx.org.id, range),
    trendMetrics(ctx.org.id, range),
    rejectionBreakdown(ctx.org.id, range),
    recruiterActivity(ctx.org.id, range),
  ])

  const funnel = funnelRaw.funnel.map((f) => ({
    stage: f.stage,
    label: STATUS_META[f.stage as AppStatus].shortLabel,
    count: f.count,
  }))
  const velocity = velocityRaw.perStage.map((v) => ({
    stage: v.stage,
    label: STATUS_META[v.stage as AppStatus].shortLabel,
    avgDays: v.avgDays ?? 0,
  }))
  const rejections = rejectionsRaw.map((r) => ({ reason: r.reason, label: rejectLabel(r.reason), count: r.count }))
  const recruitersOut = recruiters.map((r) => ({ id: r.userId, name: r.name, moves: r.actions, placements: r.placements }))

  const applications = trend.reduce((s, t) => s + t.applications, 0)
  const placements = velocityRaw.placements
  const showRate = applications >= 10
  const totals = {
    applications,
    placements,
    avgTimeToPlace: velocityRaw.avgTimeToJoin,
    conversionRate: showRate ? Math.round((placements / applications) * 100) : null,
    rateHiddenReason: showRate ? null : 'Shown after 10 applications so a new consultancy is not judged on a tiny sample.',
  }

  const trendOut = trend.map((t) => ({ date: t.label, applications: t.applications, placements: t.placements }))

  return ok({ funnel, velocity, trend: trendOut, rejections, recruiters: recruitersOut, totals })
})
