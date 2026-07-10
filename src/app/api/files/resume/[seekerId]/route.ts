import { NextResponse } from 'next/server'
import { handler } from '@/server/http'
import { requireUser, requireOrgMember } from '@/server/auth/guards'
import { authorizeResumeAccess } from '@/server/services/seekers'

/**
 * Authorized resume streaming (PRD §19): never a public URL. Access rule
 * (self / admin / applied-to org / opt-in pool) is enforced in the service.
 * Rendered inline so recruiters can preview in-browser.
 */
export const GET = handler<{ params: Promise<{ seekerId: string }> }>(async (_req, ctx) => {
  const { seekerId } = await ctx.params
  const user = await requireUser()

  let orgId: string | undefined
  let orgVerified = false
  if (user.role === 'CONSULTANCY') {
    const m = await requireOrgMember().catch(() => null)
    if (m) { orgId = m.org.id; orgVerified = m.org.verificationStatus === 'VERIFIED' }
  }

  const { data, fileName, mimeType } = await authorizeResumeAccess({
    seekerProfileId: seekerId,
    requester: { userId: user.id, role: user.role, orgId, orgVerified },
  })
  return new NextResponse(new Uint8Array(data), {
    headers: {
      'Content-Type': mimeType,
      'Content-Disposition': `inline; filename="${encodeURIComponent(fileName)}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
})
