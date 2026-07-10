import { z } from 'zod'
import { handler, ok, parseQuery } from '@/server/http'
import { requireAdmin } from '@/server/auth/guards'
import { listUsers } from '@/server/services/admin'

export const GET = handler(async (req) => {
  await requireAdmin()
  const q = parseQuery(req, z.object({
    q: z.string().optional(),
    role: z.enum(['SEEKER', 'CONSULTANCY', 'ADMIN']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(25),
  }))
  return ok(await listUsers(q))
})
