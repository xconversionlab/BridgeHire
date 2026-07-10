import { handler, ok } from '@/server/http'
import { requireRole } from '@/server/auth/guards'
import { seekerDashboard } from '@/server/services/insights'

export const GET = handler(async () => {
  const user = await requireRole('SEEKER')
  return ok(await seekerDashboard(user.id))
})
