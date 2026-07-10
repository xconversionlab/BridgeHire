import { redirect } from 'next/navigation'
import { getSessionUser } from '@/server/auth/session'
import { db } from '@/server/db'
import { AppShell } from '@/components/layout/app-shell'

export default async function ConsultancyLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser()
  if (!user) redirect('/login')
  if (user.role !== 'CONSULTANCY') redirect(user.role === 'ADMIN' ? '/admin' : '/seeker')
  // Ensure they have an org; if not, send to setup
  const membership = await db.orgMembership.findUnique({ where: { userId: user.id }, select: { id: true } })
  if (!membership) redirect('/register/consultancy')
  return <AppShell>{children}</AppShell>
}
