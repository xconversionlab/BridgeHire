import { z } from 'zod'
import { handler, ok, parseQuery } from '@/server/http'
import { requireAdmin } from '@/server/auth/guards'
import { listAuditLogs } from '@/server/services/admin'

export const GET = handler(async (req) => {
  await requireAdmin()
  const q = parseQuery(req, z.object({
    q: z.string().optional(),
    action: z.string().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  }))
  return ok(await listAuditLogs(q))
})
