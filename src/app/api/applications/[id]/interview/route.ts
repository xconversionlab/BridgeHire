import { handler, ok, parseBody } from '@/server/http'
import { requireVerifiedOrg } from '@/server/auth/guards'
import { interviewSchema } from '@/lib/validation'

export const POST = handler<{ params: Promise<{ id: string }> }>(async (req, ctx) => {
  const { id } = await ctx.params
  const orgCtx = await requireVerifiedOrg()
  const body = await parseBody(req, interviewSchema)
  const { scheduleInterview } = await import('@/server/services/engagement')
  return ok(await scheduleInterview({
    orgId: orgCtx.org.id,
    actorUserId: orgCtx.user.id,
    applicationId: id,
    scheduledAt: body.scheduledAt,
    mode: body.mode,
    detail: body.detail || undefined,
    note: body.note || undefined,
  }))
})
