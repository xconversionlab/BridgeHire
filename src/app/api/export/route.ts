import { z } from 'zod'
import { NextResponse } from 'next/server'
import { handler, parseQuery } from '@/server/http'
import { requireVerifiedOrg } from '@/server/auth/guards'
import { exportApplicationsCsv } from '@/server/services/applications'

/** CSV export of applications (FR-21). */
export const GET = handler(async (req) => {
  const orgCtx = await requireVerifiedOrg()
  const { jobId } = parseQuery(req, z.object({ jobId: z.string().uuid().optional() }))
  const csv = await exportApplicationsCsv(orgCtx.org.id, jobId)
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="bridgehire-applications-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  })
})
