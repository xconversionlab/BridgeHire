import { Prisma } from '@prisma/client'
import { db } from '../db'
import { ApiError } from '../errors'
import { audit } from '../audit'
import { computeCompleteness } from '../completeness'
import { parseResume } from '../parsing/resume'
import {
  storage, buildFileKey, validateUpload, assertFileSignature, RESUME_MIME_TYPES, RESUME_MAX_BYTES,
} from '../drivers/storage'
import type { SeekerProfileInput } from '@/lib/validation'

/**
 * Seeker profile domain (PRD FR-5..FR-8, §7 seeker journey).
 */

async function recomputeCompleteness(userId: string) {
  const p = await db.seekerProfile.findUnique({
    where: { userId },
    include: { user: { select: { fullName: true, isEmailVerified: true } } },
  })
  if (!p) return
  const { score } = computeCompleteness({
    fullName: p.user.fullName,
    headline: p.headline,
    summary: p.summary,
    skills: p.skills,
    experienceYears: p.experienceYears,
    currentLocation: p.currentLocation,
    preferredLocations: p.preferredLocations,
    expectedCtcMin: p.expectedCtcMin,
    expectedCtcMax: p.expectedCtcMax,
    noticePeriodDays: p.noticePeriodDays,
    hasResume: !!p.resumeFileKey,
    emailVerified: p.user.isEmailVerified,
  })
  await db.seekerProfile.update({ where: { userId }, data: { completenessScore: score } })
}

export async function getMyProfile(userId: string) {
  const profile = await db.seekerProfile.findUnique({
    where: { userId },
    include: { user: { select: { fullName: true, email: true, phone: true, isEmailVerified: true } } },
  })
  if (!profile) throw ApiError.notFound('Profile not found.')
  const { tips } = computeCompleteness({
    fullName: profile.user.fullName,
    headline: profile.headline,
    summary: profile.summary,
    skills: profile.skills,
    experienceYears: profile.experienceYears,
    currentLocation: profile.currentLocation,
    preferredLocations: profile.preferredLocations,
    expectedCtcMin: profile.expectedCtcMin,
    expectedCtcMax: profile.expectedCtcMax,
    noticePeriodDays: profile.noticePeriodDays,
    hasResume: !!profile.resumeFileKey,
    emailVerified: profile.user.isEmailVerified,
  })
  return { ...profile, tips }
}

export async function updateProfile(userId: string, input: SeekerProfileInput) {
  const { fullName, ...profileFields } = input
  await db.$transaction([
    db.user.update({ where: { id: userId }, data: { fullName } }),
    db.seekerProfile.update({
      where: { userId },
      data: {
        fullName,
        headline: profileFields.headline || null,
        summary: profileFields.summary || null,
        skills: profileFields.skills,
        experienceYears: profileFields.experienceYears,
        currentLocation: profileFields.currentLocation || null,
        preferredLocations: profileFields.preferredLocations,
        expectedCtcMin: profileFields.expectedCtcMin ?? null,
        expectedCtcMax: profileFields.expectedCtcMax ?? null,
        currentCtc: profileFields.currentCtc ?? null,
        noticePeriodDays: profileFields.noticePeriodDays ?? null,
      },
    }),
  ])
  await recomputeCompleteness(userId)
  return getMyProfile(userId)
}

export async function setPoolOptIn(userId: string, poolOptIn: boolean, ip?: string) {
  await db.seekerProfile.update({ where: { userId }, data: { poolOptIn } })
  await db.consentRecord.create({
    data: { userId, type: 'POOL_VISIBILITY', granted: poolOptIn, version: 'toggle', ip },
  })
  await audit({ actorUserId: userId, action: 'seeker.pool_opt_in', entityType: 'seeker_profile', entityId: userId, newValue: { poolOptIn }, ip })
}

/**
 * Resume upload (PRD FR-6/FR-7): validate → store → best-effort parse.
 * Upload ALWAYS succeeds even when parsing fails (PRD §23 edge case) —
 * parseStatus records the outcome so the UI can offer manual entry.
 */
export async function uploadResume(userId: string, file: File) {
  const ext = validateUpload(file, RESUME_MIME_TYPES, RESUME_MAX_BYTES)
  const buffer = Buffer.from(await file.arrayBuffer())
  assertFileSignature(buffer, ext)

  const profile = await db.seekerProfile.findUnique({ where: { userId }, select: { id: true, resumeFileKey: true } })
  if (!profile) throw ApiError.notFound('Profile not found.')

  const key = buildFileKey('resumes', profile.id, ext)
  await storage.put(key, buffer, file.type)

  // Replace previous resume (single-resume model per PRD data spec)
  if (profile.resumeFileKey) await storage.delete(profile.resumeFileKey)

  const outcome = await parseResume(buffer, file.type)

  await db.seekerProfile.update({
    where: { userId },
    data: {
      resumeFileKey: key,
      resumeFileName: file.name.slice(0, 160),
      resumeMimeType: file.type,
      resumeUploadedAt: new Date(),
      parseStatus: outcome.status === 'PARSED' ? 'parsed' : 'failed',
      parsedData: outcome.status === 'PARSED' ? (outcome.data as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
    },
  })
  await recomputeCompleteness(userId)
  await audit({ actorUserId: userId, action: 'seeker.resume_uploaded', entityType: 'seeker_profile', entityId: profile.id, newValue: { key, parse: outcome.status } })

  return {
    parseStatus: outcome.status,
    parsed: outcome.status === 'PARSED' ? outcome.data : null,
    failReason: outcome.status === 'FAILED' ? outcome.reason : null,
  }
}

/**
 * Resume access rule (PRD §19): the seeker themself, an admin, or a member of
 * an org the seeker has applied to; pool-visible profiles are readable by any
 * verified org. Returns the file + metadata or throws 403/404.
 */
export async function authorizeResumeAccess(opts: {
  seekerProfileId: string
  requester: { userId: string; role: 'SEEKER' | 'CONSULTANCY' | 'ADMIN'; orgId?: string; orgVerified?: boolean }
}) {
  const profile = await db.seekerProfile.findUnique({
    where: { id: opts.seekerProfileId },
    select: { id: true, userId: true, resumeFileKey: true, resumeFileName: true, resumeMimeType: true, poolOptIn: true },
  })
  if (!profile?.resumeFileKey) throw ApiError.notFound('No resume on file.')

  const r = opts.requester
  let allowed = r.role === 'ADMIN' || (r.role === 'SEEKER' && r.userId === profile.userId)

  if (!allowed && r.role === 'CONSULTANCY' && r.orgId) {
    const applied = await db.application.findFirst({
      where: { seekerId: profile.id, job: { orgId: r.orgId } },
      select: { id: true },
    })
    allowed = !!applied || (profile.poolOptIn && !!r.orgVerified)
  }
  if (!allowed) throw ApiError.forbidden('You don’t have access to this resume.')

  const data = await storage.get(profile.resumeFileKey)
  return { data, fileName: profile.resumeFileName ?? 'resume', mimeType: profile.resumeMimeType ?? 'application/octet-stream' }
}
