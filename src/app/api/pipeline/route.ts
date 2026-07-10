import { z } from 'zod'
import { handler, ok, parseQuery } from '@/server/http'
import { requireVerifiedOrg } from '@/server/auth/guards'
import { getPipeline } from '@/server/services/applications'
import { listOrgJobs } from '@/server/services/jobs'

/** Global "My Candidates" pipeline across all org jobs (FR-12), plus job list for filtering. */
export const GET = handler(async (req) => {
  const orgCtx = await requireVerifiedOrg()
  const { jobId, q, tag } = parseQuery(req, z.object({ jobId: z.string().uuid().optional(), q: z.string().optional(), tag: z.string().optional() }))
  const [candidates, jobs] = await Promise.all([
    getPipeline(orgCtx.org.id, { jobId, q, tag }),
    listOrgJobs(orgCtx.org.id),
  ])
  return ok({ candidates, jobs: jobs.filter((j) => j.status === 'OPEN' || j.status === 'DRAFT').map((j) => ({ id: j.id, title: j.title })) })
})
