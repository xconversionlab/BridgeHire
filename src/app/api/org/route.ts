import { handler, ok, parseBody, clientIp } from '@/server/http'
import { requireRole, requireOrgMember, requireOrgOwner } from '@/server/auth/guards'
import { orgCreateSchema, orgUpdateSchema } from '@/lib/validation'
import { createOrg, getOrgForMember, updateOrg } from '@/server/services/orgs'

export const POST = handler(async (req) => {
  const user = await requireRole('CONSULTANCY')
  const body = await parseBody(req, orgCreateSchema)
  const org = await createOrg(user.id, body, clientIp(req))
  return ok(await getOrgForMember(org.id), { status: 201 })
})

export const GET = handler(async () => {
  const ctx = await requireOrgMember()
  return ok({ ...(await getOrgForMember(ctx.org.id)), myOrgRole: ctx.orgRole, myRole: ctx.orgRole })
})

export const PATCH = handler(async (req) => {
  const ctx = await requireOrgOwner()
  const body = await parseBody(req, orgUpdateSchema)
  await updateOrg(ctx.org.id, ctx.user.id, body)
  return ok(await getOrgForMember(ctx.org.id))
})
