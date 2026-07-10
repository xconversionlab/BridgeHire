'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Plus, MapPin, Users2, Eye, Pencil, MoreVertical, XCircle, CheckCircle2, Briefcase } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { VerificationBanner } from '@/components/layout/verification-banner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { api, ApiClientError } from '@/lib/api'
import { timeAgo, expRangeLabel, formatSalaryRange } from '@/lib/utils'

interface JobRow {
  id: string
  title: string
  status: 'DRAFT' | 'OPEN' | 'CLOSED' | 'FILLED'
  locations: string[]
  minExpYears: number
  maxExpYears: number | null
  salaryDisclosed: boolean
  salaryMin: number | null
  salaryMax: number | null
  applicationCount: number
  viewsCount: number
  postedAt: string | null
  createdAt: string
  _count: { applications: number }
}

const STATUS_STYLE: Record<string, { variant: 'default' | 'success' | 'neutral' | 'danger'; label: string }> = {
  OPEN: { variant: 'success', label: 'Open' },
  DRAFT: { variant: 'neutral', label: 'Draft' },
  CLOSED: { variant: 'neutral', label: 'Closed' },
  FILLED: { variant: 'default', label: 'Filled' },
}

export default function JobsListPage() {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({ queryKey: ['org-jobs'], queryFn: () => api.get<JobRow[]>('/api/org/jobs') })
  const [busy, setBusy] = useState<string | null>(null)

  async function close(id: string, filled: boolean) {
    setBusy(id)
    try {
      await api.post(`/api/jobs/${id}/close`, { filled })
      toast.success(filled ? 'Marked as filled' : 'Job closed')
      qc.invalidateQueries({ queryKey: ['org-jobs'] })
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not update')
    } finally {
      setBusy(null)
    }
  }

  const open = (data ?? []).filter((j) => j.status === 'OPEN' || j.status === 'DRAFT')
  const closed = (data ?? []).filter((j) => j.status === 'CLOSED' || j.status === 'FILLED')

  return (
    <div>
      <PageHeader
        title="Jobs"
        description="Manage your postings and jump into each pipeline."
        action={<Button asChild><Link href="/consultancy/jobs/new"><Plus className="h-4 w-4" /> Post a job</Link></Button>}
      />
      <VerificationBanner />

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
      ) : !data || data.length === 0 ? (
        <EmptyState icon={Briefcase} title="No jobs yet" description="Post your first role to start receiving applications." action={<Button asChild><Link href="/consultancy/jobs/new"><Plus className="h-4 w-4" /> Post a job</Link></Button>} />
      ) : (
        <div className="space-y-8">
          {open.length > 0 && (
            <div className="space-y-3">
              {open.map((job) => <JobListItem key={job.id} job={job} busy={busy === job.id} onClose={close} />)}
            </div>
          )}
          {closed.length > 0 && (
            <div>
              <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Closed & filled</h2>
              <div className="space-y-3">
                {closed.map((job) => <JobListItem key={job.id} job={job} busy={busy === job.id} onClose={close} />)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function JobListItem({ job, busy, onClose }: { job: JobRow; busy: boolean; onClose: (id: string, filled: boolean) => void }) {
  const style = STATUS_STYLE[job.status]!
  const active = job.status === 'OPEN' || job.status === 'DRAFT'
  return (
    <Card className="transition-all hover:shadow-pop">
      <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/consultancy/jobs/${job.id}/pipeline`} className="font-display text-base font-semibold text-ink hover:text-primary">{job.title}</Link>
            <Badge variant={style.variant}>{style.label}</Badge>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{job.locations.slice(0, 2).join(', ')}</span>
            <span>{expRangeLabel(job.minExpYears, job.maxExpYears)}</span>
            <span>{formatSalaryRange(job.salaryMin, job.salaryMax, job.salaryDisclosed)}</span>
            <span>{job.postedAt ? `Posted ${timeAgo(job.postedAt)}` : `Created ${timeAgo(job.createdAt)}`}</span>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-4 text-sm">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground"><Users2 className="h-4 w-4 text-primary" />{job._count.applications}</span>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground"><Eye className="h-4 w-4" />{job.viewsCount}</span>
          </div>
          <div className="flex items-center gap-1">
            <Button asChild size="sm" variant="outline"><Link href={`/consultancy/jobs/${job.id}/pipeline`}>Pipeline</Link></Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon-sm" variant="ghost" disabled={busy}><MoreVertical className="h-4 w-4" /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild><Link href={`/consultancy/jobs/${job.id}/edit`}><Pencil className="h-4 w-4" /> Edit</Link></DropdownMenuItem>
                <DropdownMenuItem asChild><Link href={`/jobs/${job.id}`} target="_blank"><Eye className="h-4 w-4" /> View public page</Link></DropdownMenuItem>
                {active && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => onClose(job.id, true)}><CheckCircle2 className="h-4 w-4" /> Mark as filled</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onClose(job.id, false)} className="text-destructive focus:text-destructive"><XCircle className="h-4 w-4" /> Close job</DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
