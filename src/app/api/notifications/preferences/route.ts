import { handler, ok, parseBody } from '@/server/http'
import { requireUser } from '@/server/auth/guards'
import { notificationPrefsSchema } from '@/lib/validation'
import { updateNotificationPrefs } from '@/server/services/insights'

export const PATCH = handler(async (req) => {
  const user = await requireUser()
  const prefs = await parseBody(req, notificationPrefsSchema)
  await updateNotificationPrefs(user.id, prefs)
  return ok({ saved: true })
})
