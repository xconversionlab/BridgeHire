import { handler, ok } from '@/server/http'
import { requireVerifiedOrg } from '@/server/auth/guards'
import { getCandidateDetail } from '@/server/services/applications'

export const GET = handler<{ params: Promise<{ id: string }> }>(async (_req, ctx) => {
  const { id } = await ctx.params
  const orgCtx = await requireVerifiedOrg()
  return ok(await getCandidateDetail(orgCtx.org.id, id))
})
