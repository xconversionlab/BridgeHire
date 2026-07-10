import { redirect } from 'next/navigation'
import { getSessionUser } from '@/server/auth/session'
import { AppShell } from '@/components/layout/app-shell'

export default async function SeekerLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser()
  if (!user) redirect('/login')
  if (user.role !== 'SEEKER') redirect(user.role === 'ADMIN' ? '/admin' : '/consultancy')
  return <AppShell>{children}</AppShell>
}
