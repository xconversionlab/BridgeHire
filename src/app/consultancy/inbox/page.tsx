'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Inbox as InboxIcon, ArrowRight } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { VerificationBanner } from '@/components/layout/verification-banner'
import { Card, CardContent } from '@/components/ui/card'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { MatchRing } from '@/components/brand/match-ring'
import { StatusBadge } from '@/components/brand/status-badge'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { StatusChanger } from '@/components/pipeline/status-changer'
import { CandidateDrawer } from '@/components/pipeline/candidate-drawer'
import { api } from '@/lib/api'
import { timeAgo } from '@/lib/utils'
import { initials } from '@/lib/utils'
import type { AppStatus } from '@/lib/constants'

interface InboxItem {
  id: string
  status: AppStatus
  matchScore: number
  version: number
  appliedAt: string
  seeker: { id: string; headline: string | null; currentLocation: string | null; user: { fullName: string } }
  job: { id: string; title: string }
}

export default function InboxPage() {
  const [tab, setTab] = useState<'NEW' | 'SCREENING'>('NEW')
  const [openId, setOpenId] = useState<string | null>(null)

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['pipeline'],
    queryFn: () => api.get<{ candidates: InboxItem[] }>('/api/pipeline'),
  })

  const items = (data?.candidates ?? []).filter((c) => c.status === tab)
  const newCount = (data?.candidates ?? []).filter((c) => c.status === 'NEW').length
  const screeningCount = (data?.candidates ?? []).filter((c) => c.status === 'SCREENING').length

  return (
    <div>
      <PageHeader title="Inbox" description="Fresh applications waiting for your first review." />
      <VerificationBanner />

      <Tabs value={tab} onValueChange={(v) => setTab(v as 'NEW' | 'SCREENING')} className="mb-5">
        <TabsList>
          <TabsTrigger value="NEW">New {newCount > 0 && <Badge variant="danger" className="ml-1.5 px-1.5 py-0">{newCount}</Badge>}</TabsTrigger>
          <TabsTrigger value="SCREENING">Screening {screeningCount > 0 && <Badge variant="default" className="ml-1.5 px-1.5 py-0">{screeningCount}</Badge>}</TabsTrigger>
        </TabsList>
      </Tabs>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
      ) : items.length === 0 ? (
        <EmptyState icon={InboxIcon} title={tab === 'NEW' ? 'Inbox zero!' : 'Nothing in screening'} description={tab === 'NEW' ? 'No new applications waiting. Nicely done.' : 'Move candidates into screening as you review them.'} />
      ) : (
        <div className="space-y-3">
          {items.map((c) => (
            <Card key={c.id} className="transition-shadow hover:shadow-pop">
              <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                <button onClick={() => setOpenId(c.id)} className="flex flex-1 items-center gap-3 text-left">
                  <MatchRing score={c.matchScore} size={40} />
                  <Avatar className="h-10 w-10"><AvatarFallback>{initials(c.seeker.user.fullName)}</AvatarFallback></Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-foreground">{c.seeker.user.fullName}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {c.seeker.headline ?? 'Candidate'} · applied to <span className="font-medium">{c.job.title}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{timeAgo(c.appliedAt)}</p>
                  </div>
                </button>
                <div className="flex items-center gap-2">
                  <StatusChanger applicationId={c.id} currentStatus={c.status} version={c.version} onChanged={refetch} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <CandidateDrawer applicationId={openId} open={!!openId} onClose={() => setOpenId(null)} />
    </div>
  )
}
