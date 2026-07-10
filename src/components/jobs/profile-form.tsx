'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ResumeUploader, type ParsedResumeData } from '@/components/jobs/resume-uploader'
import { SkillsInput, ChipInput } from '@/components/jobs/skills-input'
import { api, ApiClientError } from '@/lib/api'

export interface SeekerProfileForm {
  fullName: string
  headline: string
  summary: string
  skills: string[]
  experienceYears: number | string
  currentLocation: string
  preferredLocations: string[]
  expectedCtcMin: number | string
  expectedCtcMax: number | string
  currentCtc: number | string
  noticePeriodDays: number | string
  resumeFileName?: string | null
}

const toLpa = (rupees?: number | null) => (rupees == null ? '' : String(Number((rupees / 100000).toFixed(2))))
const fromLpa = (lpa: number | string) => (lpa === '' || lpa == null ? null : Math.round(Number(lpa) * 100000))

export function ProfileForm({
  initial,
  submitLabel = 'Save profile',
  onSaved,
}: {
  initial: Partial<SeekerProfileForm> & { fullName: string }
  submitLabel?: string
  onSaved?: () => void
}) {
  const [form, setForm] = useState<SeekerProfileForm>({
    fullName: initial.fullName ?? '',
    headline: initial.headline ?? '',
    summary: initial.summary ?? '',
    skills: initial.skills ?? [],
    experienceYears: initial.experienceYears ?? '',
    currentLocation: initial.currentLocation ?? '',
    preferredLocations: initial.preferredLocations ?? [],
    expectedCtcMin: initial.expectedCtcMin ?? '',
    expectedCtcMax: initial.expectedCtcMax ?? '',
    currentCtc: initial.currentCtc ?? '',
    noticePeriodDays: initial.noticePeriodDays ?? '',
    resumeFileName: initial.resumeFileName,
  })
  const [saving, setSaving] = useState(false)

  function applyParsed(data: ParsedResumeData | null) {
    if (!data) return
    setForm((f) => ({
      ...f,
      headline: f.headline || data.headline || '',
      summary: f.summary || data.summary || '',
      skills: f.skills.length ? f.skills : data.skills.slice(0, 40),
      experienceYears: f.experienceYears !== '' ? f.experienceYears : (data.experienceYears ?? ''),
      currentLocation: f.currentLocation || data.locations[0] || '',
    }))
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await api.patch('/api/me/profile', {
        fullName: form.fullName,
        headline: form.headline || undefined,
        summary: form.summary || undefined,
        skills: form.skills,
        experienceYears: Number(form.experienceYears || 0),
        currentLocation: form.currentLocation || undefined,
        preferredLocations: form.preferredLocations,
        expectedCtcMin: fromLpa(form.expectedCtcMin),
        expectedCtcMax: fromLpa(form.expectedCtcMax),
        currentCtc: fromLpa(form.currentCtc),
        noticePeriodDays: form.noticePeriodDays === '' ? null : Number(form.noticePeriodDays),
      })
      toast.success('Profile saved')
      onSaved?.()
    } catch (err) {
      if (err instanceof ApiClientError && err.details) {
        const first = (err.details as { message?: string }[])[0]
        toast.error(first?.message ?? err.message)
      } else {
        toast.error(err instanceof ApiClientError ? err.message : 'Could not save')
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="space-y-8">
      {/* Resume */}
      <section>
        <h2 className="mb-1 font-display text-lg font-semibold text-ink">Resume</h2>
        <p className="mb-4 text-sm text-muted-foreground">Upload once — we’ll try to pre-fill the rest. Consultancies see this when you apply.</p>
        <ResumeUploader currentFileName={form.resumeFileName} onParsed={applyParsed} />
      </section>

      {/* Basics */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-ink">The basics</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="name">Full name</Label>
            <Input id="name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="headline">Headline</Label>
            <Input id="headline" placeholder="e.g. React Developer · 4 yrs" value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="summary">Professional summary</Label>
          <Textarea id="summary" rows={4} placeholder="A few lines about your experience and what you’re looking for…" value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
        </div>
      </section>

      {/* Skills */}
      <section className="space-y-2">
        <h2 className="font-display text-lg font-semibold text-ink">Skills</h2>
        <p className="text-sm text-muted-foreground">Add your strongest skills — these power job matching.</p>
        <SkillsInput value={form.skills} onChange={(skills) => setForm({ ...form, skills })} />
      </section>

      {/* Experience & location */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-ink">Experience & location</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="exp">Total experience (years)</Label>
            <Input id="exp" type="number" min={0} max={45} value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="loc">Current location</Label>
            <Input id="loc" placeholder="e.g. Coimbatore" value={form.currentLocation} onChange={(e) => setForm({ ...form, currentLocation: e.target.value })} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Preferred work locations</Label>
          <ChipInput value={form.preferredLocations} onChange={(preferredLocations) => setForm({ ...form, preferredLocations })} placeholder="Type a city and press Enter" />
        </div>
      </section>

      {/* Compensation */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-ink">Compensation & availability</h2>
        <p className="-mt-2 text-sm text-muted-foreground">All figures in lakhs per annum (LPA).</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="cur">Current CTC</Label>
            <Input id="cur" type="number" min={0} step="0.5" placeholder="e.g. 8" value={form.currentCtc} onChange={(e) => setForm({ ...form, currentCtc: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="min">Expected (min)</Label>
            <Input id="min" type="number" min={0} step="0.5" placeholder="e.g. 10" value={form.expectedCtcMin} onChange={(e) => setForm({ ...form, expectedCtcMin: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="max">Expected (max)</Label>
            <Input id="max" type="number" min={0} step="0.5" placeholder="e.g. 14" value={form.expectedCtcMax} onChange={(e) => setForm({ ...form, expectedCtcMax: e.target.value })} />
          </div>
        </div>
        <div className="space-y-1.5 sm:max-w-xs">
          <Label htmlFor="notice">Notice period (days)</Label>
          <Input id="notice" type="number" min={0} max={365} placeholder="e.g. 30" value={form.noticePeriodDays} onChange={(e) => setForm({ ...form, noticePeriodDays: e.target.value })} />
        </div>
      </section>

      <div className="flex justify-end gap-2 border-t pt-6">
        <Button type="submit" size="lg" disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : submitLabel}
        </Button>
      </div>
    </form>
  )
}

export { toLpa }
