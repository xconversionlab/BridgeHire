import { handler, ok, parseBody } from '@/server/http'
import { requireVerifiedOrg } from '@/server/auth/guards'
import { bulkActionSchema } from '@/lib/validation'
import { bulkAction } from '@/server/services/applications'

/** Bulk stage move / tag (FR-14). Partial success returns per-item outcomes. */
export const POST = handler(async (req) => {
  const orgCtx = await requireVerifiedOrg()
  const body = await parseBody(req, bulkActionSchema)
  const results = await bulkAction({
    orgId: orgCtx.org.id,
    actorUserId: orgCtx.user.id,
    applicationIds: body.applicationIds,
    action: body.action,
    status: body.status,
    rejectionReason: body.rejectionReason,
    tag: body.tag,
  })
  return ok({ results })
})
