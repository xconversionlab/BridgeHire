import { handler, ok, parseBody, clientIp } from '@/server/http'
import { otpVerifySchema } from '@/lib/validation'
import { loginOrRegisterWithOtp } from '@/server/services/users'
import { rateLimit } from '@/server/rate-limit'

export const POST = handler(async (req) => {
  const ip = clientIp(req)
  rateLimit(`otpv:ip:${ip}`, 30, 60 * 60 * 1000)
  const body = await parseBody(req, otpVerifySchema)
  const result = await loginOrRegisterWithOtp({
    phone: body.phone,
    code: body.code,
    role: body.role,
    fullName: body.fullName,
    consents: body.consents,
    ip,
    userAgent: req.headers.get('user-agent') ?? undefined,
  })
  return ok(result)
})
