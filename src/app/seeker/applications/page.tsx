'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { FileText, MapPin, Building2, ChevronRight } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { StatusBadge } from '@/components/brand/status-badge'
import { StageTrackMini } from '@/components/brand/stage-track'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { api } from '@/lib/api'
import { timeAgo, formatSalaryRange } from '@/lib/utils'
import type { AppStatus } from '@/lib/constants'

interface AppRow {
  id: string
  status: AppStatus
  appliedAt: string
  updatedAt: string
  matchScore: number
  job: {
    id: string
    title: string
    locations: string[]
    salaryDisclosed: boolean
    salaryMin: number | null
    salaryMax: number | null
    status: string
    org: { name: string; slug: string; city: string | null }
  }
}

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'interview', label: 'Interviews' },
  { key: 'closed', label: 'Closed' },
]

function inFilter(status: AppStatus, filter: string): boolean {
  if (filter === 'all') return true
  if (filter === 'active') return !['JOINED', 'REJECTED', 'WITHDRAWN'].includes(status)
  if (filter === 'interview') return ['INTERVIEW_SCHEDULED', 'INTERVIEWED', 'OFFER_EXTENDED', 'OFFER_ACCEPTED'].includes(status)
  if (filter === 'closed') return ['JOINED', 'REJECTED', 'WITHDRAWN'].includes(status)
  return true
}

export default function ApplicationsPage() {
  const [filter, setFilter] = useState('all')
  const { data, isLoading } = useQuery({ queryKey: ['my-applications'], queryFn: () => api.get<AppRow[]>('/api/applications/mine') })

  const filtered = (data ?? []).filter((a) => inFilter(a.status, filter))

  return (
    <div>
      <PageHeader
        title="My applications"
        description="Every application, and exactly where it stands."
        action={<Button asChild variant="outline"><Link href="/jobs">Find more roles</Link></Button>}
      />

      <Tabs value={filter} onValueChange={setFilter} className="mb-5">
        <TabsList>
          {FILTERS.map((f) => (
            <TabsTrigger key={f.key} value={f.key}>{f.label}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={filter === 'all' ? 'No applications yet' : 'Nothing here'}
          description={filter === 'all' ? 'When you apply to roles, you’ll track them here in real time.' : 'Try a different filter.'}
          action={filter === 'all' ? <Button asChild><Link href="/jobs">Browse jobs</Link></Button> : undefined}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((a) => (
            <Link
              key={a.id}
              href={`/seeker/applications/${a.id}`}
              className="group block rounded-xl border bg-card p-5 shadow-card transition-all hover:border-primary/30 hover:shadow-pop"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Building2 className="h-3.5 w-3.5" />{a.job.org.name}
                  </div>
                  <h3 className="mt-0.5 font-display text-base font-semibold text-ink group-hover:text-primary">{a.job.title}</h3>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{a.job.locations.slice(0, 2).join(', ')}</span>
                    <span>{formatSalaryRange(a.job.salaryMin, a.job.salaryMax, a.job.salaryDisclosed)}</span>
                    <span>Applied {timeAgo(a.appliedAt)}</span>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <StatusBadge status={a.status} />
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </div>
              <div className="mt-4">
                <StageTrackMini status={a.status} />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
