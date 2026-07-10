import { handler, ok } from '@/server/http'
import { requireRole } from '@/server/auth/guards'
import { getMyApplication } from '@/server/services/applications'

/** Seeker's application detail with status timeline (FR-15). */
export const GET = handler<{ params: Promise<{ id: string }> }>(async (_req, ctx) => {
  const { id } = await ctx.params
  const user = await requireRole('SEEKER')
  return ok(await getMyApplication(user.id, id))
})
