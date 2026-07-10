import { handler, ok } from '@/server/http'
import { requireOrgMember } from '@/server/auth/guards'
import { consultancyDashboard } from '@/server/services/insights'

export const GET = handler(async () => {
  const ctx = await requireOrgMember()
  return ok(await consultancyDashboard(ctx.org.id))
})
