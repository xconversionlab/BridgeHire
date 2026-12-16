import { handler, ok } from '@/server/http'
import { getSessionUser } from '@/server/auth/session'
import { db } from '@/server/db'

export const GET = handler(async () => {
  const user = await getSessionUser()
  if (!user) return ok({ user: null })
  let orgStatus: string | null = null
  if (user.role === 'CONSULTANCY') {
    const m = await db.orgMembership.findUnique({
      where: { userId: user.id },
      select: { orgRole: true, org: { select: { name: true, verificationStatus: true } } },
    })
    orgStatus = m ? m.org.verificationStatus : 'NO_ORG'
  }
  const password = await db.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } })
  return ok({ user, orgStatus, hasPassword: !!password?.passwordHash })
})
