'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { Loader2, Send, Flag, CheckCircle2, Bookmark } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useMe } from '@/lib/hooks'
import { api, ApiClientError } from '@/lib/api'

const FLAG_REASONS = [
  { value: 'SPAM', label: 'Spam or duplicate' },
  { value: 'FAKE', label: 'Looks fake' },
  { value: 'MISLEADING', label: 'Misleading details' },
  { value: 'INAPPROPRIATE', label: 'Inappropriate content' },
  { value: 'OTHER', label: 'Something else' },
]

export function ApplyPanel({
  jobId,
  jobTitle,
  hasApplied,
  applicationId,
}: {
  jobId: string
  jobTitle: string
  hasApplied: boolean
  applicationId?: string | null
}) {
  const { data: me, isLoading } = useMe()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [expectedCtc, setExpectedCtc] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [applied, setApplied] = useState(hasApplied)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (me?.user?.role !== 'SEEKER') return
    api.get<Array<{ job: { id: string } }>>('/api/saved-jobs')
      .then((rows) => setSaved(rows.some((row) => row.job.id === jobId)))
      .catch(() => undefined)
  }, [me?.user?.role, jobId])

  async function toggleSave() {
    setSaving(true)
    try {
      if (saved) {
        await api.del(`/api/saved-jobs/${jobId}`)
        setSaved(false)
        toast.success('Removed from saved jobs')
      } else {
        await api.post('/api/saved-jobs', { jobId })
        setSaved(true)
        toast.success('Saved')
      }
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not update saved jobs')
    } finally {
      setSaving(false)
    }
  }

  async function submit() {
    setSubmitting(true)
    try {
      await api.post('/api/applications', {
        jobId,
        seekerNote: note || undefined,
        expectedCtc: expectedCtc ? Number(expectedCtc) * 100000 : undefined,
      })
      setApplied(true)
      setOpen(false)
      toast.success('Application sent!', { description: 'Track its progress under My Applications.' })
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'DUPLICATE_APPLICATION') {
        setApplied(true)
        setOpen(false)
      }
      toast.error(err instanceof ApiClientError ? err.message : 'Could not apply')
    } finally {
      setSubmitting(false)
    }
  }

  if (isLoading) return <Button size="lg" disabled className="w-full"><Loader2 className="h-4 w-4 animate-spin" /></Button>

  // Not signed in → prompt
  if (!me?.user) {
    return (
      <div className="space-y-2">
        <Button asChild size="lg" className="w-full">
          <Link href={`/register?next=/jobs/${jobId}`}>Sign up to apply</Link>
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          Already have an account? <Link href="/login" className="text-primary hover:underline">Sign in</Link>
        </p>
      </div>
    )
  }

  // Signed in but not a seeker
  if (me.user.role !== 'SEEKER') {
    return <p className="rounded-lg border bg-muted/40 p-3 text-center text-sm text-muted-foreground">Applications are made from seeker accounts.</p>
  }

  if (applied) {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-700">
          <CheckCircle2 className="h-4 w-4" /> You’ve applied to this role
        </div>
        <Button asChild variant="outline" size="lg" className="w-full">
          <Link href={applicationId ? `/seeker/applications/${applicationId}` : '/seeker/applications'}>Track application</Link>
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={toggleSave} disabled={saving}>
          <Bookmark className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} /> {saved ? 'Saved' : 'Save job'}
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button size="lg" className="w-full"><Send className="h-4 w-4" /> Apply now</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Apply to {jobTitle}</DialogTitle>
            <DialogDescription>Your profile and resume are shared with the consultancy. Add anything else you’d like them to know.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ctc">Expected CTC (LPA) <span className="text-muted-foreground">(optional)</span></Label>
              <Input id="ctc" type="number" min={0} step="0.5" placeholder="e.g. 12" value={expectedCtc} onChange={(e) => setExpectedCtc(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="note">Note to consultancy <span className="text-muted-foreground">(optional)</span></Label>
              <Textarea id="note" rows={4} maxLength={1000} placeholder="A short note on why you’re a strong fit…" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={submit} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Submit application'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Button type="button" variant="outline" className="w-full" onClick={toggleSave} disabled={saving}>
        <Bookmark className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} /> {saved ? 'Saved' : 'Save job'}
      </Button>
      <ReportJob jobId={jobId} />
    </div>
  )
}

function ReportJob({ jobId }: { jobId: string }) {
  const { data: me } = useMe()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('SPAM')
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!me?.user) {
    return (
      <Link href={`/login?next=/jobs/${jobId}`} className="mx-auto flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <Flag className="h-3 w-3" /> Sign in to report this job
      </Link>
    )
  }

  async function report() {
    setSubmitting(true)
    try {
      await api.post(`/api/jobs/${jobId}/flag`, { reason, note: note || undefined })
      setOpen(false)
      toast.success('Thanks for the report', { description: 'Our team will review this posting.' })
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not submit report')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="mx-auto flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <Flag className="h-3 w-3" /> Report this job
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Report this job</DialogTitle>
          <DialogDescription>Help us keep BridgeHire trustworthy. What’s wrong with this posting?</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Select value={reason} onValueChange={setReason}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {FLAG_REASONS.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Textarea rows={3} maxLength={500} placeholder="Add details (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="destructive" onClick={report} disabled={submitting}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Submit report'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
