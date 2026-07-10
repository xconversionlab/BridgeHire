import { z } from 'zod'
import { handler, ok, parseQuery } from '@/server/http'
import { requireVerifiedOrg } from '@/server/auth/guards'
import { getPipeline, } from '@/server/services/applications'
import { getOrgJob } from '@/server/services/jobs'

/** Per-job pipeline data (FR-12) — org-scoped: the job header + its candidates. */
export const GET = handler<{ params: Promise<{ id: string }> }>(async (req, ctx) => {
  const { id } = await ctx.params
  const orgCtx = await requireVerifiedOrg()
  const { q, tag } = parseQuery(req, z.object({ q: z.string().optional(), tag: z.string().optional() }))
  const [job, candidates] = await Promise.all([
    getOrgJob(orgCtx.org.id, id),
    getPipeline(orgCtx.org.id, { jobId: id, q, tag }),
  ])
  return ok({ job: { id: job.id, title: job.title, status: job.status }, candidates })
})
