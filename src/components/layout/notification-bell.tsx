'use client'

import Link from 'next/link'
import { Bell, CheckCheck } from 'lucide-react'
import { useNotifications, useMarkAllRead, useMarkNotificationRead } from '@/lib/hooks'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
} from '@/components/ui/dropdown-menu'
import { timeAgo } from '@/lib/utils'
import { cn } from '@/lib/utils'

export function NotificationBell({ enabled = true }: { enabled?: boolean }) {
  const { data } = useNotifications(enabled)
  const markAll = useMarkAllRead()
  const markOne = useMarkNotificationRead()
  const unread = data?.unreadCount ?? 0
  const items = data?.items ?? []

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[360px] p-0">
        <div className="flex items-center justify-between border-b px-4 py-2.5">
          <span className="font-display text-sm font-semibold">Notifications</span>
          {unread > 0 && (
            <button
              onClick={() => markAll.mutate()}
              className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </button>
          )}
        </div>
        <div className="max-h-[380px] overflow-y-auto scrollbar-thin">
          {items.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-muted-foreground">
              You’re all caught up.
            </div>
          ) : (
            items.map((n) => {
              const body = (
                <div
                  className={cn(
                    'flex gap-3 px-4 py-3 transition-colors hover:bg-muted/60',
                    !n.isRead && 'bg-accent/40',
                  )}
                >
                  <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.isRead ? 'bg-transparent' : 'bg-primary')} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium leading-snug text-foreground">{n.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{n.body}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground/70">{timeAgo(n.createdAt)}</p>
                  </div>
                </div>
              )
              return n.linkUrl ? (
                <Link key={n.id} href={n.linkUrl} onClick={() => !n.isRead && markOne.mutate(n.id)} className="block border-b last:border-0">
                  {body}
                </Link>
              ) : (
                <div key={n.id} onClick={() => !n.isRead && markOne.mutate(n.id)} className="cursor-default border-b last:border-0">
                  {body}
                </div>
              )
            })
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
