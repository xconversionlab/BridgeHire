import type { Prisma } from '@prisma/client'
import { subDays } from 'date-fns'
import { db } from '../db'
import { ApiError } from '../errors'
import { audit } from '../audit'
import { emitToMany } from '../notify'
import { decryptField } from '../crypto'
import { storage } from '../drivers/storage'

/**
 * Admin domain (PRD FR-22/FR-23, §7 admin journey).
 * Verification decisions notify all org members; every admin action is audited.
 */

// ── Verification queue ──────────────────────────────────────────────────────

export async function verificationQueue(filter: 'PENDING' | 'ALL' = 'PENDING') {
  const rows = await db.consultancyOrg.findMany({
    where: filter === 'PENDING' ? { verificationStatus: 'PENDING' } : {},
    orderBy: { createdAt: 'asc' },
    select: {
      id: true, name: true, city: true, state: true, verificationStatus: true, createdAt: true,
      owner: { select: { fullName: true, email: true } },
      _count: { select: { kycDocuments: true } },
    },
  })
  return rows.map(({ _count, ...org }) => ({ ...org, kycCount: _count.kycDocuments }))
}

/** Full org view for the review screen — decrypted identifiers, admin-only (PRD §8). */
export async function orgForReview(orgId: string) {
  const org = await db.consultancyOrg.findUnique({
    where: { id: orgId },
    include: {
      owner: { select: { fullName: true, email: true, phone: true } },
      kycDocuments: { orderBy: { createdAt: 'desc' }, include: { uploadedBy: { select: { fullName: true } } } },
      memberships: { include: { user: { select: { id: true, fullName: true, email: true, phone: true, createdAt: true } } } },
      _count: { select: { jobs: true } },
    },
  })
  if (!org) throw ApiError.notFound()
  const { gstNumberEnc, panNumberEnc, licenseNumberEnc, ...rest } = org
  return {
    ...rest,
    gstNumber: gstNumberEnc ? decryptField(gstNumberEnc) : null,
    panNumber: panNumberEnc ? decryptField(panNumberEnc) : null,
    licenseNumber: licenseNumberEnc ? decryptField(licenseNumberEnc) : null,
  }
}

export async function getKycFileForAdmin(docId: string) {
  const doc = await db.kycDocument.findUnique({ where: { id: docId } })
  if (!doc) throw ApiError.notFound()
  const data = await storage.get(doc.fileKey)
  return { data, fileName: doc.fileName, mimeType: doc.mimeType }
}

export async function decideVerification(opts: {
  adminUserId: string
  orgId: string
  decision: 'VERIFIED' | 'REJECTED' | 'SUSPENDED'
  notes?: string
  ip?: string
}) {
  const org = await db.consultancyOrg.findUnique({
    where: { id: opts.orgId },
    select: { id: true, name: true, verificationStatus: true },
  })
  if (!org) throw ApiError.notFound()
  if (org.verificationStatus === opts.decision) return org

  await db.consultancyOrg.update({
    where: { id: opts.orgId },
    data: {
      verificationStatus: opts.decision,
      verificationNotes: opts.notes || null,
      verifiedAt: opts.decision === 'VERIFIED' ? new Date() : null,
    },
  })

  const members = await db.orgMembership.findMany({ where: { orgId: opts.orgId }, select: { userId: true } })
  const copy =
    opts.decision === 'VERIFIED'
      ? { type: 'VERIFICATION_APPROVED' as const, title: `${org.name} is now verified`, body: 'You can now post jobs and receive applications.', linkPath: '/consultancy' }
      : opts.decision === 'SUSPENDED'
        ? { type: 'SYSTEM' as const, title: `${org.name} is suspended`, body: opts.notes || 'This consultancy is suspended. Contact support@bridgehire.in.', linkPath: '/consultancy/settings' }
        : { type: 'VERIFICATION_REJECTED' as const, title: 'Verification needs attention', body: `Your verification was not approved${opts.notes ? `: ${opts.notes}` : '.'} Re-upload documents to try again.`, linkPath: '/consultancy/settings' }
  await emitToMany(members.map((m) => m.userId), (userId) => ({ userId, ...copy }))
  await audit({
    actorUserId: opts.adminUserId, action: `org.verification_${opts.decision.toLowerCase()}`,
    entityType: 'org', entityId: opts.orgId,
    oldValue: { status: org.verificationStatus }, newValue: { status: opts.decision, notes: opts.notes ?? null }, ip: opts.ip,
  })
  return { ...org, verificationStatus: opts.decision }
}

// ── Platform stats (FR-22) ──────────────────────────────────────────────────

export async function platformStats() {
  const now = new Date()
  const week = subDays(now, 7)
  const [seekers, consultants, orgsByStatus, jobsOpen, applications, appsWeek, placements, pendingVerifications, openFlags] =
    await Promise.all([
      db.user.count({ where: { role: 'SEEKER', deletedAt: null } }),
      db.user.count({ where: { role: 'CONSULTANCY', deletedAt: null } }),
      db.consultancyOrg.groupBy({ by: ['verificationStatus'], _count: true }),
      db.job.count({ where: { status: 'OPEN' } }),
      db.application.count(),
      db.application.count({ where: { createdAt: { gte: week } } }),
      db.application.count({ where: { status: 'JOINED' } }),
      db.consultancyOrg.count({ where: { verificationStatus: 'PENDING' } }),
      db.jobFlag.count({ where: { status: 'OPEN' } }),
    ])
  const signups = await db.user.groupBy({
    by: ['role'],
    where: { createdAt: { gte: subDays(now, 30) }, deletedAt: null },
    _count: true,
  })
  return {
    seekers, consultants,
    orgs: Object.fromEntries(orgsByStatus.map((g) => [g.verificationStatus, g._count])),
    jobsOpen, applications, appsWeek, placements, pendingVerifications, openFlags,
    signups30: Object.fromEntries(signups.map((s) => [s.role, s._count])),
  }
}

// ── User management (FR-23) ─────────────────────────────────────────────────

export async function listUsers(params: { q?: string; role?: 'SEEKER' | 'CONSULTANCY' | 'ADMIN'; page?: number; limit?: number }) {
  const page = params.page ?? 1
  const limit = params.limit ?? 25
  const where: Prisma.UserWhereInput = {
    deletedAt: null,
    ...(params.role && { role: params.role }),
    ...(params.q && {
      OR: [
        { fullName: { contains: params.q, mode: 'insensitive' } },
        { email: { contains: params.q, mode: 'insensitive' } },
        { phone: { contains: params.q } },
      ],
    }),
  }
  const [total, users] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({
      where,
      select: {
        id: true, fullName: true, email: true, phone: true, role: true, isSuspended: true, createdAt: true,
        membership: { select: { org: { select: { name: true, verificationStatus: true } } } },
        seekerProfile: { select: { completenessScore: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ])
  return { users, total, pages: Math.max(1, Math.ceil(total / limit)) }
}

export async function setUserSuspended(adminUserId: string, userId: string, suspended: boolean, ip?: string) {
  const target = await db.user.findUnique({ where: { id: userId }, select: { id: true, role: true } })
  if (!target) throw ApiError.notFound()
  if (target.role === 'ADMIN') throw ApiError.forbidden('Admins can’t be suspended from here.')
  await db.user.update({ where: { id: userId }, data: { isSuspended: suspended } })
  if (suspended) await db.session.deleteMany({ where: { userId } })
  await audit({ actorUserId: adminUserId, action: suspended ? 'user.suspended' : 'user.unsuspended', entityType: 'user', entityId: userId, ip })
}

// ── Audit browser (FR-23) ───────────────────────────────────────────────────

export async function listAuditLogs(params: { q?: string; action?: string; page?: number; limit?: number }) {
  const page = params.page ?? 1
  const limit = params.limit ?? 50
  const where: Prisma.AuditLogWhereInput = {
    ...(params.action && { action: { contains: params.action } }),
    ...(params.q && {
      OR: [
        { entityId: { contains: params.q } },
        { entityType: { contains: params.q } },
        { actor: { fullName: { contains: params.q, mode: 'insensitive' } } },
      ],
    }),
  }
  const [total, logs] = await Promise.all([
    db.auditLog.count({ where }),
    db.auditLog.findMany({
      where,
      include: { actor: { select: { fullName: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ])
  return { logs, total, pages: Math.max(1, Math.ceil(total / limit)) }
}

// ── Job flags (trust & safety) ──────────────────────────────────────────────

export async function flagJob(opts: { jobId: string; reporterUserId: string; reason: string; note?: string }) {
  const job = await db.job.findUnique({ where: { id: opts.jobId }, select: { id: true } })
  if (!job) throw ApiError.notFound()
  const existing = await db.jobFlag.findFirst({ where: { jobId: opts.jobId, reporterUserId: opts.reporterUserId, status: 'OPEN' } })
  if (existing) throw ApiError.conflict('You’ve already reported this job. Our team is on it.')
  return db.jobFlag.create({
    data: { jobId: opts.jobId, reporterUserId: opts.reporterUserId, reason: opts.reason, note: opts.note || null },
  })
}

export async function listFlags(status: 'OPEN' | 'RESOLVED' | 'DISMISSED' = 'OPEN') {
  return db.jobFlag.findMany({
    where: { status },
    orderBy: { createdAt: 'desc' },
    include: {
      job: { select: { id: true, title: true, status: true, org: { select: { name: true, slug: true } } } },
      reporter: { select: { fullName: true, role: true } },
    },
  })
}

export async function resolveFlag(adminUserId: string, flagId: string, action: 'RESOLVED' | 'DISMISSED', closeJobToo = false) {
  const flag = await db.jobFlag.findUnique({ where: { id: flagId }, select: { id: true, jobId: true } })
  if (!flag) throw ApiError.notFound()
  await db.jobFlag.update({ where: { id: flagId }, data: { status: action, resolvedAt: new Date() } })
  if (closeJobToo) {
    await db.job.update({ where: { id: flag.jobId }, data: { status: 'CLOSED', closedAt: new Date() } })
  }
  await audit({ actorUserId: adminUserId, action: `flag.${action.toLowerCase()}`, entityType: 'job_flag', entityId: flagId, newValue: { closedJob: closeJobToo } })
}
