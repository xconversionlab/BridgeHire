import { handler, ok } from '@/server/http'
import { requireRole } from '@/server/auth/guards'
import { listMyApplications } from '@/server/services/applications'

export const GET = handler(async () => {
  const user = await requireRole('SEEKER')
  return ok(await listMyApplications(user.id))
})
