import { z } from 'zod'
import { handler, ok, parseQuery } from '@/server/http'
import { requireAdmin } from '@/server/auth/guards'
import { listFlags } from '@/server/services/admin'

export const GET = handler(async (req) => {
  await requireAdmin()
  const { status } = parseQuery(req, z.object({ status: z.enum(['OPEN', 'RESOLVED', 'DISMISSED']).default('OPEN') }))
  return ok(await listFlags(status))
})
