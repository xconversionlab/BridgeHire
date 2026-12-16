'use client'

import { use, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowLeft, MapPin, Building2, IndianRupee, Clock, Loader2, CircleDot } from 'lucide-react'
import { StatusBadge } from '@/components/brand/status-badge'
import { StageTrack } from '@/components/brand/stage-track'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import {
  AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction,
} from '@/components/ui/alert-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { api, ApiClientError } from '@/lib/api'
import { formatSalaryRange, formatDateTime, timeAgo } from '@/lib/utils'
import { STATUS_META, type AppStatus } from '@/lib/constants'

interface AppDetail {
  id: string
  status: AppStatus
  appliedAt: string
  matchScore: number
  seekerNote: string | null
  rejectionReason: string | null
  withdrawnReason: string | null
  job: {
    id: string
    title: string
    description: string
    locations: string[]
    salaryDisclosed: boolean
    salaryMin: number | null
    salaryMax: number | null
    status: string
    org: { name: string; slug: string; city: string | null; state: string | null }
  }
  events: { id: string; fromStatus: AppStatus | null; toStatus: AppStatus; createdAt: string }[]
  interview: { scheduledAt: string; mode: string; detail: string | null; note: string | null } | null
  placement: { recruiterConfirmedAt: string | null; seekerConfirmedAt: string | null } | null
}

export default function ApplicationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const [withdrawing, setWithdrawing] = useState(false)
  const [reason, setReason] = useState('')

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['application', id],
    queryFn: () => api.get<AppDetail>(`/api/applications/${id}`),
    retry: false,
  })

  async function confirmJoined() {
    setConfirming(true)
    try {
      await api.post(`/api/applications/${id}/placement`)
      toast.success('Placement confirmed')
      refetch()
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not confirm')
    } finally {
      setConfirming(false)
    }
  }

  async function withdraw() {
    setWithdrawing(true)
    try {
      await api.post(`/api/applications/${id}/withdraw`, { reason: reason || undefined })
      toast.success('Application withdrawn')
      refetch()
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not withdraw')
    } finally {
      setWithdrawing(false)
    }
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-40 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    )
  }
  if (error || !data) {
    return (
      <div className="mx-auto max-w-3xl">
        <Button asChild variant="ghost" size="sm" className="mb-4"><Link href="/seeker/applications"><ArrowLeft className="h-4 w-4" /> Back</Link></Button>
        <Card><CardContent className="py-12 text-center text-muted-foreground">This application couldn’t be found.</CardContent></Card>
      </div>
    )
  }

  const isTerminal = ['JOINED', 'REJECTED', 'WITHDRAWN'].includes(data.status)
  const canWithdraw = !isTerminal

  return (
    <div className="mx-auto max-w-3xl">
      <Button asChild variant="ghost" size="sm" className="mb-4"><Link href="/seeker/applications"><ArrowLeft className="h-4 w-4" /> My applications</Link></Button>

      {/* Header card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <Link href={`/c/${data.job.org.slug}`} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary">
                <Building2 className="h-3.5 w-3.5" />{data.job.org.name}
              </Link>
              <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">{data.job.title}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{data.job.locations.join(', ')}</span>
                <span className="inline-flex items-center gap-1"><IndianRupee className="h-3.5 w-3.5" />{formatSalaryRange(data.job.salaryMin, data.job.salaryMax, data.job.salaryDisclosed)}</span>
                <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />Applied {timeAgo(data.appliedAt)}</span>
              </div>
            </div>
            <StatusBadge status={data.status} />
          </div>

          {/* Signature journey */}
          <div className="mt-6 rounded-xl border bg-muted/30 p-5">
            <p className="mb-4 text-xs font-medium uppercase tracking-wide text-muted-foreground">Your journey</p>
            <StageTrack status={data.status} size="lg" />
            <p className="mt-4 text-sm text-muted-foreground">{STATUS_META[data.status].seekerHint}</p>
            {data.interview && (
              <div className="mt-4 rounded-lg border bg-white p-3 text-sm">
                <p className="font-medium text-foreground">Interview</p>
                <p className="mt-1 text-muted-foreground">
                  {formatDateTime(data.interview.scheduledAt)} · {data.interview.mode === 'IN_PERSON' ? 'In person' : data.interview.mode === 'PHONE' ? 'Phone' : 'Video'}
                  {data.interview.detail ? ` · ${data.interview.detail}` : ''}
                </p>
                {data.interview.note && <p className="mt-1 text-muted-foreground">{data.interview.note}</p>}
              </div>
            )}
            {data.status === 'JOINED' && data.placement && !data.placement.seekerConfirmedAt && (
              <div className="mt-4 flex flex-col gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-emerald-900">The consultancy recorded that you joined. Confirm only if that is true.</p>
                <Button size="sm" onClick={confirmJoined} disabled={confirming}>
                  {confirming ? <Loader2 className="h-4 w-4 animate-spin" /> : 'I joined'}
                </Button>
              </div>
            )}
            {data.placement?.seekerConfirmedAt && (
              <p className="mt-4 text-sm font-medium text-emerald-700">You confirmed this placement.</p>
            )}
          </div>

          <div className="mt-4 flex items-center gap-3">
            <Button asChild variant="outline" size="sm"><Link href={`/jobs/${data.job.id}`}>View job posting</Link></Button>
            {canWithdraw && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">Withdraw application</Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Withdraw this application?</AlertDialogTitle>
                    <AlertDialogDescription>
                      The consultancy will be notified. This can’t be undone — you’d need to apply again, if the role is still open.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <Textarea placeholder="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} rows={2} />
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep it</AlertDialogCancel>
                    <AlertDialogAction onClick={withdraw} disabled={withdrawing} className="bg-destructive hover:bg-destructive/90">
                      {withdrawing ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Withdraw'}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Timeline */}
      <Card className="mt-6">
        <CardHeader><CardTitle className="text-base">Status history</CardTitle></CardHeader>
        <CardContent>
          <ol className="relative space-y-5 border-l-2 border-border pl-6">
            {[...data.events].reverse().map((ev, idx) => {
              const meta = STATUS_META[ev.toStatus]
              const isLatest = idx === 0
              return (
                <li key={ev.id} className="relative">
                  <span className={`absolute -left-[29px] flex h-4 w-4 items-center justify-center rounded-full ring-4 ring-background ${isLatest ? meta.dot : 'bg-border'}`}>
                    {isLatest && <CircleDot className="h-4 w-4 text-white" strokeWidth={0} />}
                  </span>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-foreground">{meta.label}</p>
                    <StatusBadge status={ev.toStatus} withDot={false} className="shrink-0" />
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{formatDateTime(ev.createdAt)}</p>
                </li>
              )
            })}
          </ol>
        </CardContent>
      </Card>

      {/* Your note */}
      {data.seekerNote && (
        <Card className="mt-6">
          <CardHeader><CardTitle className="text-base">Your note to the consultancy</CardTitle></CardHeader>
          <CardContent><p className="whitespace-pre-wrap text-sm text-foreground/80">{data.seekerNote}</p></CardContent>
        </Card>
      )}
    </div>
  )
}
