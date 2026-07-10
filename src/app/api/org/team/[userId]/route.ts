import { handler, ok } from '@/server/http'
import { requireOrgOwner } from '@/server/auth/guards'
import { removeTeammate } from '@/server/services/orgs'

export const DELETE = handler<{ params: Promise<{ userId: string }> }>(async (_req, ctx) => {
  const { userId } = await ctx.params
  const orgCtx = await requireOrgOwner()
  await removeTeammate(orgCtx.org.id, orgCtx.user.id, userId)
  return ok({ removed: true })
})
