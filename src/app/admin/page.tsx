'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { Users2, Building2, Briefcase, ShieldAlert, TrendingUp, Flag, CheckCircle2, Clock } from 'lucide-react'
import { PageHeader, StatCard } from '@/components/layout/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'

interface Stats {
  users: { total: number; seekers: number; consultancies: number; admins: number }
  orgs: { total: number; verified: number; pending: number; rejected: number }
  jobs: { total: number; open: number }
  applications: { total: number; placements: number }
  pendingVerifications: number
  openFlags: number
}

export default function AdminOverview() {
  const { data, isLoading } = useQuery({ queryKey: ['admin-stats'], queryFn: () => api.get<Stats>('/api/admin/stats') })

  return (
    <div>
      <PageHeader title="Platform overview" description="BridgeHire at a glance." />

      {/* Action items */}
      {data && (data.pendingVerifications > 0 || data.openFlags > 0) && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2">
          {data.pendingVerifications > 0 && (
            <Link href="/admin/verifications">
              <Card className="border-amber-200 bg-amber-50/50 transition-shadow hover:shadow-pop">
                <CardContent className="flex items-center justify-between p-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-600"><ShieldAlert className="h-5 w-5" /></div>
                    <div>
                      <p className="font-semibold text-foreground">{data.pendingVerifications} verification{data.pendingVerifications === 1 ? '' : 's'} pending</p>
                      <p className="text-sm text-muted-foreground">Consultancies waiting for review</p>
                    </div>
                  </div>
                  <Button size="sm">Review</Button>
                </CardContent>
              </Card>
            </Link>
          )}
          {data.openFlags > 0 && (
            <Link href="/admin/flags">
              <Card className="border-red-200 bg-red-50/50 transition-shadow hover:shadow-pop">
                <CardContent className="flex items-center justify-between p-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-100 text-red-600"><Flag className="h-5 w-5" /></div>
                    <div>
                      <p className="font-semibold text-foreground">{data.openFlags} flagged job{data.openFlags === 1 ? '' : 's'}</p>
                      <p className="text-sm text-muted-foreground">Reports awaiting moderation</p>
                    </div>
                  </div>
                  <Button size="sm" variant="destructive">Moderate</Button>
                </CardContent>
              </Card>
            </Link>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
      ) : (
        <div className="space-y-6">
          <div>
            <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Users</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Total users" value={data?.users.total ?? 0} icon={Users2} tone="primary" />
              <StatCard label="Seekers" value={data?.users.seekers ?? 0} icon={Users2} />
              <StatCard label="Consultancies" value={data?.users.consultancies ?? 0} icon={Building2} />
              <StatCard label="Admins" value={data?.users.admins ?? 0} icon={ShieldAlert} />
            </div>
          </div>

          <div>
            <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Consultancies</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Verified" value={data?.orgs.verified ?? 0} icon={CheckCircle2} tone="success" />
              <StatCard label="Pending" value={data?.orgs.pending ?? 0} icon={Clock} tone="warning" />
              <StatCard label="Rejected" value={data?.orgs.rejected ?? 0} icon={ShieldAlert} />
              <StatCard label="Total" value={data?.orgs.total ?? 0} icon={Building2} />
            </div>
          </div>

          <div>
            <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Activity</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Open jobs" value={data?.jobs.open ?? 0} icon={Briefcase} tone="primary" />
              <StatCard label="Total jobs" value={data?.jobs.total ?? 0} icon={Briefcase} />
              <StatCard label="Applications" value={data?.applications.total ?? 0} icon={TrendingUp} />
              <StatCard label="Placements" value={data?.applications.placements ?? 0} icon={CheckCircle2} tone="success" />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
