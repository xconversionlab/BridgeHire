import { z } from 'zod'
import { handler, ok, parseQuery } from '@/server/http'
import { requireUser } from '@/server/auth/guards'
import { listNotifications } from '@/server/services/insights'

export const GET = handler(async (req) => {
  const user = await requireUser()
  const { unread, limit } = parseQuery(req, z.object({ unread: z.coerce.boolean().optional(), limit: z.coerce.number().int().min(1).max(100).optional() }))
  return ok(await listNotifications(user.id, { unreadOnly: unread, limit }))
})
