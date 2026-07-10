'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search, Users2, MapPin, Briefcase, FileText, ExternalLink, Sparkles } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { VerificationBanner } from '@/components/layout/verification-banner'
import { Card, CardContent } from '@/components/ui/card'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { SkillsInput } from '@/components/jobs/skills-input'
import { api } from '@/lib/api'
import { initials, experienceLabel, formatSalaryRange } from '@/lib/utils'

interface TalentResult {
  id: string
  headline: string | null
  skills: string[]
  experienceYears: number | null
  currentLocation: string | null
  expectedCtcMin: number | null
  expectedCtcMax: number | null
  noticePeriodDays: number | null
  resumeFileKey: string | null
  scope: 'applied' | 'pool'
  user: { fullName: string }
}

export default function TalentPage() {
  const [scope, setScope] = useState<'applied' | 'pool'>('applied')
  const [q, setQ] = useState('')
  const [skills, setSkills] = useState<string[]>([])
  const [location, setLocation] = useState('')
  const [submitted, setSubmitted] = useState<{ q: string; skills: string[]; location: string; scope: string } | null>({ q: '', skills: [], location: '', scope: 'applied' })

  const qs = new URLSearchParams()
  if (submitted?.q) qs.set('q', submitted.q)
  submitted?.skills.forEach((s) => qs.append('skills', s))
  if (submitted?.location) qs.set('location', submitted.location)
  qs.set('scope', submitted?.scope ?? 'applied')

  const { data, isLoading } = useQuery({
    queryKey: ['talent', qs.toString()],
    queryFn: () => api.get<{ results: TalentResult[]; total: number }>(`/api/talent/search?${qs.toString()}`),
    enabled: !!submitted,
  })

  function runSearch() {
    setSubmitted({ q, skills, location, scope })
  }

  return (
    <div>
      <PageHeader title="Talent search" description="Find candidates who applied to you, plus those who opted into the public talent pool." />
      <VerificationBanner />

      <Tabs value={scope} onValueChange={(v) => { setScope(v as 'applied' | 'pool'); setSubmitted({ q, skills, location, scope: v }) }} className="mb-5">
        <TabsList>
          <TabsTrigger value="applied">My applicants</TabsTrigger>
          <TabsTrigger value="pool">Talent pool</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Search controls */}
      <Card className="mb-6">
        <CardContent className="space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Keyword</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input placeholder="Name or headline" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && runSearch()} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Location</Label>
              <Input placeholder="e.g. Bengaluru" value={location} onChange={(e) => setLocation(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && runSearch()} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Skills</Label>
            <SkillsInput value={skills} onChange={setSkills} placeholder="Add skills to filter by" max={10} />
          </div>
          <div className="flex justify-end">
            <Button onClick={runSearch}><Search className="h-4 w-4" /> Search</Button>
          </div>
        </CardContent>
      </Card>

      {scope === 'pool' && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-primary/20 bg-accent/30 px-4 py-2.5 text-sm text-foreground/80">
          <Sparkles className="mt-0.5 h-4 w-4 text-primary" />
          The talent pool shows only seekers who explicitly opted in to be discovered. You can view their profiles and resumes.
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-xl" />)}</div>
      ) : !data || data.results.length === 0 ? (
        <EmptyState icon={Users2} title="No candidates found" description={scope === 'applied' ? 'No applicants match these filters yet.' : 'No pool candidates match. Try fewer filters.'} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {data.results.map((t) => (
            <Card key={t.id} className="transition-shadow hover:shadow-pop">
              <CardContent className="p-5">
                <div className="flex items-start gap-3">
                  <Avatar className="h-11 w-11"><AvatarFallback>{initials(t.user.fullName)}</AvatarFallback></Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground">{t.user.fullName}</p>
                    {t.headline && <p className="truncate text-sm text-muted-foreground">{t.headline}</p>}
                  </div>
                  {t.scope === 'pool' && <Badge variant="default" className="shrink-0">Pool</Badge>}
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  {t.experienceYears != null && <span className="inline-flex items-center gap-1"><Briefcase className="h-3 w-3" />{experienceLabel(t.experienceYears)}</span>}
                  {t.currentLocation && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{t.currentLocation}</span>}
                  {(t.expectedCtcMin || t.expectedCtcMax) && <span>{formatSalaryRange(t.expectedCtcMin, t.expectedCtcMax)}</span>}
                </div>
                {t.skills.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {t.skills.slice(0, 6).map((s) => <Badge key={s} variant="neutral" className="font-normal">{s}</Badge>)}
                    {t.skills.length > 6 && <Badge variant="outline" className="font-normal">+{t.skills.length - 6}</Badge>}
                  </div>
                )}
                {t.resumeFileKey && (
                  <Button asChild variant="outline" size="sm" className="mt-4">
                    <a href={`/api/files/resume/${t.id}`} target="_blank" rel="noopener noreferrer">
                      <FileText className="h-4 w-4" /> View resume <ExternalLink className="h-3 w-3" />
                    </a>
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
