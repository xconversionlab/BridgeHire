import { z } from 'zod'
import { handler, ok, parseBody } from '@/server/http'
import { requireVerifiedOrg } from '@/server/auth/guards'
import { closeJob } from '@/server/services/jobs'

export const POST = handler<{ params: Promise<{ id: string }> }>(async (req, ctx) => {
  const { id } = await ctx.params
  const orgCtx = await requireVerifiedOrg()
  const { filled } = await parseBody(req, z.object({ filled: z.boolean().default(false) }))
  return ok(await closeJob(orgCtx.org.id, orgCtx.user.id, id, filled))
})
