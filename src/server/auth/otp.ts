import { db } from '../db'
import { env, isProd } from '../env'
import { ApiError } from '../errors'
import { generateOtp, hashToken, safeEqual } from '../crypto'
import { sendOtpEmail } from '../drivers/email'
import { logger } from '../logger'

const OTP_TTL_MS = 10 * 60 * 1000
const RESEND_COOLDOWN_MS = 60 * 1000
const MAX_PER_HOUR = 5
const MAX_ATTEMPTS = 5

/**
 * Email OTP is the primary passwordless authentication flow.
 * Codes are hashed, expire after 10 minutes, are single-use, and are
 * rate-limited per email and per IP at the API boundary.
 */
export async function requestOtp(email: string, ip?: string): Promise<{ devCode?: string }> {
  const now = new Date()
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000)

  const code = generateOtp()

  // PostgreSQL transaction locks serialize requests for the same email/IP
  // across serverless instances. Keep the email send outside the transaction.
  const record = await db.$transaction(async (tx) => {
    if (ip && ip !== 'unknown') {
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${'bridgehire:otp:ip:' + ip}, 0))`
      const ipRecent = await tx.otpCode.count({
        where: { ip, createdAt: { gte: oneHourAgo } },
      })
      if (ipRecent >= 10) throw ApiError.rateLimited('Too many verification requests. Try again later.')
    }
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${'bridgehire:otp:email:' + email}, 0))`
    const recent = await tx.otpCode.count({
      where: { email, createdAt: { gte: oneHourAgo } },
    })
    if (recent >= MAX_PER_HOUR) {
      throw ApiError.rateLimited('Too many codes requested for this email. Please try again in an hour.')
    }
    const latest = await tx.otpCode.findFirst({
      where: { email, consumedAt: null },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    })
    if (latest && now.getTime() - latest.createdAt.getTime() < RESEND_COOLDOWN_MS) {
      throw ApiError.rateLimited('Please wait a minute before requesting another code.')
    }
    await tx.otpCode.updateMany({
      where: { email, consumedAt: null },
      data: { consumedAt: now },
    })
    return tx.otpCode.create({
      data: {
        email,
        codeHash: hashToken(code),
        expiresAt: new Date(now.getTime() + OTP_TTL_MS),
        ip,
      },
    })
  })

  try {
    await sendOtpEmail(email, code)
  } catch (error) {
    await db.otpCode.updateMany({ where: { id: record.id, consumedAt: null }, data: { consumedAt: new Date() } }).catch(() => undefined)
    throw new ApiError('INTERNAL', 'We could not send the verification email. Please try again.')
  }

  const devCode = !isProd && env.EMAIL_DRIVER === 'console' && env.ALLOW_DEV_OTP ? code : undefined
  return { devCode }
}

export async function verifyOtp(email: string, code: string): Promise<{ id: string } | null> {
  if (env.ALLOW_DEV_OTP && env.EMAIL_DRIVER === 'console' && safeEqual(code, env.DEV_OTP_CODE)) {
    logger.debug('dev OTP accepted', { email })
    return null
  }

  const record = await db.otpCode.findFirst({
    where: { email, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  })
  if (!record) {
    throw ApiError.badRequest('That code has expired. Request a new one.')
  }
  if (record.attempts >= MAX_ATTEMPTS) {
    throw ApiError.rateLimited('Too many incorrect attempts. Request a new code.')
  }

  if (!safeEqual(record.codeHash, hashToken(code))) {
    const updated = await db.otpCode.updateMany({
      where: { id: record.id, consumedAt: null, attempts: { lt: MAX_ATTEMPTS }, expiresAt: { gt: new Date() } },
      data: { attempts: { increment: 1 } },
    })
    if (updated.count === 0) {
      throw ApiError.badRequest('That code is no longer valid. Request a new one.')
    }
    throw ApiError.badRequest('Incorrect code. Please check and try again.')
  }

  return { id: record.id }
}

export async function consumeOtp(id: string | null): Promise<void> {
  if (!id) return
  const consumed = await db.otpCode.updateMany({
    where: { id, consumedAt: null, attempts: { lt: MAX_ATTEMPTS }, expiresAt: { gt: new Date() } },
    data: { consumedAt: new Date() },
  })
  if (consumed.count !== 1) {
    throw ApiError.badRequest('That code is no longer valid. Request a new one.')
  }
}
