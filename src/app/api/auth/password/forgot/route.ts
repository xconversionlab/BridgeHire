import { handler, ok, parseBody, clientIp } from '@/server/http'
import { passwordResetRequestSchema } from '@/lib/validation'
import { requestPasswordReset } from '@/server/services/users'
import { rateLimit } from '@/server/rate-limit'

export const POST = handler(async (req) => {
  const ip = clientIp(req)
  rateLimit(`reset:ip:${ip}`, 10, 60 * 60 * 1000)
  const { email } = await parseBody(req, passwordResetRequestSchema)
  rateLimit(`reset:email:${email}`, 5, 60 * 60 * 1000)
  await requestPasswordReset(email, ip)
  return ok({ sent: true })
})
