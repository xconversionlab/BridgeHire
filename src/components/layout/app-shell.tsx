'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import {
  LayoutDashboard, Briefcase, KanbanSquare, Users2, BarChart3, Settings,
  FileText, Search, ShieldCheck, Flag, ScrollText, LogOut, Menu, Building2, UserRound,
} from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { NotificationBell } from './notification-bell'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { useMe, useLogout } from '@/lib/hooks'
import { POWERED_BY } from '@/lib/constants'
import { cn, initials } from '@/lib/utils'

interface NavItem {
  href: string
  label: string
  icon: React.ComponentType<{ className?: string }>
}

const SEEKER_NAV: NavItem[] = [
  { href: '/seeker', label: 'Home', icon: LayoutDashboard },
  { href: '/jobs', label: 'Find jobs', icon: Search },
  { href: '/seeker/applications', label: 'Applications', icon: FileText },
  { href: '/seeker/profile', label: 'Profile', icon: UserRound },
]

const CONSULTANCY_NAV: NavItem[] = [
  { href: '/consultancy', label: 'Overview', icon: LayoutDashboard },
  { href: '/consultancy/jobs', label: 'Jobs', icon: Briefcase },
  { href: '/consultancy/talent', label: 'Candidates', icon: Users2 },
  { href: '/consultancy/pipeline', label: 'Pipeline', icon: KanbanSquare },
  { href: '/consultancy/analytics', label: 'Analytics', icon: BarChart3 },
]

const ADMIN_NAV: NavItem[] = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/verifications', label: 'Verification', icon: ShieldCheck },
  { href: '/admin/users', label: 'Users', icon: Users2 },
  { href: '/admin/jobs', label: 'Jobs', icon: Briefcase },
  { href: '/admin/flags', label: 'Reports', icon: Flag },
  { href: '/admin/subscriptions', label: 'Plans', icon: Building2 },
  { href: '/admin/audit', label: 'Audit log', icon: ScrollText },
]

function navFor(role?: string): { nav: NavItem[]; settingsHref: string | null; mobile: NavItem[] } {
  if (role === 'CONSULTANCY')
    return { nav: CONSULTANCY_NAV, settingsHref: '/consultancy/settings', mobile: CONSULTANCY_NAV }
  if (role === 'ADMIN') return { nav: ADMIN_NAV, settingsHref: null, mobile: ADMIN_NAV.slice(0, 4) }
  return { nav: SEEKER_NAV, settingsHref: '/seeker/settings', mobile: SEEKER_NAV }
}

function NavLinks({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const pathname = usePathname()
  return (
    <nav className="flex flex-col gap-1">
      {items.map((item) => {
        const active = pathname === item.href || (item.href !== '/seeker' && item.href !== '/consultancy' && item.href !== '/admin' && pathname.startsWith(item.href))
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              active ? 'bg-primary text-primary-foreground shadow-sm' : 'text-foreground/70 hover:bg-accent hover:text-accent-foreground',
            )}
          >
            <item.icon className="h-[18px] w-[18px]" />
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}

function UserMenu() {
  const { data } = useMe()
  const logout = useLogout()
  const user = data?.user
  const roleLabel = user?.role === 'CONSULTANCY' ? 'Consultancy' : user?.role === 'ADMIN' ? 'Admin' : 'Job seeker'
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-accent focus:outline-none">
        <Avatar className="h-8 w-8">
          <AvatarFallback>{initials(user?.fullName)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{user?.fullName ?? 'Account'}</p>
          <p className="truncate text-xs text-muted-foreground">{roleLabel}</p>
        </div>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="truncate font-normal text-muted-foreground">{user?.email ?? user?.phone}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => logout.mutate()} className="text-destructive focus:text-destructive">
          <LogOut className="h-4 w-4" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { data } = useMe()
  const [open, setOpen] = useState(false)
  const { nav, settingsHref, mobile } = navFor(data?.user?.role)
  const allMobile = settingsHref ? [...mobile] : mobile

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r bg-white lg:flex">
        <div className="flex h-16 items-center border-b px-5">
          <Link href="/"><Logo /></Link>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-4">
          <NavLinks items={nav} />
          {settingsHref && (
            <div className="mt-1 border-t pt-1">
              <NavLinks items={[{ href: settingsHref, label: 'Settings', icon: Settings }]} />
            </div>
          )}
        </div>
        <div className="border-t p-3">
          <UserMenu />
          <a href={POWERED_BY.href} className="mt-2 block px-2 text-[11px] text-muted-foreground hover:text-foreground" rel="noopener noreferrer">
            {POWERED_BY.label}
          </a>
        </div>
      </aside>

      {/* Main column */}
      <div className="lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b bg-white/80 px-4 backdrop-blur lg:px-8">
          <div className="flex items-center gap-3">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <button className="rounded-lg p-2 hover:bg-accent lg:hidden" aria-label="Open menu">
                  <Menu className="h-5 w-5" />
                </button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0">
                <div className="flex h-16 items-center border-b px-5"><Logo /></div>
                <div className="px-3 py-4">
                  <NavLinks items={nav} onNavigate={() => setOpen(false)} />
                  {settingsHref && (
                    <div className="mt-1 border-t pt-1">
                      <NavLinks items={[{ href: settingsHref, label: 'Settings', icon: Settings }]} onNavigate={() => setOpen(false)} />
                    </div>
                  )}
                </div>
              </SheetContent>
            </Sheet>
            <Link href="/" className="lg:hidden"><Logo showText={false} /></Link>
          </div>
          <div className="flex items-center gap-1">
            <NotificationBell enabled={!!data?.user} />
            <div className="lg:hidden">
              <DropdownMenu>
                <DropdownMenuTrigger className="ml-1 focus:outline-none">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback>{initials(data?.user?.fullName)}</AvatarFallback>
                  </Avatar>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <MobileUserMenuItems />
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="px-4 pb-24 pt-6 lg:px-8 lg:pb-10">{children}</main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex items-stretch border-t bg-white/95 backdrop-blur lg:hidden">
        {allMobile.map((item) => (
          <MobileTab key={item.href} item={item} />
        ))}
      </nav>
    </div>
  )
}

function MobileTab({ item }: { item: NavItem }) {
  const pathname = usePathname()
  const active = pathname === item.href || (!['/seeker', '/consultancy', '/admin'].includes(item.href) && pathname.startsWith(item.href))
  return (
    <Link
      href={item.href}
      className={cn('flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium', active ? 'text-primary' : 'text-muted-foreground')}
    >
      <item.icon className={cn('h-5 w-5', active && 'scale-105')} />
      {item.label.split(' ')[0]}
    </Link>
  )
}

function MobileUserMenuItems() {
  const { data } = useMe()
  const logout = useLogout()
  return (
    <>
      <DropdownMenuLabel className="truncate font-normal text-muted-foreground">
        {data?.user?.fullName} · {data?.user?.email ?? data?.user?.phone}
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem onClick={() => logout.mutate()} className="text-destructive focus:text-destructive">
        <LogOut className="h-4 w-4" /> Sign out
      </DropdownMenuItem>
    </>
  )
}
