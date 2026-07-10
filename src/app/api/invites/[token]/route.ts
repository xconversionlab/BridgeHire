import { handler, ok } from '@/server/http'
import { getInviteByToken } from '@/server/services/orgs'

/** Public invite preview: org name + role + email (masked client-side). */
export const GET = handler<{ params: Promise<{ token: string }> }>(async (_req, ctx) => {
  const { token } = await ctx.params
  const invite = await getInviteByToken(token)
  return ok({ orgName: invite.org.name, orgRole: invite.orgRole, email: invite.email })
})
