import { handler, ok, parseBody, clientIp } from '@/server/http'
import { requireRole } from '@/server/auth/guards'
import { privacySettingsSchema } from '@/lib/validation'
import { setPoolOptIn } from '@/server/services/seekers'

export const PATCH = handler(async (req) => {
  const user = await requireRole('SEEKER')
  const { poolOptIn } = await parseBody(req, privacySettingsSchema)
  await setPoolOptIn(user.id, poolOptIn, clientIp(req))
  return ok({ poolOptIn })
})
