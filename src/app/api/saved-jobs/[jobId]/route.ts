import { handler, ok } from '@/server/http'
import { requireRole } from '@/server/auth/guards'
import { unsaveJob } from '@/server/services/engagement'

export const DELETE = handler<{ params: Promise<{ jobId: string }> }>(async (_req, ctx) => {
  const user = await requireRole('SEEKER')
  const { jobId } = await ctx.params
  return ok(await unsaveJob(user.id, jobId))
})
