'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { Search, SlidersHorizontal, Briefcase, Loader2, X } from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { JobCard, type JobCardData } from '@/components/jobs/job-card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, SheetFooter } from '@/components/ui/sheet'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { useMe } from '@/lib/hooks'
import { api } from '@/lib/api'
import { JOB_TYPES } from '@/lib/constants'

interface SearchResult {
  jobs: JobCardData[]
  total: number
  page: number
  pages: number
}

interface Filters {
  q: string
  location: string
  jobType: string
  salaryMin: string
  sort: 'recent' | 'salary' | 'match'
}

const EMPTY: Filters = { q: '', location: '', jobType: '', salaryMin: '', sort: 'recent' }

export default function JobsPage() {
  const { data: me } = useMe()
  const [draft, setDraft] = useState<Filters>(EMPTY)
  const [applied, setApplied] = useState<Filters>(EMPTY)
  const [page, setPage] = useState(1)

  const qs = new URLSearchParams()
  if (applied.q) qs.set('q', applied.q)
  if (applied.location) qs.set('location', applied.location)
  if (applied.jobType) qs.set('jobType', applied.jobType)
  if (applied.salaryMin) qs.set('salaryMin', String(Number(applied.salaryMin) * 100000))
  qs.set('sort', applied.sort)
  qs.set('page', String(page))

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['jobs', qs.toString()],
    queryFn: () => api.get<SearchResult>(`/api/jobs?${qs.toString()}`),
  })

  function runSearch() {
    setPage(1)
    setApplied(draft)
  }
  function clearAll() {
    setDraft(EMPTY)
    setApplied(EMPTY)
    setPage(1)
  }

  const activeFilterCount = [applied.location, applied.jobType, applied.salaryMin].filter(Boolean).length
  const dashHref = me?.user ? (me.user.role === 'CONSULTANCY' ? '/consultancy' : me.user.role === 'ADMIN' ? '/admin' : '/seeker') : null

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b bg-white/80 backdrop-blur">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/"><Logo /></Link>
          {dashHref ? (
            <Button asChild size="sm"><Link href={dashHref}>Dashboard</Link></Button>
          ) : (
            <div className="flex gap-2">
              <Button asChild variant="ghost" size="sm"><Link href="/login">Sign in</Link></Button>
              <Button asChild size="sm"><Link href="/register">Get started</Link></Button>
            </div>
          )}
        </div>
      </header>

      <div className="container py-8">
        <div className="mb-6">
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">Open roles from verified consultancies</h1>
          <p className="mt-1 text-muted-foreground">Every posting here is from a consultancy we’ve verified.</p>
        </div>

        {/* Search bar */}
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by title, skill or consultancy"
              className="pl-9"
              value={draft.q}
              onChange={(e) => setDraft({ ...draft, q: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && runSearch()}
            />
          </div>
          <div className="flex gap-2">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" className="relative">
                  <SlidersHorizontal className="h-4 w-4" /> Filters
                  {activeFilterCount > 0 && <span className="ml-1 rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{activeFilterCount}</span>}
                </Button>
              </SheetTrigger>
              <SheetContent side="right">
                <SheetHeader><SheetTitle>Filter roles</SheetTitle></SheetHeader>
                <div className="space-y-4 p-6">
                  <div className="space-y-1.5">
                    <Label>Location</Label>
                    <Input placeholder="e.g. Bengaluru" value={draft.location} onChange={(e) => setDraft({ ...draft, location: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Job type</Label>
                    <Select value={draft.jobType || 'any'} onValueChange={(v) => setDraft({ ...draft, jobType: v === 'any' ? '' : v })}>
                      <SelectTrigger><SelectValue placeholder="Any" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="any">Any type</SelectItem>
                        {JOB_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Minimum salary (LPA)</Label>
                    <Input type="number" min={0} placeholder="e.g. 8" value={draft.salaryMin} onChange={(e) => setDraft({ ...draft, salaryMin: e.target.value })} />
                  </div>
                </div>
                <SheetFooter>
                  <Button variant="ghost" onClick={clearAll}>Clear</Button>
                  <Button onClick={runSearch}>Apply filters</Button>
                </SheetFooter>
              </SheetContent>
            </Sheet>
            <Button onClick={runSearch}>Search</Button>
          </div>
        </div>

        {/* Sort + count */}
        <div className="mt-5 flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {isLoading ? 'Searching…' : `${data?.total ?? 0} role${data?.total === 1 ? '' : 's'} found`}
            {(applied.q || activeFilterCount > 0) && (
              <button onClick={clearAll} className="ml-2 inline-flex items-center gap-1 text-primary hover:underline">
                <X className="h-3 w-3" /> clear
              </button>
            )}
          </p>
          <Select value={applied.sort} onValueChange={(v) => { setApplied({ ...applied, sort: v as Filters['sort'] }); setDraft({ ...draft, sort: v as Filters['sort'] }) }}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">Most recent</SelectItem>
              <SelectItem value="salary">Highest salary</SelectItem>
              {me?.user?.role === 'SEEKER' && <SelectItem value="match">Best match</SelectItem>}
            </SelectContent>
          </Select>
        </div>

        {/* Results */}
        <div className="mt-5">
          {isLoading ? (
            <div className="grid gap-4 md:grid-cols-2">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-48 rounded-xl" />)}
            </div>
          ) : !data || data.jobs.length === 0 ? (
            <EmptyState icon={Briefcase} title="No roles match your search" description="Try broadening your filters or searching a different skill or city." action={<Button variant="outline" onClick={clearAll}>Clear filters</Button>} />
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                {data.jobs.map((job) => <JobCard key={job.id} job={job} />)}
              </div>
              {data.pages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                  <span className="px-3 text-sm text-muted-foreground">Page {data.page} of {data.pages}</span>
                  <Button variant="outline" size="sm" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>
                    {isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Next'}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
