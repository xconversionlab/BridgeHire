import { handler, ok, parseBody, clientIp } from '@/server/http'
import { passwordResetSchema } from '@/lib/validation'
import { resetPasswordWithToken } from '@/server/services/users'
import { rateLimit } from '@/server/rate-limit'

export const POST = handler(async (req) => {
  rateLimit(`reset-consume:ip:${clientIp(req)}`, 20, 60 * 60 * 1000)
  const body = await parseBody(req, passwordResetSchema)
  await resetPasswordWithToken(body.token, body.password, clientIp(req))
  return ok({ reset: true })
})
