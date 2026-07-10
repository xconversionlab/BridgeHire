import { handler, ok, clientIp } from '@/server/http'
import { requireUser } from '@/server/auth/guards'
import { deleteAccount } from '@/server/services/users'
import { destroySession } from '@/server/auth/session'
import { db } from '@/server/db'
import { storage } from '@/server/drivers/storage'

// DPDP account deletion (PRD §13): anonymize + remove resume file + end sessions.
export const POST = handler(async (req) => {
  const user = await requireUser()
  const profile = await db.seekerProfile.findUnique({ where: { userId: user.id }, select: { resumeFileKey: true } })
  await deleteAccount(user.id, clientIp(req))
  if (profile?.resumeFileKey) await storage.delete(profile.resumeFileKey)
  await destroySession()
  return ok({ deleted: true })
})
