import { handler, ok, parseBody, clientIp } from '@/server/http'
import { otpRequestSchema } from '@/lib/validation'
import { requestOtp } from '@/server/auth/otp'
import { rateLimit } from '@/server/rate-limit'

export const POST = handler(async (req) => {
  const ip = clientIp(req)
  rateLimit(`otp:ip:${ip}`, 10, 60 * 60 * 1000)
  const { email } = await parseBody(req, otpRequestSchema)
  const { devCode } = await requestOtp(email, ip)
  return ok({ sent: true, ...(devCode ? { devCode } : {}) })
})
