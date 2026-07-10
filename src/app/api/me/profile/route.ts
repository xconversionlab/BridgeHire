import { handler, ok, parseBody } from '@/server/http'
import { requireRole } from '@/server/auth/guards'
import { seekerProfileSchema } from '@/lib/validation'
import { getMyProfile, updateProfile } from '@/server/services/seekers'

export const GET = handler(async () => {
  const user = await requireRole('SEEKER')
  return ok(await getMyProfile(user.id))
})

export const PATCH = handler(async (req) => {
  const user = await requireRole('SEEKER')
  const body = await parseBody(req, seekerProfileSchema)
  return ok(await updateProfile(user.id, body))
})
