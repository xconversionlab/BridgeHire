import { handler, ok } from '@/server/http'
import { requireAdmin } from '@/server/auth/guards'
import { platformStats } from '@/server/services/admin'
import { db } from '@/server/db'

/** Platform stats shaped for the admin overview (FR-22). */
export const GET = handler(async () => {
  await requireAdmin()
  const [raw, admins, jobsTotal] = await Promise.all([
    platformStats(),
    db.user.count({ where: { role: 'ADMIN', deletedAt: null } }),
    db.job.count(),
  ])
  const orgsByStatus = raw.orgs as Record<string, number>
  const verified = orgsByStatus['VERIFIED'] ?? 0
  const pending = orgsByStatus['PENDING'] ?? 0
  const rejected = orgsByStatus['REJECTED'] ?? 0
  const suspended = orgsByStatus['SUSPENDED'] ?? 0
  return ok({
    users: { total: raw.seekers + raw.consultants + admins, seekers: raw.seekers, consultancies: raw.consultants, admins },
    orgs: { total: verified + pending + rejected + suspended, verified, pending, rejected },
    jobs: { total: jobsTotal, open: raw.jobsOpen },
    applications: { total: raw.applications, placements: raw.placements },
    pendingVerifications: raw.pendingVerifications,
    openFlags: raw.openFlags,
  })
})
