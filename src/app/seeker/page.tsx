'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { FileText, Search, TrendingUp, Sparkles, ArrowRight, Upload, CheckCircle2, Bookmark } from 'lucide-react'
import { PageHeader, StatCard } from '@/components/layout/page-header'
import { StatusBadge } from '@/components/brand/status-badge'
import { JobCard, type JobCardData } from '@/components/jobs/job-card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { useMe } from '@/lib/hooks'
import { api } from '@/lib/api'
import { timeAgo } from '@/lib/utils'
import type { AppStatus } from '@/lib/constants'

interface DashboardData {
  profile: { completenessScore: number; resumeFileKey: string | null }
  counts: Record<string, number>
  active: number
  recent: { id: string; status: AppStatus; updatedAt: string; job: { title: string; org: { name: string } } }[]
}

export default function SeekerDashboard() {
  const { data: me } = useMe()
  const { data, isLoading } = useQuery({
    queryKey: ['seeker-dashboard'],
    queryFn: () => api.get<DashboardData | null>('/api/dashboard/seeker'),
  })
  const { data: recommended } = useQuery({
    queryKey: ['recommended-jobs'],
    queryFn: () => api.get<{ jobs: JobCardData[] }>('/api/jobs?sort=match&limit=4&excludeApplied=true'),
  })
  const { data: saved } = useQuery({
    queryKey: ['saved-jobs'],
    queryFn: () => api.get<Array<{ savedAt: string; job: JobCardData }>>('/api/saved-jobs'),
  })

  const firstName = me?.user?.fullName?.split(' ')[0] ?? 'there'
  const totalApplied = data ? Object.values(data.counts).reduce((a, b) => a + b, 0) : 0
  const joined = data?.counts['JOINED'] ?? 0
  const completeness = data?.profile.completenessScore ?? 0

  return (
    <div>
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="Here’s where your job search stands today."
        action={<Button asChild><Link href="/jobs"><Search className="h-4 w-4" /> Find jobs</Link></Button>}
      />

      {/* Profile strength nudge */}
      {completeness < 100 && (
        <Card className="mb-6 border-primary/20 bg-accent/30">
          <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex-1">
              <div className="mb-2 flex items-center justify-between">
                <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Sparkles className="h-4 w-4 text-primary" /> Profile strength
                </p>
                <span className="text-sm font-bold text-primary">{completeness}%</span>
              </div>
              <Progress value={completeness} />
              <p className="mt-2 text-xs text-muted-foreground">
                {data?.profile.resumeFileKey ? 'Complete your profile to get better matches.' : 'Upload your resume to start applying.'}
              </p>
            </div>
            <Button asChild variant={completeness < 40 ? 'default' : 'outline'} className="shrink-0">
              <Link href="/seeker/profile">
                {data?.profile.resumeFileKey ? 'Complete profile' : <><Upload className="h-4 w-4" /> Upload resume</>}
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Stats */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Total applications" value={totalApplied} icon={FileText} tone="primary" />
          <StatCard label="Active" value={data?.active ?? 0} icon={TrendingUp} hint="In progress right now" />
          <StatCard label="Placements" value={joined} icon={CheckCircle2} tone="success" />
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Recent activity */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Recent activity</CardTitle>
              <Link href="/seeker/applications" className="text-xs font-medium text-primary hover:underline">View all</Link>
            </CardHeader>
            <CardContent>
              {!data || data.recent.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No applications yet.</p>
              ) : (
                <div className="space-y-3">
                  {data.recent.map((a) => (
                    <Link key={a.id} href={`/seeker/applications/${a.id}`} className="block rounded-lg border p-3 transition-colors hover:bg-muted/50">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">{a.job.title}</p>
                          <p className="truncate text-xs text-muted-foreground">{a.job.org.name}</p>
                        </div>
                        <StatusBadge status={a.status} />
                      </div>
                      <p className="mt-1.5 text-[11px] text-muted-foreground">Updated {timeAgo(a.updatedAt)}</p>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Recommended jobs */}
        <div className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-ink">Recommended for you</h2>
            <Link href="/jobs" className="text-sm font-medium text-primary hover:underline">Browse all <ArrowRight className="inline h-3 w-3" /></Link>
          </div>
          {!recommended ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-xl" />)}
            </div>
          ) : recommended.jobs.length === 0 ? (
            <EmptyState icon={Search} title="No roles to show yet" description="Add skills to your profile to get personalised recommendations." action={<Button asChild variant="outline"><Link href="/seeker/profile">Update profile</Link></Button>} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {recommended.jobs.map((job) => <JobCard key={job.id} job={job} />)}
            </div>
          )}
        </div>
      </div>

      {saved && saved.length > 0 && (
        <div className="mt-8">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
              <Bookmark className="h-4 w-4 text-primary" /> Saved jobs
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {saved.slice(0, 4).map((row) => <JobCard key={row.job.id} job={row.job} />)}
          </div>
        </div>
      )}
    </div>
  )
}
