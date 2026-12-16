'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  ShieldCheck, Building2, MapPin, Globe, FileText, ExternalLink, Loader2, CheckCircle2, XCircle, Clock,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api, ApiClientError } from '@/lib/api'
import { timeAgo, formatDate } from '@/lib/utils'
import { KYC_DOC_TYPES } from '@/lib/constants'

interface QueueItem {
  id: string
  name: string
  city: string | null
  state: string | null
  verificationStatus: string
  createdAt: string
  kycCount: number
  owner: { fullName: string; email: string | null }
}

interface OrgReview {
  id: string
  name: string
  city: string | null
  state: string | null
  pincode: string | null
  description: string | null
  website: string | null
  gstNumber: string | null
  panNumber: string | null
  verificationStatus: string
  verificationNotes: string | null
  createdAt: string
  owner: { fullName: string; email: string | null; phone: string | null }
  kycDocuments: { id: string; type: string; fileName: string; createdAt: string }[]
}

export default function VerificationsPage() {
  const [filter, setFilter] = useState<'PENDING' | 'ALL'>('PENDING')
  const [reviewId, setReviewId] = useState<string | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['verification-queue', filter],
    queryFn: () => api.get<QueueItem[]>(`/api/admin/verification-queue?filter=${filter}`),
  })

  return (
    <div>
      <PageHeader title="Verifications" description="Review and approve consultancy documents." />

      <Tabs value={filter} onValueChange={(v) => setFilter(v as 'PENDING' | 'ALL')} className="mb-5">
        <TabsList>
          <TabsTrigger value="PENDING">Pending</TabsTrigger>
          <TabsTrigger value="ALL">All</TabsTrigger>
        </TabsList>
      </Tabs>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
      ) : !data || data.length === 0 ? (
        <EmptyState icon={ShieldCheck} title={filter === 'PENDING' ? 'Nothing to review' : 'No consultancies'} description={filter === 'PENDING' ? 'All caught up — no consultancies awaiting verification.' : 'No consultancies yet.'} />
      ) : (
        <div className="space-y-3">
          {data.map((org) => (
            <Card key={org.id} className="cursor-pointer transition-shadow hover:shadow-pop" onClick={() => setReviewId(org.id)}>
              <CardContent className="flex items-center justify-between p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-primary"><Building2 className="h-5 w-5" /></div>
                  <div>
                    <p className="font-semibold text-foreground">{org.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {[org.city, org.state].filter(Boolean).join(', ') || 'Location not set'} · {org.owner.fullName}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">Registered {timeAgo(org.createdAt)} · {org.kycCount} document{org.kycCount === 1 ? '' : 's'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <StatusPill status={org.verificationStatus} />
                  <Button size="sm" variant="outline">Review</Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ReviewDrawer orgId={reviewId} onClose={() => setReviewId(null)} />
    </div>
  )
}

function StatusPill({ status }: { status: string }) {
  if (status === 'VERIFIED') return <Badge variant="success" className="gap-1"><CheckCircle2 className="h-3 w-3" />Verified</Badge>
  if (status === 'REJECTED') return <Badge variant="danger" className="gap-1"><XCircle className="h-3 w-3" />Rejected</Badge>
  if (status === 'SUSPENDED') return <Badge variant="danger">Suspended</Badge>
  return <Badge variant="warning" className="gap-1"><Clock className="h-3 w-3" />Pending</Badge>
}

function ReviewDrawer({ orgId, onClose }: { orgId: string | null; onClose: () => void }) {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['org-review', orgId],
    queryFn: () => api.get<OrgReview>(`/api/admin/orgs/${orgId}`),
    enabled: !!orgId,
  })

  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState<'verify' | 'reject' | 'suspend' | null>(null)

  async function decide(decision: 'VERIFIED' | 'REJECTED' | 'SUSPENDED') {
    if ((decision === 'REJECTED' || decision === 'SUSPENDED') && !notes.trim()) {
      toast.error('Please add a note explaining the decision.')
      return
    }
    setBusy(decision === 'VERIFIED' ? 'verify' : decision === 'SUSPENDED' ? 'suspend' : 'reject')
    try {
      await api.post(`/api/admin/orgs/${orgId}/verify`, { decision, notes: notes || undefined })
      toast.success(decision === 'VERIFIED' ? 'Consultancy verified' : decision === 'SUSPENDED' ? 'Consultancy suspended' : 'Consultancy rejected')
      qc.invalidateQueries({ queryKey: ['verification-queue'] })
      qc.invalidateQueries({ queryKey: ['admin-stats'] })
      onClose()
      setNotes('')
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not update')
    } finally {
      setBusy(null)
    }
  }

  return (
    <Sheet open={!!orgId} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full p-0 sm:max-w-xl">
        {isLoading || !data ? (
          <div className="space-y-4 p-6"><Skeleton className="h-16 rounded-xl" /><Skeleton className="h-40 rounded-xl" /></div>
        ) : (
          <div className="flex h-full flex-col">
            <div className="border-b p-6">
              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-primary"><Building2 className="h-6 w-6" /></div>
                <div className="flex-1">
                  <h2 className="font-display text-xl font-bold text-ink">{data.name}</h2>
                  <StatusPill status={data.verificationStatus} />
                </div>
              </div>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              {/* Details */}
              <section className="space-y-3">
                <h3 className="text-sm font-semibold text-foreground">Organisation details</h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <DetailRow label="Location" value={[data.city, data.state, data.pincode].filter(Boolean).join(', ') || '—'} />
                  <DetailRow label="Website" value={data.website || '—'} link={data.website} />
                  <DetailRow label="GST number" value={data.gstNumber || '—'} mono />
                  <DetailRow label="PAN" value={data.panNumber || '—'} mono />
                </div>
                {data.description && (
                  <div className="rounded-lg border bg-muted/30 p-3">
                    <p className="text-xs font-medium text-muted-foreground">Description</p>
                    <p className="mt-1 text-sm text-foreground/80">{data.description}</p>
                  </div>
                )}
              </section>

              {/* Owner */}
              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-foreground">Owner</h3>
                <div className="rounded-lg border p-3 text-sm">
                  <p className="font-medium text-foreground">{data.owner.fullName}</p>
                  <p className="text-muted-foreground">{data.owner.email} · {data.owner.phone}</p>
                </div>
              </section>

              {/* Documents */}
              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-foreground">Documents ({data.kycDocuments.length})</h3>
                {data.kycDocuments.length === 0 ? (
                  <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">No documents uploaded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {data.kycDocuments.map((doc) => {
                      const label = KYC_DOC_TYPES.find((t) => t.value === doc.type)?.label ?? doc.type
                      return (
                        <a key={doc.id} href={`/api/files/kyc/${doc.id}`} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-lg border p-3 transition-colors hover:bg-muted/50">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-primary"><FileText className="h-4 w-4" /></div>
                            <div>
                              <p className="text-sm font-medium text-foreground">{label}</p>
                              <p className="text-xs text-muted-foreground">{doc.fileName}</p>
                            </div>
                          </div>
                          <ExternalLink className="h-4 w-4 text-muted-foreground" />
                        </a>
                      )
                    })}
                  </div>
                )}
              </section>

              {/* Decision */}
              {(data.verificationStatus === 'PENDING' || data.verificationStatus === 'REJECTED') && (
                <section className="space-y-2">
                  <h3 className="text-sm font-semibold text-foreground">Decision</h3>
                  <Textarea placeholder="Notes (required for rejection, optional for approval)" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
                </section>
              )}
              {data.verificationStatus === 'VERIFIED' && data.verificationNotes && (
                <p className="text-sm text-muted-foreground">Note: {data.verificationNotes}</p>
              )}
            </div>

            {/* Actions */}
            {(data.verificationStatus === 'PENDING' || data.verificationStatus === 'REJECTED') && (
              <div className="flex gap-2 border-t p-6">
                <Button variant="outline" className="flex-1 border-destructive/40 text-destructive hover:bg-destructive/5" onClick={() => decide('REJECTED')} disabled={!!busy}>
                  {busy === 'reject' ? <Loader2 className="h-4 w-4 animate-spin" /> : <><XCircle className="h-4 w-4" /> Reject</>}
                </Button>
                <Button className="flex-1 bg-emerald-600 hover:bg-emerald-700" onClick={() => decide('VERIFIED')} disabled={!!busy}>
                  {busy === 'verify' ? <Loader2 className="h-4 w-4 animate-spin" /> : <><CheckCircle2 className="h-4 w-4" /> Verify</>}
                </Button>
              </div>
            )}
            {data.verificationStatus === 'VERIFIED' && (
              <div className="space-y-3 border-t p-6">
                <Textarea placeholder="Why is this consultancy being suspended?" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
                <Button variant="outline" className="w-full border-destructive/40 text-destructive" onClick={() => decide('SUSPENDED')} disabled={!!busy}>
                  {busy === 'suspend' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Suspend consultancy'}
                </Button>
              </div>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

function DetailRow({ label, value, mono, link }: { label: string; value: string; mono?: boolean; link?: string | null }) {
  return (
    <div className="rounded-lg border p-2.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      {link ? (
        <a href={link} target="_blank" rel="noopener noreferrer" className="mt-0.5 block truncate text-sm text-primary hover:underline">{value}</a>
      ) : (
        <p className={`mt-0.5 truncate text-sm text-foreground ${mono ? 'font-mono' : ''}`}>{value}</p>
      )}
    </div>
  )
}
