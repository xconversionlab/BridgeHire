import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { Building2, MapPin, Globe, CheckCircle2, ArrowLeft, Briefcase } from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { VerifiedBadge } from '@/components/brand/verified-badge'
import { Button } from '@/components/ui/button'
import { JobCard, type JobCardData } from '@/components/jobs/job-card'
import { EmptyState } from '@/components/ui/empty-state'
import { getPublicOrg } from '@/server/services/orgs'
import { formatDate } from '@/lib/utils'

export const dynamic = 'force-dynamic'

interface Props {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  try {
    const org = await getPublicOrg(slug)
    return { title: org.name, description: org.description ?? `${org.name} — a verified consultancy on BridgeHire.` }
  } catch {
    return { title: 'Consultancy' }
  }
}

export default async function ConsultancyProfilePage({ params }: Props) {
  const { slug } = await params
  let org
  try {
    org = await getPublicOrg(slug)
  } catch {
    notFound()
  }

  const jobs: JobCardData[] = org.jobs.map((j) => ({
    id: j.id,
    title: j.title,
    locations: j.locations,
    jobType: j.jobType,
    minExpYears: j.minExpYears,
    maxExpYears: j.maxExpYears,
    salaryDisclosed: j.salaryDisclosed,
    salaryMin: j.salaryMin,
    salaryMax: j.salaryMax,
    mustSkills: j.mustSkills,
    postedAt: j.postedAt ? j.postedAt.toISOString() : null,
    org: { name: org.name, slug: org.slug, city: org.city, state: org.state },
  }))

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b bg-white/80 backdrop-blur">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/"><Logo /></Link>
          <Button asChild variant="ghost" size="sm"><Link href="/jobs"><ArrowLeft className="h-4 w-4" /> All jobs</Link></Button>
        </div>
      </header>

      {/* Header band */}
      <div className="border-b bg-white">
        <div className="container py-10">
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-accent text-primary">
              <Building2 className="h-8 w-8" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">{org.name}</h1>
                <VerifiedBadge size="md" />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" />{[org.city, org.state].filter(Boolean).join(', ')}</span>
                {org.website && (
                  <a href={org.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-primary hover:underline">
                    <Globe className="h-4 w-4" /> Website
                  </a>
                )}
                <span className="inline-flex items-center gap-1.5 text-emerald-700"><CheckCircle2 className="h-4 w-4" />Verified {org.verifiedAt ? formatDate(org.verifiedAt) : ''}</span>
              </div>
              {org.description && <p className="mt-4 max-w-2xl text-sm leading-relaxed text-foreground/80">{org.description}</p>}
            </div>
          </div>
        </div>
      </div>

      {/* Open roles */}
      <div className="container py-8">
        <h2 className="mb-4 flex items-center gap-2 font-display text-xl font-semibold text-ink">
          <Briefcase className="h-5 w-5 text-primary" /> Open roles ({jobs.length})
        </h2>
        {jobs.length === 0 ? (
          <EmptyState icon={Briefcase} title="No open roles right now" description="Check back soon — this consultancy isn’t hiring at the moment." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {jobs.map((job) => <JobCard key={job.id} job={job} />)}
          </div>
        )}
      </div>
    </div>
  )
}
