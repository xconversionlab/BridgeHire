import { z } from 'zod'
import { handler, ok, parseBody, clientIp } from '@/server/http'
import { requireAdmin } from '@/server/auth/guards'
import { setUserSuspended } from '@/server/services/admin'

export const POST = handler<{ params: Promise<{ id: string }> }>(async (req, ctx) => {
  const { id } = await ctx.params
  const admin = await requireAdmin()
  const { suspended } = await parseBody(req, z.object({ suspended: z.boolean() }))
  await setUserSuspended(admin.id, id, suspended, clientIp(req))
  return ok({ suspended })
})
