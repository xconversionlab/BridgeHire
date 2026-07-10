import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { MapPin, Briefcase, IndianRupee, GraduationCap, Clock, ArrowLeft, Building2, CheckCircle2 } from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { VerifiedBadge } from '@/components/brand/verified-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ApplyPanel } from '@/components/jobs/apply-panel'
import { getPublicJob } from '@/server/services/jobs'
import { getSessionUser } from '@/server/auth/session'
import { formatSalaryRange, expRangeLabel, timeAgo, formatDate } from '@/lib/utils'
import { JOB_TYPES } from '@/lib/constants'

export const dynamic = 'force-dynamic'

interface Props {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  try {
    const job = await getPublicJob(id)
    return {
      title: `${job.title} at ${job.org.name}`,
      description: `${job.title} — ${expRangeLabel(job.minExpYears, job.maxExpYears)} · ${job.locations.join(', ')}. Apply through BridgeHire.`,
    }
  } catch {
    return { title: 'Job' }
  }
}

const typeLabel = (v: string) => JOB_TYPES.find((t) => t.value === v)?.label ?? v

export default async function JobDetailPage({ params }: Props) {
  const { id } = await params
  const user = await getSessionUser()
  let job
  try {
    job = await getPublicJob(id, user?.role === 'SEEKER' ? user.id : undefined)
  } catch {
    notFound()
  }

  const closed = job.status !== 'OPEN'

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b bg-white/80 backdrop-blur">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/"><Logo /></Link>
          <Button asChild variant="ghost" size="sm"><Link href="/jobs"><ArrowLeft className="h-4 w-4" /> All jobs</Link></Button>
        </div>
      </header>

      <div className="container py-8">
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Main */}
          <div className="lg:col-span-2">
            {closed && (
              <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                This role is no longer accepting applications.
              </div>
            )}
            <div className="flex items-center gap-2">
              <Link href={`/c/${job.org.slug}`} className="text-sm font-medium text-muted-foreground hover:text-primary">{job.org.name}</Link>
              <VerifiedBadge />
            </div>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">{job.title}</h1>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" />{job.locations.join(', ')}</span>
              <span className="inline-flex items-center gap-1.5"><Briefcase className="h-4 w-4" />{expRangeLabel(job.minExpYears, job.maxExpYears)}</span>
              <span className="inline-flex items-center gap-1.5"><IndianRupee className="h-4 w-4" />{formatSalaryRange(job.salaryMin, job.salaryMax, job.salaryDisclosed)}</span>
              {job.education && <span className="inline-flex items-center gap-1.5"><GraduationCap className="h-4 w-4" />{job.education}</span>}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge variant="default">{typeLabel(job.jobType)}</Badge>
              {job.postedAt && <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Clock className="h-3 w-3" />Posted {timeAgo(job.postedAt)}</span>}
            </div>

            {/* Skills */}
            <div className="mt-6 space-y-4">
              {job.mustSkills.length > 0 && (
                <div>
                  <h2 className="mb-2 text-sm font-semibold text-foreground">Must-have skills</h2>
                  <div className="flex flex-wrap gap-1.5">
                    {job.mustSkills.map((s) => <Badge key={s} variant="default" className="font-normal">{s}</Badge>)}
                  </div>
                </div>
              )}
              {job.goodSkills.length > 0 && (
                <div>
                  <h2 className="mb-2 text-sm font-semibold text-foreground">Good to have</h2>
                  <div className="flex flex-wrap gap-1.5">
                    {job.goodSkills.map((s) => <Badge key={s} variant="neutral" className="font-normal">{s}</Badge>)}
                  </div>
                </div>
              )}
            </div>

            {/* Description */}
            <div className="mt-8">
              <h2 className="mb-3 font-display text-lg font-semibold text-ink">About this role</h2>
              <div className="prose prose-sm max-w-none whitespace-pre-wrap text-sm leading-relaxed text-foreground/80">
                {job.description}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 space-y-4">
              <div className="rounded-xl border bg-card p-5 shadow-card">
                {typeof job.matchScore === 'number' && (
                  <div className="mb-4 rounded-lg bg-accent/50 p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-accent-foreground">Your match</span>
                      <span className="font-display text-lg font-bold text-primary">{job.matchScore}%</span>
                    </div>
                    {job.matchDetail && job.matchDetail.missingMust.length > 0 && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Missing: {job.matchDetail.missingMust.slice(0, 3).join(', ')}
                      </p>
                    )}
                  </div>
                )}
                {closed ? (
                  <Button size="lg" disabled className="w-full">Applications closed</Button>
                ) : (
                  <ApplyPanel jobId={job.id} jobTitle={job.title} hasApplied={job.hasApplied ?? false} applicationId={job.myApplication?.id} />
                )}
              </div>

              <div className="rounded-xl border bg-card p-5 shadow-card">
                <div className="flex items-center gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-primary">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">{job.org.name}</p>
                    <p className="text-xs text-muted-foreground">{[job.org.city, job.org.state].filter(Boolean).join(', ')}</p>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-1.5 text-xs text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Verified {job.org.verifiedAt ? `on ${formatDate(job.org.verifiedAt)}` : 'consultancy'}
                </div>
                <Button asChild variant="outline" size="sm" className="mt-4 w-full">
                  <Link href={`/c/${job.org.slug}`}>View consultancy</Link>
                </Button>
              </div>

              <p className="px-1 text-xs text-muted-foreground">
                Verified consultancies typically respond within 3–5 working days.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
