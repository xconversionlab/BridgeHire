import { handler, ok, parseBody, clientIp } from '@/server/http'
import { requireAdmin } from '@/server/auth/guards'
import { verifyOrgSchema } from '@/lib/validation'
import { decideVerification } from '@/server/services/admin'

export const POST = handler<{ params: Promise<{ orgId: string }> }>(async (req, ctx) => {
  const { orgId } = await ctx.params
  const admin = await requireAdmin()
  const body = await parseBody(req, verifyOrgSchema)
  return ok(await decideVerification({ adminUserId: admin.id, orgId, decision: body.decision, notes: body.notes, ip: clientIp(req) }))
})
