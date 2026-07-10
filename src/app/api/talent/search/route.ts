import { handler, ok, parseQuery } from '@/server/http'
import { requireVerifiedOrg } from '@/server/auth/guards'
import { talentSearchSchema } from '@/lib/validation'
import { talentSearch } from '@/server/services/applications'

/** Talent search across applied candidates + opt-in pool (verified orgs only). */
export const GET = handler(async (req) => {
  const orgCtx = await requireVerifiedOrg()
  const params = parseQuery(req, talentSearchSchema)
  const { profiles, total, page, pages } = await talentSearch(orgCtx.org.id, params)
  // Decorate each profile with how the org can see it: their applicant vs pool opt-in.
  const results = profiles.map((p) => ({
    ...p,
    scope: p.applications.length > 0 ? ('applied' as const) : ('pool' as const),
  }))
  return ok({ results, total, page, pages })
})
