import { handler, ok, parseBody, clientIp } from '@/server/http'
import { registerEmailSchema } from '@/lib/validation'
import { registerWithEmail } from '@/server/services/users'
import { rateLimit } from '@/server/rate-limit'

export const POST = handler(async (req) => {
  const ip = clientIp(req)
  rateLimit(`register:ip:${ip}`, 10, 60 * 60 * 1000)
  const body = await parseBody(req, registerEmailSchema)
  const result = await registerWithEmail({ ...body, ip, userAgent: req.headers.get('user-agent') ?? undefined })
  return ok(result)
})
