import { handler, ok } from '@/server/http'
import { requireUser } from '@/server/auth/guards'
import { acceptInviteExistingUser } from '@/server/services/orgs'

export const POST = handler<{ params: Promise<{ token: string }> }>(async (_req, ctx) => {
  const { token } = await ctx.params
  const user = await requireUser()
  const org = await acceptInviteExistingUser(token, user.id)
  return ok({ joined: true, orgName: org.name })
})
