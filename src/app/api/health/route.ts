import { handler, ok } from '@/server/http'
import { db } from '@/server/db'

export const GET = handler(async () => {
  await db.$queryRaw`SELECT 1`
  return ok({ status: 'healthy', time: new Date().toISOString() })
})
