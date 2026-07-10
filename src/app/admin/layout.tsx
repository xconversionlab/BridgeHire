import { redirect } from 'next/navigation'
import { getSessionUser } from '@/server/auth/session'
import { AppShell } from '@/components/layout/app-shell'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser()
  if (!user) redirect('/login')
  if (user.role !== 'ADMIN') redirect(user.role === 'CONSULTANCY' ? '/consultancy' : '/seeker')
  return <AppShell>{children}</AppShell>
}
