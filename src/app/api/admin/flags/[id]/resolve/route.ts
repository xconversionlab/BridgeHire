import { z } from 'zod'
import { handler, ok, parseBody } from '@/server/http'
import { requireAdmin } from '@/server/auth/guards'
import { resolveFlag } from '@/server/services/admin'

export const POST = handler<{ params: Promise<{ id: string }> }>(async (req, ctx) => {
  const { id } = await ctx.params
  const admin = await requireAdmin()
  const { action, closeJob } = await parseBody(req, z.object({
    action: z.enum(['RESOLVED', 'DISMISSED']),
    closeJob: z.boolean().default(false),
  }))
  await resolveFlag(admin.id, id, action, closeJob)
  return ok({ resolved: true })
})
