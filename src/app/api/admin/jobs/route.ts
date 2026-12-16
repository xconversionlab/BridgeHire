import { handler, ok } from '@/server/http'
import { requireAdmin } from '@/server/auth/guards'
import { listJobsForModeration } from '@/server/services/engagement'

export const GET = handler(async () => {
  await requireAdmin()
  return ok(await listJobsForModeration())
})
