"use client"

import { useState } from 'react'
import Link from 'next/link'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Flag, ExternalLink, Loader2, CheckCircle2, XCircle } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger,
} from '@/components/ui/dialog'
import { Checkbox } from '@/components/ui/checkbox'
import { api, ApiClientError } from '@/lib/api'
import { timeAgo } from '@/lib/utils'

interface FlagRow {
  id: string
  reason: string
  note: string | null
  status: string
  createdAt: string
  job: { id: string; title: string; status: string; org: { name: string } }
  reporter: { fullName: string | null } | null
}

const REASON_LABELS: Record<string, string> = {
  SPAM: 'Spam or duplicate', FAKE: 'Looks fake', MISLEADING: 'Misleading details',
  INAPPROPRIATE: 'Inappropriate', OTHER: 'Other',
}

export default function AdminFlagsPage() {
  const qc = useQueryClient()
  const [status, setStatus] = useState<'OPEN' | 'RESOLVED' | 'DISMISSED'>('OPEN')
  const [resolving, setResolving] = useState<FlagRow | null>(null)
  const [closeJob, setCloseJob] = useState(false)
  const [busy, setBusy] = useState<'RESOLVED' | 'DISMISSED' | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['admin-flags', status],
    queryFn: () => api.get<FlagRow[]>(`/api/admin/flags?status=${status}`),
  })

  async function resolve(action: 'RESOLVED' | 'DISMISSED') {
    if (!resolving) return
    setBusy(action)
    try {
      await api.post(`/api/admin/flags/${resolving.id}/resolve`, { action, closeJob: action === 'RESOLVED' ? closeJob : false })
      toast.success(action === 'RESOLVED' ? 'Flag resolved' : 'Flag dismissed')
      qc.invalidateQueries({ queryKey: ['admin-flags'] })
      qc.invalidateQueries({ queryKey: ['admin-stats'] })
      setResolving(null)
      setCloseJob(false)
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not update')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div>
      <PageHeader title="Flagged jobs" description="Review reports from users and take action." />

      <Tabs value={status} onValueChange={(v) => setStatus(v as 'OPEN' | 'RESOLVED' | 'DISMISSED')} className="mb-5">
        <TabsList>
          <TabsTrigger value="OPEN">Open</TabsTrigger>
          <TabsTrigger value="RESOLVED">Resolved</TabsTrigger>
          <TabsTrigger value="DISMISSED">Dismissed</TabsTrigger>
        </TabsList>
      </Tabs>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
      ) : !data || data.length === 0 ? (
        <EmptyState icon={Flag} title={status === 'OPEN' ? 'No open flags' : `No ${status.toLowerCase()} flags`} description={status === 'OPEN' ? 'No job reports awaiting review.' : 'Nothing here.'} />
      ) : (
        <div className="space-y-3">
          {data.map((flag) => (
            <Card key={flag.id}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="danger">{REASON_LABELS[flag.reason] ?? flag.reason}</Badge>
                      <Link href={`/jobs/${flag.job.id}`} target="_blank" className="inline-flex items-center gap-1 font-medium text-foreground hover:text-primary">
                        {flag.job.title} <ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{flag.job.org.name} · Job status: {flag.job.status}</p>
                    {flag.note && <p className="mt-2 rounded-lg border bg-muted/30 p-2.5 text-sm text-foreground/80">“{flag.note}”</p>}
                    <p className="mt-2 text-xs text-muted-foreground">
                      Reported {timeAgo(flag.createdAt)}{flag.reporter?.fullName ? ` by ${flag.reporter.fullName}` : ''}
                    </p>
                  </div>
                  {flag.status === 'OPEN' && (
                    <Button size="sm" onClick={() => setResolving(flag)}>Review</Button>
                  )}
                  {flag.status !== 'OPEN' && (
                    <Badge variant={flag.status === 'RESOLVED' ? 'success' : 'neutral'}>{flag.status}</Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Resolve dialog */}
      <Dialog open={!!resolving} onOpenChange={(o) => { if (!o) { setResolving(null); setCloseJob(false) } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review flag</DialogTitle>
            <DialogDescription>Decide how to handle this report for “{resolving?.job.title}”.</DialogDescription>
          </DialogHeader>
          <label className="flex items-start gap-2.5 rounded-lg border p-3">
            <Checkbox checked={closeJob} onCheckedChange={(v) => setCloseJob(v === true)} className="mt-0.5" />
            <span className="text-sm text-foreground/80">Also close this job posting (removes it from the marketplace)</span>
          </label>
          <DialogFooter>
            <Button variant="ghost" onClick={() => resolve('DISMISSED')} disabled={!!busy}>
              {busy === 'DISMISSED' ? <Loader2 className="h-4 w-4 animate-spin" /> : <><XCircle className="h-4 w-4" /> Dismiss</>}
            </Button>
            <Button onClick={() => resolve('RESOLVED')} disabled={!!busy}>
              {busy === 'RESOLVED' ? <Loader2 className="h-4 w-4 animate-spin" /> : <><CheckCircle2 className="h-4 w-4" /> Resolve</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
