import { handler, ok } from '@/server/http'
import { requireAdmin } from '@/server/auth/guards'
import { verificationQueue } from '@/server/services/admin'

export const GET = handler(async () => {
  await requireAdmin()
  return ok(await verificationQueue())
})
