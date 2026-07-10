import { handler, ok, parseBody, clientIp } from '@/server/http'
import { requireRole } from '@/server/auth/guards'
import { applySchema } from '@/lib/validation'
import { applyToJob } from '@/server/services/applications'
import { rateLimit } from '@/server/rate-limit'

/** Apply to a job (FR-13). Duplicate → 409 DUPLICATE_APPLICATION (PRD §23). */
export const POST = handler(async (req) => {
  const user = await requireRole('SEEKER')
  rateLimit(`apply:${user.id}`, 30, 60 * 60 * 1000)
  rateLimit(`apply:ip:${clientIp(req)}`, 60, 60 * 60 * 1000)
  const body = await parseBody(req, applySchema)
  const result = await applyToJob({
    seekerUserId: user.id,
    jobId: body.jobId,
    seekerNote: body.seekerNote,
    expectedCtc: body.expectedCtc,
  })
  return ok({ id: result.applicationId, ...result }, { status: 201 })
})
