import type { OrgRole, Role } from '@prisma/client'
import { db } from '../db'
import { ApiError } from '../errors'
import { getSessionUser, type SessionUser } from './session'

/**
 * Authorization guards (PRD §8 permission matrix, §21 "authz checks on every handler").
 * Every protected route composes one of these; org data access is always scoped
 * through requireOrgMember so multi-tenant isolation cannot be bypassed.
 */

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser()
  if (!user) throw ApiError.unauthorized()
  if (user.isSuspended) throw new ApiError('SUSPENDED', 'This account is suspended. Contact support@bridgehire.in.')
  return user
}

export async function requireRole(role: Role): Promise<SessionUser> {
  const user = await requireUser()
  if (user.role !== role) throw ApiError.forbidden()
  return user
}

export async function requireSeekerProfile() {
  const user = await requireRole('SEEKER')
  const profile = await db.seekerProfile.findUnique({ where: { userId: user.id } })
  if (!profile) throw new ApiError('NOT_FOUND', 'Complete your profile to continue.')
  return { user, profile }
}

export interface OrgContext {
  user: SessionUser
  org: {
    id: string
    name: string
    slug: string
    verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED'
  }
  orgRole: OrgRole
}

export async function requireOrgMember(): Promise<OrgContext> {
  const user = await requireRole('CONSULTANCY')
  const membership = await db.orgMembership.findUnique({
    where: { userId: user.id },
    include: { org: { select: { id: true, name: true, slug: true, verificationStatus: true } } },
  })
  if (!membership) throw new ApiError('NOT_FOUND', 'Set up your consultancy profile to continue.')
  if (membership.org.verificationStatus === 'SUSPENDED') {
    throw new ApiError('SUSPENDED', 'This consultancy is suspended. Contact support@bridgehire.in.')
  }
  return { user, org: membership.org, orgRole: membership.orgRole }
}

/** Gate for actions that require completed KYC (post jobs, pipeline, talent search). */
export async function requireVerifiedOrg(): Promise<OrgContext> {
  const ctx = await requireOrgMember()
  if (ctx.org.verificationStatus !== 'VERIFIED') {
    throw new ApiError(
      'NOT_VERIFIED',
      'Complete verification to unlock this. Status: ' +
        (ctx.org.verificationStatus === 'PENDING' ? 'Pending review.' : 'Rejected — see verification page.'),
    )
  }
  return ctx
}

export async function requireOrgOwner(): Promise<OrgContext> {
  const ctx = await requireOrgMember()
  if (ctx.orgRole !== 'OWNER') throw ApiError.forbidden('Only the consultancy owner can do this.')
  return ctx
}

export async function requireAdmin(): Promise<SessionUser> {
  return requireRole('ADMIN')
}
