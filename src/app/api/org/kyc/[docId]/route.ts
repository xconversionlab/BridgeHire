import { handler, ok } from '@/server/http'
import { requireOrgOwner } from '@/server/auth/guards'
import { deleteKycDoc } from '@/server/services/orgs'

export const DELETE = handler<{ params: Promise<{ docId: string }> }>(async (_req, ctx) => {
  const { docId } = await ctx.params
  const orgCtx = await requireOrgOwner()
  await deleteKycDoc(orgCtx.org.id, orgCtx.user.id, docId)
  return ok({ deleted: true })
})
