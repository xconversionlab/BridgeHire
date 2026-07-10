import { NextResponse } from 'next/server'
import { handler } from '@/server/http'
import { requireUser } from '@/server/auth/guards'
import { exportUserData } from '@/server/services/users'

// DPDP data export (PRD §13) — downloads the user's data as JSON.
export const GET = handler(async () => {
  const user = await requireUser()
  const data = await exportUserData(user.id)
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="bridgehire-data-${user.id.slice(0, 8)}.json"`,
    },
  })
})
