import type { NotificationType } from '@prisma/client'
import { db } from './db'
import { env } from './env'
import { sendEmail } from './drivers/email'
import { NOTIFICATION_CATALOG } from '@/lib/constants'
import { logger } from './logger'

/**
 * Single notification fan-out (PRD §16): every domain event calls emitEvent,
 * which (a) writes an in-app notification row (polled by the bell), and
 * (b) sends an email — both honoring the user's stored channel preferences
 * with catalogue defaults as fallback. Email is fire-and-forget so slow SMTP
 * never blocks a request.
 */

export interface EmitInput {
  userId: string
  type: NotificationType
  title: string
  body: string
  /** in-app deep link, e.g. /seeker/applications/123 */
  linkPath?: string
  emailCta?: { label: string; path: string }
  metadata?: Record<string, string | number | boolean>
}

type Prefs = Record<string, { inApp?: boolean; email?: boolean }>

function channelEnabled(prefs: Prefs, type: NotificationType, channel: 'inApp' | 'email'): boolean {
  const explicit = prefs?.[type]?.[channel]
  if (explicit !== undefined) return explicit
  const cataloged = NOTIFICATION_CATALOG.find((c) => c.type === type)
  return cataloged ? cataloged.defaults[channel] : true
}

export async function emitEvent(input: EmitInput): Promise<void> {
  const user = await db.user.findUnique({
    where: { id: input.userId },
    select: { email: true, isSuspended: true, deletedAt: true, notificationPrefs: true },
  })
  if (!user || user.isSuspended || user.deletedAt) return

  const prefs = (user.notificationPrefs ?? {}) as Prefs

  if (channelEnabled(prefs, input.type, 'inApp')) {
    await db.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        body: input.body,
        linkUrl: input.linkPath,
        ...(input.metadata ? { metadata: input.metadata } : {}),
      },
    })
  }

  if (user.email && channelEnabled(prefs, input.type, 'email')) {
    const cta = input.emailCta ?? (input.linkPath ? { label: 'View on BridgeHire', path: input.linkPath } : undefined)
    void sendEmail({
      to: user.email,
      subject: input.title,
      heading: input.title,
      bodyLines: [input.body],
      cta: cta ? { label: cta.label, url: `${env.APP_URL}${cta.path}` } : undefined,
    }).catch((e) => logger.error('email fanout failed', { error: e instanceof Error ? e.message : String(e) }))
  }
}

export async function emitToMany(userIds: string[], build: (userId: string) => EmitInput): Promise<void> {
  await Promise.all(userIds.map((id) => emitEvent(build(id))))
}
