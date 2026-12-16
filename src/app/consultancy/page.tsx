'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { Briefcase, Inbox, Users2, TrendingUp, Plus, ArrowRight, Clock, CheckCircle2 } from 'lucide-react'
import { PageHeader, StatCard } from '@/components/layout/page-header'
import { VerificationBanner } from '@/components/layout/verification-banner'
import { StatusBadge } from '@/components/brand/status-badge'
import { MatchRing } from '@/components/brand/match-ring'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import { useMe } from '@/lib/hooks'
import { timeAgo, formatDate } from '@/lib/utils'
import { JOURNEY_STEPS, type AppStatus } from '@/lib/constants'

interface DashData {
  openJobs: number
  counts: Record<string, number>
  totalApplications: number
  newThisWeek: number
  needsAction: number
  placements30: number
  confirmedPlacements?: number
  staleApps?: {
    id: string
    status: AppStatus
    lastStatusChangeAt: string
    seeker: { user: { fullName: string } }
    job: { id: string; title: string }
  }[]
  expiring: { id: string; title: string; expiresAt: string }[]
  recentApps: {
    id: string; status: AppStatus; matchScore: number; createdAt: string
    seeker: { user: { fullName: string } }; job: { id: string; title: string }
  }[]
}

export default function ConsultancyDashboard() {
  const { data: me } = useMe()
  const { data, isLoading } = useQuery({ queryKey: ['consultancy-dashboard'], queryFn: () => api.get<DashData>('/api/dashboard/consultancy') })

  const firstName = me?.user?.fullName?.split(' ')[0] ?? 'there'
  const maxFunnel = data ? Math.max(1, ...JOURNEY_STEPS.map((s) => s.statuses.reduce((n, status) => n + (data.counts[status] ?? 0), 0))) : 1

  return (
    <div>
      <PageHeader
        title={`Hello, ${firstName}`}
        description="Your hiring at a glance."
        action={<Button asChild><Link href="/consultancy/jobs/new"><Plus className="h-4 w-4" /> Post a job</Link></Button>}
      />

      <VerificationBanner />

      {!!data?.staleApps?.length && (
        <Card className="mb-6 border-amber-200 bg-amber-50/60">
          <CardHeader>
            <CardTitle className="text-base">Needs a status update</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.staleApps.map((app) => (
              <Link key={app.id} href={`/consultancy/jobs/${app.job.id}/pipeline`} className="flex items-center justify-between gap-3 rounded-lg bg-white px-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="font-medium">{app.seeker.user.fullName}</span>
                  <span className="text-muted-foreground"> · {app.job.title}</span>
                </span>
                <StatusBadge status={app.status} />
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Open jobs" value={data?.openJobs ?? 0} icon={Briefcase} tone="primary" />
          <StatCard label="Needs action" value={data?.needsAction ?? 0} icon={Inbox} tone="warning" hint="New & screening" />
          <StatCard label="New this week" value={data?.newThisWeek ?? 0} icon={TrendingUp} />
          <StatCard label="Marked joined (30d)" value={data?.placements30 ?? 0} icon={CheckCircle2} tone="success" hint={`${data?.confirmedPlacements ?? 0} confirmed by candidates`} />
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Funnel snapshot */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Pipeline snapshot</CardTitle>
            <Link href="/consultancy/analytics" className="text-xs font-medium text-primary hover:underline">Full analytics <ArrowRight className="inline h-3 w-3" /></Link>
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <Skeleton className="h-48 rounded-lg" />
            ) : data.totalApplications === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">No applications yet. Post a job to start receiving candidates.</p>
            ) : (
              <div className="space-y-2.5">
                {JOURNEY_STEPS.map((step) => {
                  const count = step.statuses.reduce((n, status) => n + (data.counts[status] ?? 0), 0)
                  return (
                    <div key={step.id} className="flex items-center gap-3">
                      <span className="w-28 shrink-0 text-xs font-medium text-muted-foreground">{step.label}</span>
                      <div className="h-6 flex-1 overflow-hidden rounded-md bg-muted">
                        <div
                          className="flex h-full items-center justify-end rounded-md bg-primary px-2 transition-all duration-500"
                          style={{ width: `${Math.max(count > 0 ? 8 : 0, (count / maxFunnel) * 100)}%` }}
                        >
                          {count > 0 && <span className="text-xs font-semibold text-white">{count}</span>}
                        </div>
                      </div>
                    </div>
                  )
                })}
                <div className="flex items-center gap-3 border-t pt-2.5">
                  <span className="w-28 shrink-0 text-xs font-medium text-red-500">Rejected</span>
                  <span className="text-xs text-muted-foreground">{data.counts['REJECTED'] ?? 0}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent + expiring */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Latest applications</CardTitle>
              <Link href="/consultancy/inbox" className="text-xs font-medium text-primary hover:underline">Inbox</Link>
            </CardHeader>
            <CardContent>
              {!data || data.recentApps.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No applications yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.recentApps.slice(0, 5).map((a) => (
                    <Link key={a.id} href={`/consultancy/jobs/${a.job.id}/pipeline`} className="flex items-center gap-3 rounded-lg border p-2.5 transition-colors hover:bg-muted/50">
                      <MatchRing score={a.matchScore} size={34} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{a.seeker.user.fullName}</p>
                        <p className="truncate text-xs text-muted-foreground">{a.job.title}</p>
                      </div>
                      <StatusBadge status={a.status} withDot={false} />
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {data && data.expiring.length > 0 && (
            <Card className="border-amber-200">
              <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Clock className="h-4 w-4 text-amber-500" /> Expiring soon</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {data.expiring.map((j) => (
                  <Link key={j.id} href={`/consultancy/jobs/${j.id}/edit`} className="flex items-center justify-between rounded-lg border p-2.5 text-sm hover:bg-muted/50">
                    <span className="truncate font-medium">{j.title}</span>
                    <span className="shrink-0 text-xs text-amber-600">{formatDate(j.expiresAt)}</span>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
