import { handler, ok } from '@/server/http'
import { requireUser } from '@/server/auth/guards'
import { markAllNotificationsRead } from '@/server/services/insights'

export const POST = handler(async () => {
  const user = await requireUser()
  await markAllNotificationsRead(user.id)
  return ok({ read: true })
})
