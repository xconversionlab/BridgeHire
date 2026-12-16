import { Prisma, type Role } from '@prisma/client'
import { db } from '../db'
import { ApiError } from '../errors'
import { hashPassword, verifyPassword } from '../auth/password'
import { verifyOtp, consumeOtp } from '../auth/otp'
import { createSession, revokeAllSessions } from '../auth/session'
import { audit } from '../audit'
import { CONSENT_VERSION } from '@/lib/constants'
import { generateToken, hashToken } from '../crypto'
import { sendEmailStrict } from '../drivers/email'
import { env } from '../env'
import { logger } from '../logger'
import { randomUUID } from 'node:crypto'

/**
 * Account lifecycle (PRD §7 journeys, §15 auth, §13 DPDP).
 */

interface Consents {
  termsPrivacy: true
  processingMatching: true
  notificationsEmail?: boolean
}

async function recordConsents(userId: string, consents: Consents, ip?: string) {
  await db.consentRecord.createMany({
    data: [
      { userId, type: 'TERMS_PRIVACY', granted: true, version: CONSENT_VERSION, ip },
      { userId, type: 'PROCESSING_MATCHING', granted: true, version: CONSENT_VERSION, ip },
      { userId, type: 'NOTIFICATIONS_EMAIL', granted: consents.notificationsEmail ?? true, version: CONSENT_VERSION, ip },
    ],
  })
}

/**
 * OTP verify → login or signup.
 * If the email is unknown, role, fullName and consents are required and
 * an account is created; otherwise this is a plain login.
 */
export async function loginOrRegisterWithOtp(input: {
  email: string
  code: string
  role?: Role
  fullName?: string
  consents?: Consents
  ip?: string
  userAgent?: string
}): Promise<{ userId: string; role: Role; isNew: boolean }> {
  const otp = await verifyOtp(input.email, input.code)

  const existing = await db.user.findUnique({ where: { email: input.email } })
  if (existing) {
    if (existing.deletedAt) throw ApiError.forbidden('This account has been deleted.')
    if (existing.isSuspended) throw new ApiError('SUSPENDED', 'This account is suspended. Contact support@bridgehire.in.')
    // Consume before changing account state or issuing a session. This makes
    // concurrent verification attempts single-use even across app instances.
    await consumeOtp(otp?.id ?? null)
    // A password set before the inbox was proven does not belong to this person.
    if (!existing.isEmailVerified) {
      await db.user.update({
        where: { id: existing.id },
        data: { isEmailVerified: true, passwordHash: null },
      })
      await revokeAllSessions(existing.id)
    }
    await createSession(existing.id, { ip: input.ip, userAgent: input.userAgent })
    return { userId: existing.id, role: existing.role, isNew: false }
  }

  // New account — need role selection + consents (PRD §13: consent at signup)
  if (!input.role || !input.fullName || !input.consents) {
    throw new ApiError('BAD_REQUEST', 'NEEDS_REGISTRATION', { needsRegistration: true })
  }
  if (input.role === 'ADMIN' as Role) throw ApiError.forbidden()

  // Validate signup details first, then atomically claim the OTP before any
  // account creation side effects. A concurrent replay will fail here.
  await consumeOtp(otp?.id ?? null)
  const user = await db.user.create({
    data: {
      email: input.email,
      role: input.role,
      fullName: input.fullName,
      isEmailVerified: true,
      notificationPrefs: {},
    },
  })
  await recordConsents(user.id, input.consents, input.ip)
  if (user.role === 'SEEKER') {
    await db.seekerProfile.create({ data: { userId: user.id, fullName: input.fullName } })
  }
  await audit({ actorUserId: user.id, action: 'user.registered', entityType: 'user', entityId: user.id, newValue: { role: user.role, via: 'email_otp' }, ip: input.ip })
  await createSession(user.id, { ip: input.ip, userAgent: input.userAgent })
  return { userId: user.id, role: user.role, isNew: true }
}

export async function loginWithPassword(input: { email: string; password: string; ip?: string; userAgent?: string }) {
  const user = await db.user.findUnique({ where: { email: input.email } })
  // Uniform error to avoid account enumeration (PRD §21)
  const fail = () => ApiError.unauthorized('Incorrect email or password.')
  if (!user || !user.passwordHash || user.deletedAt) throw fail()
  if (!user.isEmailVerified) throw fail()
  if (!(await verifyPassword(input.password, user.passwordHash))) throw fail()
  if (user.isSuspended) throw new ApiError('SUSPENDED', 'This account is suspended. Contact support@bridgehire.in.')
  await createSession(user.id, { ip: input.ip, userAgent: input.userAgent })
  return { userId: user.id, role: user.role }
}

const RESET_TTL_MS = 60 * 60 * 1000

/** Always resolves without revealing whether the email exists. */
export async function requestPasswordReset(email: string, ip?: string): Promise<void> {
  const user = await db.user.findUnique({ where: { email } })
  if (!user || !user.passwordHash || !user.isEmailVerified || user.deletedAt || user.isSuspended) return

  const token = generateToken()
  await db.emailToken.updateMany({
    where: { userId: user.id, type: 'RESET_PASSWORD', consumedAt: null },
    data: { consumedAt: new Date() },
  })
  const record = await db.emailToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(token),
      type: 'RESET_PASSWORD',
      expiresAt: new Date(Date.now() + RESET_TTL_MS),
    },
  })
  const url = `${env.APP_URL}/reset-password?token=${encodeURIComponent(token)}`
  try {
    await sendEmailStrict({
      to: email,
      subject: 'Reset your BridgeHire password',
      heading: 'Choose a new password',
      bodyLines: [
        'We received a request to reset the password on your BridgeHire account.',
        'This link expires in 60 minutes and can only be used once.',
        'If you did not ask for this, you can ignore the email. Your password will stay the same.',
      ],
      cta: { label: 'Reset password', url },
    })
  } catch (error) {
    await db.emailToken.delete({ where: { id: record.id } }).catch(() => undefined)
    logger.error('password reset email failed', { error: error instanceof Error ? error.message : String(error) })
    return
  }
  await audit({ actorUserId: user.id, action: 'user.password_reset_requested', entityType: 'user', entityId: user.id, ip })
}

export async function resetPasswordWithToken(token: string, password: string, ip?: string): Promise<void> {
  const record = await db.emailToken.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  })
  if (!record || record.type !== 'RESET_PASSWORD' || record.consumedAt || record.expiresAt < new Date()) {
    throw ApiError.badRequest('This reset link is invalid or has expired. Request a new one.')
  }
  if (record.user.deletedAt || record.user.isSuspended) {
    throw ApiError.forbidden('This account cannot be recovered this way. Contact support@bridgehire.in.')
  }
  const consumed = await db.emailToken.updateMany({
    where: { id: record.id, consumedAt: null },
    data: { consumedAt: new Date() },
  })
  if (consumed.count !== 1) {
    throw ApiError.badRequest('This reset link is invalid or has expired. Request a new one.')
  }
  await db.user.update({
    where: { id: record.userId },
    data: { passwordHash: await hashPassword(password), isEmailVerified: true },
  })
  await revokeAllSessions(record.userId)
  await audit({ actorUserId: record.userId, action: 'user.password_reset', entityType: 'user', entityId: record.userId, ip })
}

export async function setPassword(userId: string, input: { currentPassword?: string; password: string }): Promise<void> {
  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user || user.deletedAt) throw ApiError.unauthorized()
  if (user.passwordHash) {
    if (!input.currentPassword || !(await verifyPassword(input.currentPassword, user.passwordHash))) {
      throw ApiError.unauthorized('Current password is incorrect.')
    }
  }
  await db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(input.password) } })
  await audit({ actorUserId: userId, action: 'user.password_set', entityType: 'user', entityId: userId })
}

/** DPDP data export (PRD §13 "data export"). */
export async function exportUserData(userId: string) {
  const [user, profile, applications, notes, consents, notifications, membership] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { id: true, fullName: true, email: true, phone: true, role: true, createdAt: true } }),
    db.seekerProfile.findUnique({ where: { userId } }),
    db.application.findMany({ where: { seeker: { userId } }, select: { id: true, status: true, appliedAt: true, updatedAt: true, matchScore: true, seekerNote: true, expectedCtc: true, rejectionReason: true, withdrawnReason: true, job: { select: { title: true, org: { select: { name: true } } } }, events: { select: { id: true, fromStatus: true, toStatus: true, createdAt: true } } } }),
    db.applicationNote.findMany({ where: { authorUserId: userId } }),
    db.consentRecord.findMany({ where: { userId } }),
    db.notification.findMany({ where: { userId }, take: 500, orderBy: { createdAt: 'desc' } }),
    db.orgMembership.findUnique({ where: { userId }, include: { org: { select: { name: true, slug: true } } } }),
  ])
  return { exportedAt: new Date().toISOString(), user, seekerProfile: profile, applications, notesAuthored: notes, consents, notifications, orgMembership: membership }
}

/**
 * DPDP account deletion (PRD §13): soft delete + anonymization.
 * Applications/events are retained (consultancy business records) but
 * unlinked from personal data; resume file is removed from storage by caller.
 */
export async function deleteAccount(userId: string, ip?: string) {
  const anon = `deleted-${randomUUID().slice(0, 8)}`
  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: {
        fullName: 'Deleted user',
        email: null,
        phone: null,
        passwordHash: null,
        isSuspended: true,
        deletedAt: new Date(),
        notificationPrefs: {},
      },
    })
    const profile = await tx.seekerProfile.findUnique({ where: { userId } })
    if (profile) {
      await tx.seekerProfile.update({
        where: { userId },
        data: {
          headline: null, summary: null, skills: [], currentLocation: null,
          preferredLocations: [], expectedCtcMin: null, expectedCtcMax: null,
          currentCtc: null, noticePeriodDays: null, resumeFileKey: null,
          resumeFileName: null, resumeMimeType: null, parsedData: Prisma.DbNull,
          parseStatus: null, poolOptIn: false, completenessScore: 0,
          fullName: 'Deleted user',
        },
      })
    }
    await tx.notification.deleteMany({ where: { userId } })
    await tx.auditLog.create({
      data: { actorUserId: userId, action: 'user.deleted', entityType: 'user', entityId: userId, newValue: { anonymizedAs: anon }, ip },
    })
  })
  await revokeAllSessions(userId)
}
