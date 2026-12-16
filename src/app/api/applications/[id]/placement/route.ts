import { handler, ok } from '@/server/http'
import { requireRole } from '@/server/auth/guards'
import { confirmPlacement } from '@/server/services/engagement'

export const POST = handler<{ params: Promise<{ id: string }> }>(async (_req, ctx) => {
  const user = await requireRole('SEEKER')
  const { id } = await ctx.params
  return ok(await confirmPlacement(user.id, id))
})
