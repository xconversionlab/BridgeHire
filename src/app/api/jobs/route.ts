import { handler, ok, parseBody, parseQuery } from '@/server/http'
import { getSessionUser } from '@/server/auth/session'
import { requireVerifiedOrg } from '@/server/auth/guards'
import { jobSearchSchema, jobUpsertSchema } from '@/lib/validation'
import { createJob, searchPublicJobs } from '@/server/services/jobs'

/** Public job search (FR-10). Seekers get match decoration when signed in. */
export const GET = handler(async (req) => {
  const params = parseQuery(req, jobSearchSchema)
  const user = await getSessionUser()
  const result = await searchPublicJobs(params, user?.role === 'SEEKER' ? user.id : undefined)
  return ok(result)
})

/** Post a job — verified consultancies only (FR-9, §23 unverified → 403 NOT_VERIFIED). */
export const POST = handler(async (req) => {
  const ctx = await requireVerifiedOrg()
  const body = await parseBody(req, jobUpsertSchema)
  const job = await createJob(ctx.org.id, ctx.user.id, body)
  return ok(job, { status: 201 })
})
