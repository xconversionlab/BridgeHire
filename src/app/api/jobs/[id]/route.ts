import { handler, ok, parseBody } from '@/server/http'
import { getSessionUser } from '@/server/auth/session'
import { requireVerifiedOrg } from '@/server/auth/guards'
import { jobUpsertSchema } from '@/lib/validation'
import { getPublicJob, getOrgJob, updateJob, closeJob } from '@/server/services/jobs'

export const GET = handler<{ params: Promise<{ id: string }> }>(async (_req, ctx) => {
  const { id } = await ctx.params
  const user = await getSessionUser()
  // Org members get their own (draft-inclusive) view of their job
  if (user?.role === 'CONSULTANCY') {
    try {
      const orgCtx = await requireVerifiedOrg().catch(() => null)
      if (orgCtx) {
        const own = await getOrgJob(orgCtx.org.id, id).catch(() => null)
        if (own) return ok({ ...own, isOwn: true })
      }
    } catch { /* fall through to public view */ }
  }
  const job = await getPublicJob(id, user?.role === 'SEEKER' ? user.id : undefined)
  return ok(job)
})

export const PATCH = handler<{ params: Promise<{ id: string }> }>(async (req, ctx) => {
  const { id } = await ctx.params
  const orgCtx = await requireVerifiedOrg()
  const body = await parseBody(req, jobUpsertSchema.innerType().innerType().innerType().partial())
  return ok(await updateJob(orgCtx.org.id, orgCtx.user.id, id, body))
})

/** DELETE = close (jobs are never hard-deleted; history is business record). */
export const DELETE = handler<{ params: Promise<{ id: string }> }>(async (_req, ctx) => {
  const { id } = await ctx.params
  const orgCtx = await requireVerifiedOrg()
  return ok(await closeJob(orgCtx.org.id, orgCtx.user.id, id, false))
})
