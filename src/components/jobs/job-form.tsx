'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { SkillsInput, ChipInput } from '@/components/jobs/skills-input'
import { api, ApiClientError } from '@/lib/api'
import { JOB_TYPES } from '@/lib/constants'
import { draftJobDescription } from '@/lib/job-draft'

export interface JobFormValues {
  title: string
  description: string
  mustSkills: string[]
  goodSkills: string[]
  minExpYears: number | string
  maxExpYears: number | string
  education: string
  jobType: string
  locations: string[]
  salaryDisclosed: boolean
  salaryMin: number | string
  salaryMax: number | string
  clientContext: string
  expiresAt: string
}

const toLpa = (r?: number | null) => (r == null ? '' : String(Number((r / 100000).toFixed(2))))
const fromLpa = (v: number | string) => (v === '' ? null : Math.round(Number(v) * 100000))

export function JobForm({
  jobId,
  initial,
}: {
  jobId?: string
  initial?: Partial<JobFormValues>
}) {
  const router = useRouter()
  const [form, setForm] = useState<JobFormValues>({
    title: initial?.title ?? '',
    description: initial?.description ?? '',
    mustSkills: initial?.mustSkills ?? [],
    goodSkills: initial?.goodSkills ?? [],
    minExpYears: initial?.minExpYears ?? '',
    maxExpYears: initial?.maxExpYears ?? '',
    education: initial?.education ?? '',
    jobType: initial?.jobType ?? 'FULL_TIME',
    locations: initial?.locations ?? [],
    salaryDisclosed: initial?.salaryDisclosed ?? true,
    salaryMin: initial?.salaryMin ?? '',
    salaryMax: initial?.salaryMax ?? '',
    clientContext: initial?.clientContext ?? '',
    expiresAt: initial?.expiresAt ?? '',
  })
  const [saving, setSaving] = useState(false)

  async function submit(status: 'OPEN' | 'DRAFT') {
    if (form.mustSkills.length === 0) { toast.error('Add at least one must-have skill'); return }
    if (form.locations.length === 0) { toast.error('Add at least one location'); return }
    setSaving(true)
    const payload = {
      title: form.title,
      description: form.description,
      mustSkills: form.mustSkills,
      goodSkills: form.goodSkills,
      minExpYears: Number(form.minExpYears || 0),
      maxExpYears: form.maxExpYears === '' ? null : Number(form.maxExpYears),
      education: form.education || undefined,
      jobType: form.jobType,
      locations: form.locations,
      salaryDisclosed: form.salaryDisclosed,
      salaryMin: form.salaryDisclosed ? fromLpa(form.salaryMin) : null,
      salaryMax: form.salaryDisclosed ? fromLpa(form.salaryMax) : null,
      clientContext: form.clientContext || undefined,
      expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
      status,
    }
    try {
      if (jobId) {
        const updated = await api.patch<{ duplicateWarning?: string | null }>(`/api/jobs/${jobId}`, payload)
        toast.success('Job updated')
        if (updated.duplicateWarning) toast.message(updated.duplicateWarning)
      } else {
        const created = await api.post<{ duplicateWarning?: string | null }>('/api/jobs', payload)
        toast.success(status === 'OPEN' ? 'Job posted' : 'Draft saved')
        if (created.duplicateWarning) toast.message(created.duplicateWarning)
      }
      router.push('/consultancy/jobs')
      router.refresh()
    } catch (err) {
      if (err instanceof ApiClientError && err.details) {
        const first = (err.details as { message?: string }[])[0]
        toast.error(first?.message ?? err.message)
      } else {
        toast.error(err instanceof ApiClientError ? err.message : 'Could not save job')
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit('OPEN') }} className="space-y-8">
      <section className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="title">Job title</Label>
          <Input id="title" placeholder="e.g. Senior React Developer" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required minLength={4} />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="desc">Description</Label>
            <button
              type="button"
              className="text-xs font-medium text-primary hover:underline"
              onClick={() => {
                const draft = draftJobDescription({
                  title: form.title,
                  mustSkills: form.mustSkills,
                  locations: form.locations,
                  minExpYears: form.minExpYears,
                  jobType: form.jobType,
                })
                if (form.description.trim() && !window.confirm('Replace the current description with a draft?')) return
                setForm({ ...form, description: draft })
              }}
            >
              Draft from these details
            </button>
          </div>
          <Textarea id="desc" rows={8} placeholder="Describe the role, responsibilities, and what you’re looking for…" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required minLength={40} />
          <p className="text-xs text-muted-foreground">{form.description.length} characters (minimum 40)</p>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-ink">Requirements</h2>
        <div className="space-y-1.5">
          <Label>Must-have skills</Label>
          <SkillsInput value={form.mustSkills} onChange={(mustSkills) => setForm({ ...form, mustSkills })} />
        </div>
        <div className="space-y-1.5">
          <Label>Good-to-have skills</Label>
          <SkillsInput value={form.goodSkills} onChange={(goodSkills) => setForm({ ...form, goodSkills })} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="minexp">Min experience (yrs)</Label>
            <Input id="minexp" type="number" min={0} max={45} value={form.minExpYears} onChange={(e) => setForm({ ...form, minExpYears: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="maxexp">Max experience (yrs)</Label>
            <Input id="maxexp" type="number" min={0} max={50} placeholder="optional" value={form.maxExpYears} onChange={(e) => setForm({ ...form, maxExpYears: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="jobtype">Job type</Label>
            <Select value={form.jobType} onValueChange={(v) => setForm({ ...form, jobType: v })}>
              <SelectTrigger id="jobtype"><SelectValue /></SelectTrigger>
              <SelectContent>{JOB_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="edu">Education <span className="text-muted-foreground">(optional)</span></Label>
          <Input id="edu" placeholder="e.g. B.E./B.Tech in CS or related" value={form.education} onChange={(e) => setForm({ ...form, education: e.target.value })} />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-ink">Location & compensation</h2>
        <div className="space-y-1.5">
          <Label>Locations</Label>
          <ChipInput value={form.locations} onChange={(locations) => setForm({ ...form, locations })} placeholder="Type a city and press Enter" max={6} />
        </div>
        <div className="rounded-lg border p-4">
          <label className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Disclose salary range</p>
              <p className="text-xs text-muted-foreground">Roles with a visible range attract more applicants.</p>
            </div>
            <Switch checked={form.salaryDisclosed} onCheckedChange={(v) => setForm({ ...form, salaryDisclosed: v })} />
          </label>
          {form.salaryDisclosed && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="salmin">Minimum (LPA)</Label>
                <Input id="salmin" type="number" min={0} step="0.5" placeholder="e.g. 10" value={form.salaryMin} onChange={(e) => setForm({ ...form, salaryMin: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="salmax">Maximum (LPA)</Label>
                <Input id="salmax" type="number" min={0} step="0.5" placeholder="e.g. 16" value={form.salaryMax} onChange={(e) => setForm({ ...form, salaryMax: e.target.value })} />
              </div>
            </div>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="expires">Auto-close date <span className="text-muted-foreground">(optional)</span></Label>
            <Input id="expires" type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ctx">Internal client context <span className="text-muted-foreground">(private — never shown to candidates)</span></Label>
          <Textarea id="ctx" rows={2} placeholder="Notes about the client / role for your team only" value={form.clientContext} onChange={(e) => setForm({ ...form, clientContext: e.target.value })} />
        </div>
      </section>

      <div className="flex flex-wrap justify-end gap-2 border-t pt-6">
        <Button type="button" variant="outline" onClick={() => submit('DRAFT')} disabled={saving}>Save as draft</Button>
        <Button type="submit" disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : jobId ? 'Save changes' : 'Post job'}
        </Button>
      </div>
    </form>
  )
}

export { toLpa as jobToLpa }
