import { db } from '../db'
import { env, isProd } from '../env'
import { ApiError } from '../errors'
import { generateOtp, hashToken, safeEqual } from '../crypto'
import { sendSms } from '../drivers/sms'
import { logger } from '../logger'

/**
 * Phone OTP — primary auth flow (PRD §15).
 * Protections (PRD §21 brute-force / abuse):
 *  - DB-backed issuance cap: max 5 codes per phone per hour (correct across instances)
 *  - 6-digit code, 10-minute expiry, single use
 *  - max 5 verification attempts per code, then the code is burned
 */

const OTP_TTL_MS = 10 * 60 * 1000
const MAX_PER_HOUR = 5
const MAX_ATTEMPTS = 5

export async function requestOtp(phone: string, ip?: string): Promise<{ devCode?: string }> {
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000)
  const recent = await db.otpCode.count({ where: { phone, createdAt: { gte: oneHourAgo } } })
  if (recent >= MAX_PER_HOUR) {
    throw ApiError.rateLimited('Too many codes requested for this number. Please try again in an hour.')
  }

  const code = generateOtp()
  await db.otpCode.create({
    data: {
      phone,
      codeHash: hashToken(code),
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
      ip,
    },
  })

  await sendSms(phone, `${code} is your BridgeHire verification code. Valid for 10 minutes. Do not share it with anyone.`)

  // Surface the code in non-production console-driver setups so local demo login works.
  const devCode = !isProd && env.SMS_DRIVER === 'console' ? code : undefined
  return { devCode }
}

export async function verifyOtp(phone: string, code: string): Promise<void> {
  // Dev/demo backdoor — only when explicitly enabled AND not using a real SMS provider.
  if (env.ALLOW_DEV_OTP && env.SMS_DRIVER === 'console' && safeEqual(code, env.DEV_OTP_CODE)) {
    logger.debug('dev OTP accepted', { phone: phone.slice(0, 6) + '…' })
    return
  }

  const record = await db.otpCode.findFirst({
    where: { phone, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  })
  if (!record) {
    throw ApiError.badRequest('That code has expired. Request a new one.')
  }
  if (record.attempts >= MAX_ATTEMPTS) {
    throw ApiError.rateLimited('Too many incorrect attempts. Request a new code.')
  }

  if (!safeEqual(record.codeHash, hashToken(code))) {
    await db.otpCode.update({ where: { id: record.id }, data: { attempts: { increment: 1 } } })
    throw ApiError.badRequest('Incorrect code. Please check and try again.')
  }

  await db.otpCode.update({ where: { id: record.id }, data: { consumedAt: new Date() } })
}
