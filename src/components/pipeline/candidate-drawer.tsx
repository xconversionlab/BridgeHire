'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  Mail, Phone, MapPin, Briefcase, IndianRupee, Clock, FileText, Loader2, Send, StickyNote, Tag, ExternalLink,
} from 'lucide-react'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { StatusBadge } from '@/components/brand/status-badge'
import { MatchRing } from '@/components/brand/match-ring'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusChanger } from '@/components/pipeline/status-changer'
import { api, ApiClientError } from '@/lib/api'
import { initials, formatSalaryRange, formatDateTime, timeAgo, experienceLabel } from '@/lib/utils'
import { STATUS_META, type AppStatus } from '@/lib/constants'

interface CandidateDetail {
  id: string
  status: AppStatus
  matchScore: number
  version: number
  tags: string[]
  seekerNote: string | null
  expectedCtc: number | null
  seeker: {
    id: string; headline: string | null; summary: string | null; skills: string[]
    experienceYears: number | null; currentLocation: string | null; preferredLocations: string[]
    expectedCtcMin: number | null; expectedCtcMax: number | null; currentCtc: number | null
    noticePeriodDays: number | null; resumeFileKey: string | null; resumeFileName: string | null
    completenessScore: number; user: { fullName: string; email: string | null; phone: string | null }
  }
  job: { id: string; title: string; mustSkills: string[]; goodSkills: string[] }
  matchDetail: { matchedMust: string[]; matchedGood: string[]; missingMust: string[] }
  events: { id: string; fromStatus: AppStatus | null; toStatus: AppStatus; note: string | null; createdAt: string; actor: { fullName: string | null } | null }[]
  notes: { id: string; body: string; createdAt: string; author: { id: string; fullName: string | null } }[]
  interview: { scheduledAt: string; mode: string; detail: string | null; note: string | null } | null
}

function toLocalInput(iso?: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function InterviewForm({
  applicationId,
  interview,
  onSaved,
}: {
  applicationId: string
  interview: { scheduledAt: string; mode: string; detail: string | null; note: string | null } | null
  onSaved: () => void
}) {
  const [when, setWhen] = useState(toLocalInput(interview?.scheduledAt))
  const [mode, setMode] = useState(interview?.mode ?? 'VIDEO')
  const [detail, setDetail] = useState(interview?.detail ?? '')
  const [note, setNote] = useState(interview?.note ?? '')
  const [saving, setSaving] = useState(false)

  async function save() {
    if (!when) { toast.error('Choose a date and time'); return }
    setSaving(true)
    try {
      await api.post(`/api/applications/${applicationId}/interview`, {
        scheduledAt: new Date(when).toISOString(),
        mode,
        detail,
        note,
      })
      toast.success('Interview shared with the candidate')
      onSaved()
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not save the interview')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mt-4 space-y-2 rounded-lg border p-3">
      <p className="text-sm font-medium">Interview</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <Input type="datetime-local" aria-label="Interview date and time" value={when} onChange={(e) => setWhen(e.target.value)} />
        <select aria-label="Interview mode" className="h-10 rounded-md border bg-background px-3 text-sm" value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="VIDEO">Video</option>
          <option value="PHONE">Phone</option>
          <option value="IN_PERSON">In person</option>
        </select>
      </div>
      <Input aria-label="Meeting link or address" placeholder="Link or address" value={detail} onChange={(e) => setDetail(e.target.value)} />
      <Input aria-label="Note for the candidate" placeholder="Note the candidate can see" value={note} onChange={(e) => setNote(e.target.value)} />
      <Button type="button" size="sm" variant="outline" onClick={save} disabled={saving}>
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save interview'}
      </Button>
    </div>
  )
}

export function CandidateDrawer({
  applicationId,
  open,
  onClose,
}: {
  applicationId: string | null
  open: boolean
  onClose: () => void
}) {
  const qc = useQueryClient()
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['candidate', applicationId],
    queryFn: () => api.get<CandidateDetail>(`/api/pipeline/candidates/${applicationId}`),
    enabled: !!applicationId && open,
  })

  const [note, setNote] = useState('')
  const [addingNote, setAddingNote] = useState(false)
  const [tagInput, setTagInput] = useState('')

  async function addNote() {
    if (!note.trim() || !applicationId) return
    setAddingNote(true)
    try {
      await api.post(`/api/applications/${applicationId}/notes`, { body: note })
      setNote('')
      refetch()
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not add note')
    } finally {
      setAddingNote(false)
    }
  }

  async function addTag() {
    if (!tagInput.trim() || !applicationId || !data) return
    const next = Array.from(new Set([...data.tags, tagInput.trim()]))
    setTagInput('')
    try {
      await api.patch(`/api/applications/${applicationId}/tags`, { tags: next })
      refetch()
    } catch {
      toast.error('Could not add tag')
    }
  }
  async function removeTag(t: string) {
    if (!applicationId || !data) return
    try {
      await api.patch(`/api/applications/${applicationId}/tags`, { tags: data.tags.filter((x) => x !== t) })
      refetch()
    } catch {
      toast.error('Could not remove tag')
    }
  }

  function onStatusChanged() {
    refetch()
    qc.invalidateQueries({ queryKey: ['pipeline'] })
    qc.invalidateQueries({ queryKey: ['job-pipeline'] })
  }

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full p-0 sm:max-w-xl">
        {isLoading || !data ? (
          <div className="space-y-4 p-6">
            <Skeleton className="h-16 rounded-xl" />
            <Skeleton className="h-40 rounded-xl" />
          </div>
        ) : (
          <div className="flex h-full flex-col">
            {/* Header */}
            <div className="border-b p-6">
              <div className="flex items-start gap-4">
                <Avatar className="h-14 w-14 text-base">
                  <AvatarFallback>{initials(data.seeker.user.fullName)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-xl font-bold text-ink">{data.seeker.user.fullName}</h2>
                  {data.seeker.headline && <p className="text-sm text-muted-foreground">{data.seeker.headline}</p>}
                  <div className="mt-1.5 flex items-center gap-2">
                    <StatusBadge status={data.status} />
                    <span className="text-xs text-muted-foreground">for {data.job.title}</span>
                  </div>
                </div>
                <MatchRing score={data.matchScore} size={48} />
              </div>

              {/* Contact */}
              <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
                {data.seeker.user.email && <a href={`mailto:${data.seeker.user.email}`} className="inline-flex items-center gap-1.5 hover:text-primary"><Mail className="h-3.5 w-3.5" />{data.seeker.user.email}</a>}
                {data.seeker.user.phone && <a href={`tel:${data.seeker.user.phone}`} className="inline-flex items-center gap-1.5 hover:text-primary"><Phone className="h-3.5 w-3.5" />{data.seeker.user.phone}</a>}
              </div>

              {/* Quick actions */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <StatusChanger
                  applicationId={data.id}
                  currentStatus={data.status}
                  version={data.version}
                  onChanged={onStatusChanged}
                />
                {data.seeker.resumeFileKey && (
                  <Button asChild variant="outline" size="sm">
                    <a href={`/api/files/resume/${data.seeker.id}`} target="_blank" rel="noopener noreferrer">
                      <FileText className="h-4 w-4" /> Resume <ExternalLink className="h-3 w-3" />
                    </a>
                  </Button>
                )}
              </div>
              {data && <InterviewForm applicationId={data.id} interview={data.interview} onSaved={refetch} />}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6">
              <Tabs defaultValue="profile">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="profile">Profile</TabsTrigger>
                  <TabsTrigger value="notes">Notes {data.notes.length > 0 && `(${data.notes.length})`}</TabsTrigger>
                  <TabsTrigger value="history">History</TabsTrigger>
                </TabsList>

                <TabsContent value="profile" className="space-y-5">
                  {/* Key facts */}
                  <div className="grid grid-cols-2 gap-3">
                    <Fact icon={Briefcase} label="Experience" value={data.seeker.experienceYears != null ? experienceLabel(data.seeker.experienceYears) : '—'} />
                    <Fact icon={MapPin} label="Location" value={data.seeker.currentLocation ?? '—'} />
                    <Fact icon={IndianRupee} label="Expected CTC" value={formatSalaryRange(data.seeker.expectedCtcMin, data.seeker.expectedCtcMax) || '—'} />
                    <Fact icon={Clock} label="Notice period" value={data.seeker.noticePeriodDays != null ? `${data.seeker.noticePeriodDays} days` : '—'} />
                  </div>

                  {/* Match breakdown */}
                  <div>
                    <p className="mb-2 text-sm font-semibold">Skills match</p>
                    <div className="flex flex-wrap gap-1.5">
                      {data.job.mustSkills.map((s) => {
                        const has = data.matchDetail.matchedMust.includes(s)
                        return <Badge key={s} variant={has ? 'success' : 'danger'} className="font-normal">{s}</Badge>
                      })}
                      {data.job.goodSkills.map((s) => {
                        const has = data.matchDetail.matchedGood.includes(s)
                        return <Badge key={s} variant={has ? 'success' : 'neutral'} className="font-normal">{s}{!has && ' '}</Badge>
                      })}
                    </div>
                  </div>

                  {/* All skills */}
                  {data.seeker.skills.length > 0 && (
                    <div>
                      <p className="mb-2 text-sm font-semibold">Candidate skills</p>
                      <div className="flex flex-wrap gap-1.5">
                        {data.seeker.skills.map((s) => <Badge key={s} variant="neutral" className="font-normal">{s}</Badge>)}
                      </div>
                    </div>
                  )}

                  {data.seeker.summary && (
                    <div>
                      <p className="mb-1.5 text-sm font-semibold">Summary</p>
                      <p className="whitespace-pre-wrap text-sm text-foreground/80">{data.seeker.summary}</p>
                    </div>
                  )}

                  {data.seekerNote && (
                    <div className="rounded-lg border bg-muted/40 p-3">
                      <p className="mb-1 text-xs font-semibold text-muted-foreground">Note from candidate</p>
                      <p className="whitespace-pre-wrap text-sm text-foreground/80">{data.seekerNote}</p>
                    </div>
                  )}

                  {/* Tags */}
                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><Tag className="h-3.5 w-3.5" /> Tags</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {data.tags.map((t) => (
                        <Badge key={t} variant="default" className="gap-1 font-normal">
                          {t}
                          <button onClick={() => removeTag(t)} className="ml-0.5 hover:text-destructive">×</button>
                        </Badge>
                      ))}
                      <input
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                        placeholder="+ tag"
                        className="h-6 w-20 rounded border border-dashed bg-transparent px-2 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
                      />
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="notes" className="space-y-4">
                  <div className="space-y-2">
                    <Textarea placeholder="Add a private note visible to your team…" value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
                    <div className="flex justify-end">
                      <Button size="sm" onClick={addNote} disabled={addingNote || !note.trim()}>
                        {addingNote ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Send className="h-4 w-4" /> Add note</>}
                      </Button>
                    </div>
                  </div>
                  {data.notes.length === 0 ? (
                    <div className="flex flex-col items-center py-8 text-center text-sm text-muted-foreground">
                      <StickyNote className="mb-2 h-6 w-6 opacity-40" /> No notes yet
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {data.notes.map((n) => (
                        <div key={n.id} className="rounded-lg border p-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-foreground">{n.author.fullName}</span>
                            <span className="text-[11px] text-muted-foreground">{timeAgo(n.createdAt)}</span>
                          </div>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-foreground/80">{n.body}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="history">
                  <ol className="relative space-y-4 border-l-2 border-border pl-5">
                    {[...data.events].reverse().map((ev, i) => {
                      const meta = STATUS_META[ev.toStatus]
                      return (
                        <li key={ev.id} className="relative">
                          <span className={`absolute -left-[23px] h-3 w-3 rounded-full ring-4 ring-background ${i === 0 ? meta.dot : 'bg-border'}`} />
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-medium">{meta.label}</p>
                            <span className="text-[11px] text-muted-foreground">{formatDateTime(ev.createdAt)}</span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {ev.actor?.fullName ? `by ${ev.actor.fullName}` : 'System'}
                            {ev.note && ev.note !== ev.toStatus && ` · ${ev.note}`}
                          </p>
                        </li>
                      )
                    })}
                  </ol>
                </TabsContent>
              </Tabs>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

function Fact({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Icon className="h-3.5 w-3.5" />{label}</p>
      <p className="mt-1 text-sm font-medium text-foreground">{value}</p>
    </div>
  )
}
