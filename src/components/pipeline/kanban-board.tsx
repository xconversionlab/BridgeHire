'use client'

import { useState, useMemo } from 'react'
import { DragDropContext, Droppable, Draggable, type DropResult } from '@hello-pangea/dnd'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { StickyNote, GripVertical } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { MatchRing } from '@/components/brand/match-ring'
import { StatusBadge } from '@/components/brand/status-badge'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { api, ApiClientError } from '@/lib/api'
import { initials } from '@/lib/utils'
import { JOURNEY_STEPS, STATUS_META, REJECTION_REASONS, type AppStatus } from '@/lib/constants'
import { cn } from '@/lib/utils'

export interface PipelineCandidate {
  id: string
  status: AppStatus
  matchScore: number
  version: number
  tags: string[]
  noteCount: number
  appliedAt: string
  seeker: { id: string; headline: string | null; user: { fullName: string } }
  job?: { id: string; title: string }
}

/** Groups candidates by status into the pipeline columns. */
function groupByStage(candidates: PipelineCandidate[]) {
  const map: Record<string, PipelineCandidate[]> = {}
  for (const step of JOURNEY_STEPS) map[step.id] = []
  map.REJECTED = []
  for (const c of candidates) {
    if (c.status === 'REJECTED') {
      map.REJECTED!.push(c)
      continue
    }
    if (c.status === 'WITHDRAWN') continue
    const step = JOURNEY_STEPS.find((s) => (s.statuses as readonly string[]).includes(c.status))
    if (step) map[step.id]!.push(c)
  }
  return map
}

export function KanbanBoard({
  candidates,
  onOpenCandidate,
  showJob = false,
}: {
  candidates: PipelineCandidate[]
  onOpenCandidate: (id: string) => void
  showJob?: boolean
}) {
  const qc = useQueryClient()
  const [optimistic, setOptimistic] = useState<Record<string, AppStatus>>({})
  const [pendingReject, setPendingReject] = useState<{ candidate: PipelineCandidate } | null>(null)
  const [rejectReason, setRejectReason] = useState<string>(REJECTION_REASONS[0]!.value)
  const [rejectNote, setRejectNote] = useState('')

  // Apply optimistic overrides on top of server data
  const effective = useMemo(
    () => candidates.map((c) => (optimistic[c.id] ? { ...c, status: optimistic[c.id]! } : c)),
    [candidates, optimistic],
  )
  const columns = useMemo(() => groupByStage(effective), [effective])

  function invalidate() {
    qc.invalidateQueries({ queryKey: ['job-pipeline'] })
    qc.invalidateQueries({ queryKey: ['pipeline'] })
  }

  async function commitMove(candidate: PipelineCandidate, to: AppStatus, extra?: { rejectionReason?: string; note?: string }) {
    const from = candidate.status
    setOptimistic((o) => ({ ...o, [candidate.id]: to }))
    try {
      await api.patch(`/api/applications/${candidate.id}/status`, {
        toStatus: to,
        version: candidate.version,
        rejectionReason: extra?.rejectionReason,
        note: extra?.note,
      })
      if (to !== 'REJECTED') {
        toast.success(`Moved to ${STATUS_META[to].shortLabel}`, {
          action: {
            label: 'Undo',
            onClick: () => undoMove(candidate.id, from, to),
          },
        })
      } else {
        toast.success('Candidate rejected')
      }
      invalidate()
      // Clear optimistic override once server refetch will carry truth
      setOptimistic((o) => { const n = { ...o }; delete n[candidate.id]; return n })
    } catch (err) {
      setOptimistic((o) => { const n = { ...o }; delete n[candidate.id]; return n })
      if (err instanceof ApiClientError && err.code === 'STALE_UPDATE') {
        toast.error('Someone else moved this candidate', { description: 'Board refreshed to the latest.' })
        invalidate()
      } else {
        toast.error(err instanceof ApiClientError ? err.message : 'Could not move candidate')
      }
    }
  }

  async function undoMove(id: string, back: AppStatus, was: AppStatus) {
    // Fetch fresh version then move back
    setOptimistic((o) => ({ ...o, [id]: back }))
    try {
      const fresh = await api.get<{ version: number }>(`/api/pipeline/candidates/${id}`)
      await api.patch(`/api/applications/${id}/status`, { toStatus: back, version: fresh.version, note: 'Undo' })
      invalidate()
      setOptimistic((o) => { const n = { ...o }; delete n[id]; return n })
    } catch {
      toast.error('Could not undo')
      invalidate()
    }
  }

  function onDragEnd(result: DropResult) {
    const { destination, source, draggableId } = result
    if (!destination) return
    if (destination.droppableId === source.droppableId) return

    const destinationId = destination.droppableId
    const candidate = effective.find((c) => c.id === draggableId)
    if (!candidate) return

    if (destinationId === 'REJECTED') {
      setPendingReject({ candidate })
      setRejectReason(REJECTION_REASONS[0]!.value)
      setRejectNote('')
      return
    }
    const step = JOURNEY_STEPS.find((s) => s.id === destinationId)
    if (!step) return
    if ((step.statuses as readonly string[]).includes(candidate.status)) return
    commitMove(candidate, step.dropStatus)
  }

  return (
    <>
      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex gap-3 overflow-x-auto pb-4">
          {JOURNEY_STEPS.map((step) => {
            const items = columns[step.id] ?? []
            return (
              <div key={step.id} className="flex w-64 shrink-0 flex-col">
                <div className="mb-2 flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className={cn('h-2.5 w-2.5 rounded-full', step.id === 'JOINED' ? 'bg-emerald-600' : 'bg-primary')} />
                    <span className="text-sm font-semibold text-foreground">{step.label}</span>
                  </div>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">{items.length}</span>
                </div>
                <Droppable droppableId={step.id}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={cn(
                        'flex min-h-[120px] flex-1 flex-col gap-2 rounded-xl border-2 border-dashed p-2 transition-colors',
                        snapshot.isDraggingOver ? 'border-primary/40 bg-accent/30' : 'border-transparent bg-muted/40',
                      )}
                    >
                      {items.map((c, index) => (
                        <Draggable key={c.id} draggableId={c.id} index={index}>
                          {(prov, snap) => (
                            <div
                              ref={prov.innerRef}
                              {...prov.draggableProps}
                              {...prov.dragHandleProps}
                              onClick={() => onOpenCandidate(c.id)}
                              className={cn(
                                'group cursor-pointer rounded-lg border bg-card p-3 shadow-card transition-shadow',
                                snap.isDragging && 'shadow-pop ring-2 ring-primary/30',
                              )}
                            >
                              <div className="flex items-start gap-2.5">
                                <Avatar className="h-8 w-8 text-xs">
                                  <AvatarFallback>{initials(c.seeker.user.fullName)}</AvatarFallback>
                                </Avatar>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-semibold text-foreground">{c.seeker.user.fullName}</p>
                                  {showJob && c.job ? (
                                    <p className="truncate text-xs text-muted-foreground">{c.job.title}</p>
                                  ) : c.seeker.headline ? (
                                    <p className="truncate text-xs text-muted-foreground">{c.seeker.headline}</p>
                                  ) : null}
                                </div>
                                <MatchRing score={c.matchScore} size={30} />
                              </div>
                              {c.tags.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-1">
                                  {c.tags.slice(0, 3).map((t) => <Badge key={t} variant="neutral" className="px-1.5 py-0 text-[10px] font-normal">{t}</Badge>)}
                                </div>
                              )}
                              {c.noteCount > 0 && (
                                <div className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
                                  <StickyNote className="h-3 w-3" /> {c.noteCount}
                                </div>
                              )}
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                      {items.length === 0 && !snapshot.isDraggingOver && (
                        <p className="py-4 text-center text-xs text-muted-foreground/60">Drop here</p>
                      )}
                    </div>
                  )}
                </Droppable>
              </div>
            )
          })}
          <div className="flex w-56 shrink-0 flex-col">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-sm font-semibold text-red-600">Not selected</span>
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">{(columns.REJECTED ?? []).length}</span>
            </div>
            <Droppable droppableId="REJECTED">
              {(provided, snapshot) => (
                <div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  className={cn(
                    'flex min-h-[120px] flex-1 flex-col gap-2 rounded-xl border-2 border-dashed p-2',
                    snapshot.isDraggingOver ? 'border-red-300 bg-red-50' : 'border-transparent bg-red-50/40',
                  )}
                >
                  {(columns.REJECTED ?? []).map((c) => (
                    <button key={c.id} type="button" onClick={() => onOpenCandidate(c.id)} className="rounded-lg border bg-card p-3 text-left text-sm">
                      <p className="truncate font-medium">{c.seeker.user.fullName}</p>
                      <p className="truncate text-xs text-muted-foreground">{showJob ? c.job?.title : 'Not selected'}</p>
                    </button>
                  ))}
                  {provided.placeholder}
                  {(columns.REJECTED ?? []).length === 0 && !snapshot.isDraggingOver && (
                    <p className="py-4 text-center text-xs text-muted-foreground/70">Drop to reject</p>
                  )}
                </div>
              )}
            </Droppable>
          </div>
        </div>
      </DragDropContext>

      {/* Rejection dialog on drop→Rejected */}
      <Dialog open={!!pendingReject} onOpenChange={(o) => !o && setPendingReject(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject {pendingReject?.candidate.seeker.user.fullName}?</DialogTitle>
            <DialogDescription>A reason is required. The candidate is notified they weren’t moved forward; the specific reason stays internal.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Select value={rejectReason} onValueChange={setRejectReason}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {REJECTION_REASONS.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Textarea rows={3} placeholder="Internal note (optional)" value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPendingReject(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (pendingReject) commitMove(pendingReject.candidate, 'REJECTED', { rejectionReason: rejectReason, note: rejectNote || undefined })
                setPendingReject(null)
              }}
            >
              Confirm rejection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** List view alternative for the same data. */
export function PipelineList({
  candidates,
  onOpenCandidate,
  showJob = false,
}: {
  candidates: PipelineCandidate[]
  onOpenCandidate: (id: string) => void
  showJob?: boolean
}) {
  return (
    <div className="overflow-hidden rounded-xl border">
      <table className="w-full text-sm">
        <thead className="border-b bg-muted/40 text-left text-xs font-medium text-muted-foreground">
          <tr>
            <th className="px-4 py-2.5">Candidate</th>
            <th className="px-4 py-2.5">{showJob ? 'Role' : 'Headline'}</th>
            <th className="px-4 py-2.5">Match</th>
            <th className="px-4 py-2.5">Stage</th>
            <th className="px-4 py-2.5">Tags</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {candidates.map((c) => (
            <tr key={c.id} onClick={() => onOpenCandidate(c.id)} className="cursor-pointer transition-colors hover:bg-muted/40">
              <td className="px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <Avatar className="h-8 w-8 text-xs"><AvatarFallback>{initials(c.seeker.user.fullName)}</AvatarFallback></Avatar>
                  <span className="font-medium text-foreground">{c.seeker.user.fullName}</span>
                </div>
              </td>
              <td className="px-4 py-3 text-muted-foreground">{showJob ? c.job?.title : c.seeker.headline ?? '—'}</td>
              <td className="px-4 py-3"><MatchRing score={c.matchScore} size={32} /></td>
              <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-1">
                  {c.tags.slice(0, 2).map((t) => <Badge key={t} variant="neutral" className="font-normal">{t}</Badge>)}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
