import type { KycDocType, OrgRole } from '@prisma/client'
import { db } from '../db'
import { ApiError } from '../errors'
import { audit } from '../audit'
import { encryptField, decryptField, generateToken, hashToken } from '../crypto'
import { slugify, maskIdentifier } from '@/lib/utils'
import { storage, buildFileKey, validateUpload, assertFileSignature, KYC_MIME_TYPES, KYC_MAX_BYTES } from '../drivers/storage'
import { sendEmail } from '../drivers/email'
import { emitEvent } from '../notify'
import { env } from '../env'
import type { OrgCreateInput } from '@/lib/validation'

/**
 * Consultancy organization domain (PRD FR-3/FR-4, §7 consultancy journey).
 * KYC identifiers (GST/PAN/license) are AES-256-GCM encrypted at rest
 * (PRD §13); only masked values are ever returned to clients.
 */

async function uniqueSlug(name: string): Promise<string> {
  const base = slugify(name) || 'consultancy'
  let slug = base
  for (let i = 2; i < 50; i++) {
    const exists = await db.consultancyOrg.findUnique({ where: { slug }, select: { id: true } })
    if (!exists) return slug
    slug = `${base}-${i}`
  }
  return `${base}-${Date.now().toString(36)}`
}

export async function createOrg(userId: string, input: OrgCreateInput, ip?: string) {
  const existing = await db.orgMembership.findUnique({ where: { userId } })
  if (existing) throw ApiError.conflict('You already belong to a consultancy.')

  const org = await db.consultancyOrg.create({
    data: {
      ownerUserId: userId,
      name: input.name,
      slug: await uniqueSlug(input.name),
      description: input.description || null,
      website: input.website || null,
      gstNumberEnc: input.gstNumber ? encryptField(input.gstNumber.toUpperCase()) : null,
      panNumberEnc: input.panNumber ? encryptField(input.panNumber.toUpperCase()) : null,
      licenseNumberEnc: input.licenseNumber ? encryptField(input.licenseNumber) : null,
      addressLine: input.addressLine || null,
      city: input.city,
      state: input.state,
      pincode: input.pincode || null,
      memberships: { create: { userId, orgRole: 'OWNER' } },
    },
  })
  await audit({ actorUserId: userId, action: 'org.created', entityType: 'org', entityId: org.id, newValue: { name: org.name }, ip })
  return org
}

export async function updateOrg(orgId: string, actorUserId: string, input: Partial<OrgCreateInput>) {
  const existing = await db.consultancyOrg.findUnique({ where: { id: orgId }, select: { verificationStatus: true } })
  if (!existing) throw ApiError.notFound('Consultancy not found.')
  const identityTouched = input.gstNumber !== undefined || input.panNumber !== undefined || input.licenseNumber !== undefined
  const mustReverify = existing.verificationStatus === 'VERIFIED' && identityTouched
  const org = await db.consultancyOrg.update({
    where: { id: orgId },
    data: {
      ...(input.name !== undefined && { name: input.name }),
      ...(input.description !== undefined && { description: input.description || null }),
      ...(input.website !== undefined && { website: input.website || null }),
      ...(input.gstNumber !== undefined && { gstNumberEnc: input.gstNumber ? encryptField(input.gstNumber.toUpperCase()) : null }),
      ...(input.panNumber !== undefined && { panNumberEnc: input.panNumber ? encryptField(input.panNumber.toUpperCase()) : null }),
      ...(input.licenseNumber !== undefined && { licenseNumberEnc: input.licenseNumber ? encryptField(input.licenseNumber) : null }),
      ...(input.addressLine !== undefined && { addressLine: input.addressLine || null }),
      ...(input.city !== undefined && { city: input.city }),
      ...(input.state !== undefined && { state: input.state }),
      ...(input.pincode !== undefined && { pincode: input.pincode || null }),
      ...(mustReverify && {
        verificationStatus: 'PENDING',
        verifiedAt: null,
        verificationNotes: 'Identity details changed and need to be reviewed again.',
      }),
    },
  })
  await audit({ actorUserId, action: 'org.updated', entityType: 'org', entityId: orgId, newValue: mustReverify ? { reverification: true } : undefined })
  return org
}

/** Org details for its own members — identifiers masked, docs listed. */
export async function getOrgForMember(orgId: string) {
  const org = await db.consultancyOrg.findUnique({
    where: { id: orgId },
    include: {
      kycDocuments: { orderBy: { createdAt: 'desc' } },
      memberships: { include: { user: { select: { id: true, fullName: true, email: true, phone: true } } } },
      _count: { select: { jobs: true } },
    },
  })
  if (!org) throw ApiError.notFound()
  const { gstNumberEnc, panNumberEnc, licenseNumberEnc, ...rest } = org
  return {
    ...rest,
    gstNumberMasked: gstNumberEnc ? maskIdentifier(decryptField(gstNumberEnc)) : null,
    panNumberMasked: panNumberEnc ? maskIdentifier(decryptField(panNumberEnc)) : null,
    licenseNumberMasked: licenseNumberEnc ? maskIdentifier(decryptField(licenseNumberEnc)) : null,
  }
}

export async function uploadKycDoc(orgId: string, actorUserId: string, docType: KycDocType, file: File) {
  const ext = validateUpload(file, KYC_MIME_TYPES, KYC_MAX_BYTES)
  const buffer = Buffer.from(await file.arrayBuffer())
  assertFileSignature(buffer, ext)
  const key = buildFileKey('kyc', orgId, ext)
  await storage.put(key, buffer, file.type)

  const doc = await db.kycDocument.create({
    data: { orgId, type: docType, fileKey: key, fileName: file.name.slice(0, 160), mimeType: file.type, uploadedById: actorUserId },
  })
  // Re-submitting docs after a rejection moves the org back into the queue.
  await db.consultancyOrg.updateMany({
    where: { id: orgId, verificationStatus: 'REJECTED' },
    data: { verificationStatus: 'PENDING', verificationNotes: null },
  })
  await db.consultancyOrg.updateMany({
    where: { id: orgId, verificationStatus: 'VERIFIED' },
    data: {
      verificationStatus: 'PENDING',
      verifiedAt: null,
      verificationNotes: 'New documents were submitted and need review before the verified badge returns.',
    },
  })
  await audit({ actorUserId, action: 'org.kyc_uploaded', entityType: 'kyc_document', entityId: doc.id, newValue: { docType } })
  return doc
}

export async function deleteKycDoc(orgId: string, actorUserId: string, docId: string) {
  const doc = await db.kycDocument.findFirst({ where: { id: docId, orgId } })
  if (!doc) throw ApiError.notFound()
  await storage.delete(doc.fileKey)
  await db.$transaction([
    db.kycDocument.delete({ where: { id: docId } }),
    db.consultancyOrg.updateMany({
      where: { id: orgId, verificationStatus: 'VERIFIED' },
      data: { verificationStatus: 'PENDING', verifiedAt: null, verificationNotes: 'Verification documents changed and need review.' },
    }),
  ])
  await audit({ actorUserId, action: 'org.kyc_deleted', entityType: 'kyc_document', entityId: docId })
}

// ── Team & invites (PRD FR-4: owner adds recruiters) ────────────────────────

/** Team roster + pending invites for the team page. */
export async function getTeam(orgId: string, viewerUserId: string) {
  const [members, invites, me] = await Promise.all([
    db.orgMembership.findMany({
      where: { orgId },
      include: { user: { select: { id: true, fullName: true, email: true } } },
      orderBy: { createdAt: 'asc' },
    }),
    db.orgInvite.findMany({
      where: { orgId, acceptedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, email: true, orgRole: true, createdAt: true, expiresAt: true },
      orderBy: { createdAt: 'desc' },
    }),
    db.orgMembership.findUnique({ where: { userId: viewerUserId }, select: { orgRole: true } }),
  ])
  return {
    members: members.map((m) => ({ id: m.id, orgRole: m.orgRole, createdAt: m.createdAt, user: m.user })),
    // Raw tokens are never stored (hash-only), so pending invites can't expose
    // a copyable link after creation — invitees use the emailed link instead.
    invites: invites.map((i) => ({ ...i, token: null as string | null })),
    myRole: me?.orgRole ?? 'RECRUITER',
  }
}

export async function inviteTeammate(orgId: string, orgName: string, inviterUserId: string, email: string, orgRole: OrgRole) {
  const existingUser = await db.user.findUnique({ where: { email }, include: { membership: true } })
  if (existingUser?.membership) throw ApiError.conflict('That person already belongs to a consultancy.')

  const pending = await db.orgInvite.findFirst({ where: { orgId, email, acceptedAt: null, expiresAt: { gt: new Date() } } })
  if (pending) throw ApiError.conflict('An invite is already pending for this email.')

  const token = generateToken(24)
  await db.orgInvite.create({
    data: {
      orgId, email, orgRole,
      tokenHash: hashToken(token),
      invitedById: inviterUserId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  })
  const url = `${env.APP_URL}/invite/${token}`
  await sendEmail({
    to: email,
    subject: `You’re invited to join ${orgName} on BridgeHire`,
    heading: `Join ${orgName} on BridgeHire`,
    bodyLines: [
      `You’ve been invited to join ${orgName} as a ${orgRole === 'OWNER' ? 'co-owner' : 'recruiter'}.`,
      'BridgeHire is where verified consultancies run transparent hiring pipelines.',
      'This invite expires in 7 days.',
    ],
    cta: { label: 'Accept invite', url },
  })
  // If they already have a BridgeHire account, also ping in-app.
  if (existingUser) {
    await emitEvent({
      userId: existingUser.id, type: 'TEAM_INVITE',
      title: `Invitation to join ${orgName}`,
      body: 'Open the invite link from your email to accept.',
    })
  }
  return { email, expiresInDays: 7 }
}

export async function getInviteByToken(token: string) {
  const invite = await db.orgInvite.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { org: { select: { id: true, name: true, verificationStatus: true } } },
  })
  if (!invite || invite.expiresAt < new Date()) throw ApiError.notFound('This invite link is invalid or has expired.')
  if (invite.acceptedAt) throw ApiError.conflict('This invite was already used.')
  return invite
}

/** Accept an invite — existing signed-in user (matching email) or new account. */
export async function acceptInviteExistingUser(token: string, userId: string) {
  const invite = await getInviteByToken(token)
  const user = await db.user.findUnique({ where: { id: userId }, include: { membership: true } })
  if (!user) throw ApiError.unauthorized()
  if (user.membership) throw ApiError.conflict('You already belong to a consultancy.')
  if (user.role !== 'CONSULTANCY') throw ApiError.forbidden('Sign in with a consultancy account to accept this invite.')
  if (user.email?.toLowerCase() !== invite.email.toLowerCase()) {
    throw ApiError.forbidden('This invite was sent to a different email address.')
  }
  await db.$transaction([
    db.orgMembership.create({ data: { userId, orgId: invite.orgId, orgRole: invite.orgRole } }),
    db.orgInvite.update({ where: { id: invite.id }, data: { acceptedAt: new Date() } }),
  ])
  await audit({ actorUserId: userId, action: 'org.invite_accepted', entityType: 'org', entityId: invite.orgId })
  return invite.org
}

export async function removeTeammate(orgId: string, actorUserId: string, memberUserId: string) {
  if (actorUserId === memberUserId) throw ApiError.badRequest('You can’t remove yourself. Transfer ownership first.')
  const membership = await db.orgMembership.findFirst({ where: { orgId, userId: memberUserId } })
  if (!membership) throw ApiError.notFound()
  if (membership.orgRole === 'OWNER') {
    const owners = await db.orgMembership.count({ where: { orgId, orgRole: 'OWNER' } })
    if (owners <= 1) throw ApiError.badRequest('A consultancy must have at least one owner.')
  }
  await db.orgMembership.delete({ where: { id: membership.id } })
  await audit({ actorUserId, action: 'org.member_removed', entityType: 'org', entityId: orgId, oldValue: { memberUserId } })
}

/** Public consultancy page data (PRD §11 /c/[slug]) — verified orgs only. */
export async function getPublicOrg(slug: string) {
  const org = await db.consultancyOrg.findUnique({
    where: { slug },
    select: {
      id: true, name: true, slug: true, description: true, website: true,
      city: true, state: true, verificationStatus: true, verifiedAt: true, createdAt: true,
      jobs: {
        where: {
          status: 'OPEN',
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        orderBy: { postedAt: 'desc' },
        select: {
          id: true, title: true, locations: true, jobType: true, minExpYears: true, maxExpYears: true,
          salaryDisclosed: true, salaryMin: true, salaryMax: true, postedAt: true, mustSkills: true,
        },
      },
      _count: { select: { jobs: { where: { status: { in: ['OPEN', 'CLOSED', 'FILLED'] } } } } },
    },
  })
  if (!org || org.verificationStatus !== 'VERIFIED') throw ApiError.notFound('Consultancy not found.')
  return org
}
