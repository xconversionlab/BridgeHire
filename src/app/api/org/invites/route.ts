import { handler, ok, parseBody } from '@/server/http'
import { requireOrgMember, requireOrgOwner } from '@/server/auth/guards'
import { inviteSchema } from '@/lib/validation'
import { inviteTeammate, getTeam } from '@/server/services/orgs'

/** Team roster + pending invites (FR-05). Any member can view; only owners invite. */
export const GET = handler(async () => {
  const ctx = await requireOrgMember()
  return ok(await getTeam(ctx.org.id, ctx.user.id))
})

export const POST = handler(async (req) => {
  const ctx = await requireOrgOwner()
  const body = await parseBody(req, inviteSchema)
  return ok(await inviteTeammate(ctx.org.id, ctx.org.name, ctx.user.id, body.email, body.orgRole), { status: 201 })
})
