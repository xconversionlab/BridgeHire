import { handler, ok, parseBody, clientIp } from '@/server/http'
import { loginSchema } from '@/lib/validation'
import { loginWithPassword } from '@/server/services/users'
import { rateLimit } from '@/server/rate-limit'

export const POST = handler(async (req) => {
  const ip = clientIp(req)
  rateLimit(`login:ip:${ip}`, 20, 15 * 60 * 1000)
  const body = await parseBody(req, loginSchema)
  rateLimit(`login:email:${body.email}`, 10, 15 * 60 * 1000)
  const result = await loginWithPassword({ ...body, ip, userAgent: req.headers.get('user-agent') ?? undefined })
  return ok(result)
})
