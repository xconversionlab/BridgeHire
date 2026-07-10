import { handler, ok, parseBody } from '@/server/http'
import { requireVerifiedOrg } from '@/server/auth/guards'
import { statusChangeSchema } from '@/lib/validation'
import { changeStatus } from '@/server/services/applications'

/** Stage transition (FR-12/§9). Stale version → 409 STALE_UPDATE with fresh state. */
export const PATCH = handler<{ params: Promise<{ id: string }> }>(async (req, ctx) => {
  const { id } = await ctx.params
  const orgCtx = await requireVerifiedOrg()
  const body = await parseBody(req, statusChangeSchema)
  const result = await changeStatus({ orgId: orgCtx.org.id, actorUserId: orgCtx.user.id, applicationId: id, input: body })
  return ok(result)
})
