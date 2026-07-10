import { z } from 'zod'
import { handler, ok, parseBody } from '@/server/http'
import { requireVerifiedOrg } from '@/server/auth/guards'
import { setTags } from '@/server/services/applications'

export const PATCH = handler<{ params: Promise<{ id: string }> }>(async (req, ctx) => {
  const { id } = await ctx.params
  const orgCtx = await requireVerifiedOrg()
  const { tags } = await parseBody(req, z.object({ tags: z.array(z.string().trim().min(1).max(30)).max(10) }))
  return ok({ tags: await setTags(orgCtx.org.id, orgCtx.user.id, id, tags) })
})
