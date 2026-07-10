import { cookies } from 'next/headers'
import type { User } from '@prisma/client'
import { db } from '../db'
import { generateToken, hashToken } from '../crypto'
import { isProd } from '../env'

/**
 * Database-backed sessions (PRD §15 "Session management with database"):
 * an opaque 256-bit token lives in an httpOnly cookie; only its HMAC hash is
 * stored. Revocable server-side (logout, suspension, DPDP erasure) and safe
 * against DB leaks. 30-day absolute lifetime with sliding lastUsedAt.
 */

export const SESSION_COOKIE = 'bh_session'
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000

export async function createSession(userId: string, meta?: { ip?: string; userAgent?: string }) {
  const token = generateToken()
  await db.session.create({
    data: {
      tokenHash: hashToken(token),
      userId,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      ip: meta?.ip,
      userAgent: meta?.userAgent?.slice(0, 300),
    },
  })
  const cookieStore = await cookies()
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    maxAge: SESSION_TTL_MS / 1000,
  })
  return token
}

export type SessionUser = Pick<
  User,
  'id' | 'role' | 'email' | 'phone' | 'fullName' | 'isSuspended' | 'isEmailVerified' | 'isPhoneVerified' | 'notificationPrefs'
>

/** Resolve the current session user, or null. Touches lastUsedAt at most hourly. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE)?.value
  if (!token) return null

  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: {
        select: {
          id: true, role: true, email: true, phone: true, fullName: true,
          isSuspended: true, isEmailVerified: true, isPhoneVerified: true,
          notificationPrefs: true, deletedAt: true,
        },
      },
    },
  })
  if (!session || session.expiresAt < new Date()) return null
  if (session.user.deletedAt) return null

  if (Date.now() - session.lastUsedAt.getTime() > 60 * 60 * 1000) {
    db.session.update({ where: { id: session.id }, data: { lastUsedAt: new Date() } }).catch(() => {})
  }
  const { deletedAt: _omit, ...user } = session.user
  return user
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE)?.value
  if (token) {
    await db.session.deleteMany({ where: { tokenHash: hashToken(token) } })
  }
  cookieStore.delete(SESSION_COOKIE)
}

/** Revoke every session for a user (suspension, password reset, erasure). */
export async function revokeAllSessions(userId: string): Promise<void> {
  await db.session.deleteMany({ where: { userId } })
}
