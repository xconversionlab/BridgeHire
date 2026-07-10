'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { ChevronDown, Loader2, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuLabel,
} from '@/components/ui/dropdown-menu'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { StatusBadge } from '@/components/brand/status-badge'
import { api, ApiClientError } from '@/lib/api'
import { PIPELINE_STAGES, TERMINAL_STATUSES, STATUS_META, REJECTION_REASONS, type AppStatus } from '@/lib/constants'

/**
 * StatusChanger — the core ATS action. Moves an application to another stage.
 * Rejecting requires a reason (PRD §9). Uses optimistic-concurrency `version`;
 * on STALE_UPDATE it surfaces the conflict and refreshes rather than clobbering.
 */
export function StatusChanger({
  applicationId,
  currentStatus,
  version,
  onChanged,
  size = 'sm',
}: {
  applicationId: string
  currentStatus: AppStatus
  version: number
  onChanged: () => void
  size?: 'sm' | 'default'
}) {
  const [busy, setBusy] = useState(false)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [rejectReason, setRejectReason] = useState<string>(REJECTION_REASONS[0]!.value)
  const [rejectNote, setRejectNote] = useState('')

  const isTerminal = (TERMINAL_STATUSES as readonly string[]).includes(currentStatus)

  async function move(to: AppStatus, extra?: { rejectionReason?: string; note?: string }) {
    setBusy(true)
    try {
      await api.patch(`/api/applications/${applicationId}/status`, {
        toStatus: to,
        version,
        rejectionReason: extra?.rejectionReason,
        note: extra?.note,
      })
      toast.success(`Moved to ${STATUS_META[to].shortLabel}`)
      onChanged()
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'STALE_UPDATE') {
        toast.error('Someone else updated this candidate', { description: 'Refreshing to the latest status.' })
        onChanged()
      } else {
        toast.error(err instanceof ApiClientError ? err.message : 'Could not update status')
      }
    } finally {
      setBusy(false)
      setRejectOpen(false)
    }
  }

  if (isTerminal) {
    return (
      <div className="inline-flex items-center gap-2">
        <StatusBadge status={currentStatus} />
        <span className="text-xs text-muted-foreground">· final</span>
      </div>
    )
  }

  const currentIndex = PIPELINE_STAGES.indexOf(currentStatus as (typeof PIPELINE_STAGES)[number])
  const nextStage = currentIndex >= 0 && currentIndex < PIPELINE_STAGES.length - 1 ? PIPELINE_STAGES[currentIndex + 1] : null

  return (
    <>
      <div className="inline-flex items-center gap-1.5">
        {/* Primary advance button */}
        {nextStage && (
          <Button size={size} onClick={() => move(nextStage)} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Advance to {STATUS_META[nextStage].shortLabel} <ArrowRight className="h-3.5 w-3.5" /></>}
          </Button>
        )}
        {/* Full stage menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size={size === 'sm' ? 'icon-sm' : 'icon'} variant="outline" disabled={busy}>
              <ChevronDown className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuLabel>Move to stage</DropdownMenuLabel>
            {PIPELINE_STAGES.map((stage) => (
              <DropdownMenuItem
                key={stage}
                disabled={stage === currentStatus}
                onClick={() => move(stage)}
                className={stage === currentStatus ? 'opacity-50' : ''}
              >
                <span className={`h-2 w-2 rounded-full ${STATUS_META[stage].dot}`} />
                {STATUS_META[stage].shortLabel}
                {stage === currentStatus && <span className="ml-auto text-xs text-muted-foreground">current</span>}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setRejectOpen(true)} className="text-destructive focus:text-destructive">
              <span className="h-2 w-2 rounded-full bg-red-500" /> Reject candidate
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Rejection reason dialog */}
      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject this candidate</DialogTitle>
            <DialogDescription>A reason is required. The candidate is notified that they weren’t moved forward (the specific reason stays internal).</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Reason</label>
              <Select value={rejectReason} onValueChange={setRejectReason}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {REJECTION_REASONS.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Internal note <span className="text-muted-foreground">(optional)</span></label>
              <Textarea rows={3} placeholder="Context for your team…" value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRejectOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={() => move('REJECTED', { rejectionReason: rejectReason, note: rejectNote || undefined })} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirm rejection'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
