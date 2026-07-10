import { handler, ok } from '@/server/http'
import { requireOrgMember } from '@/server/auth/guards'
import { listOrgJobs } from '@/server/services/jobs'

export const GET = handler(async () => {
  const ctx = await requireOrgMember()
  return ok(await listOrgJobs(ctx.org.id))
})
