import { z } from 'zod'
import { handler, ok, parseQuery } from '@/server/http'
import { requireAdmin } from '@/server/auth/guards'
import { verificationQueue } from '@/server/services/admin'

export const GET = handler(async (req) => {
  await requireAdmin()
  const { filter } = parseQuery(req, z.object({ filter: z.enum(['PENDING', 'ALL']).default('PENDING') }))
  return ok(await verificationQueue(filter))
})
