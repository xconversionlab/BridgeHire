import { NextResponse } from 'next/server'
import { handler } from '@/server/http'
import { requireAdmin } from '@/server/auth/guards'
import { getKycFileForAdmin } from '@/server/services/admin'

/** KYC document streaming — admins only (PRD §8/§13). */
export const GET = handler<{ params: Promise<{ docId: string }> }>(async (_req, ctx) => {
  const { docId } = await ctx.params
  await requireAdmin()
  const { data, fileName, mimeType } = await getKycFileForAdmin(docId)
  return new NextResponse(new Uint8Array(data), {
    headers: {
      'Content-Type': mimeType,
      'Content-Disposition': `inline; filename="${encodeURIComponent(fileName)}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
})
