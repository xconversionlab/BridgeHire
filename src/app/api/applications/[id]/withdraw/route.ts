import { handler, ok, parseBody } from '@/server/http'
import { requireRole } from '@/server/auth/guards'
import { withdrawSchema } from '@/lib/validation'
import { withdrawApplication } from '@/server/services/applications'

export const POST = handler<{ params: Promise<{ id: string }> }>(async (req, ctx) => {
  const { id } = await ctx.params
  const user = await requireRole('SEEKER')
  const { reason } = await parseBody(req, withdrawSchema)
  await withdrawApplication(user.id, id, reason)
  return ok({ withdrawn: true })
})
