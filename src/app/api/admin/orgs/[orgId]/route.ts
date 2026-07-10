import { handler, ok } from '@/server/http'
import { requireAdmin } from '@/server/auth/guards'
import { orgForReview } from '@/server/services/admin'

/** Full org review view — decrypted identifiers, admin-only (PRD §8/§13). */
export const GET = handler<{ params: Promise<{ orgId: string }> }>(async (_req, ctx) => {
  const { orgId } = await ctx.params
  await requireAdmin()
  return ok(await orgForReview(orgId))
})
