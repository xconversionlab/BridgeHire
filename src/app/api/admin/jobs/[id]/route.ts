import { handler, ok, parseBody } from '@/server/http'
import { requireAdmin } from '@/server/auth/guards'
import { moderateJobSchema } from '@/lib/validation'
import { moderateJob } from '@/server/services/engagement'

export const POST = handler<{ params: Promise<{ id: string }> }>(async (req, ctx) => {
  const admin = await requireAdmin()
  const { id } = await ctx.params
  const body = await parseBody(req, moderateJobSchema)
  return ok(await moderateJob(admin.id, id, body.action))
})
