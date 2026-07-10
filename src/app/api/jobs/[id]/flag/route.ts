import { handler, ok, parseBody } from '@/server/http'
import { requireUser } from '@/server/auth/guards'
import { flagJobSchema } from '@/lib/validation'
import { flagJob } from '@/server/services/admin'

export const POST = handler<{ params: Promise<{ id: string }> }>(async (req, ctx) => {
  const { id } = await ctx.params
  const user = await requireUser()
  const body = await parseBody(req, flagJobSchema)
  await flagJob({ jobId: id, reporterUserId: user.id, reason: body.reason, note: body.note })
  return ok({ flagged: true })
})
