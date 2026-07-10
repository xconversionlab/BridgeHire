import { handler, ok } from '@/server/http'
import { requireUser } from '@/server/auth/guards'
import { markNotificationRead } from '@/server/services/insights'

export const POST = handler<{ params: Promise<{ id: string }> }>(async (_req, ctx) => {
  const { id } = await ctx.params
  const user = await requireUser()
  await markNotificationRead(user.id, id)
  return ok({ read: true })
})
