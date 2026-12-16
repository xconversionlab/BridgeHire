import { handler, ok, parseBody } from '@/server/http'
import { requireRole } from '@/server/auth/guards'
import { savedJobSchema } from '@/lib/validation'
import { listSavedJobs, saveJob } from '@/server/services/engagement'

export const GET = handler(async () => {
  const user = await requireRole('SEEKER')
  return ok(await listSavedJobs(user.id))
})

export const POST = handler(async (req) => {
  const user = await requireRole('SEEKER')
  const { jobId } = await parseBody(req, savedJobSchema)
  return ok(await saveJob(user.id, jobId))
})
