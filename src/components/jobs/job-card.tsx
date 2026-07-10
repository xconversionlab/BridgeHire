import Link from 'next/link'
import { MapPin, Briefcase, Clock, IndianRupee } from 'lucide-react'
import { VerifiedBadge } from '@/components/brand/verified-badge'
import { MatchRing } from '@/components/brand/match-ring'
import { Badge } from '@/components/ui/badge'
import { formatSalaryRange, expRangeLabel, timeAgo } from '@/lib/utils'
import { JOB_TYPES } from '@/lib/constants'

export interface JobCardData {
  id: string
  title: string
  locations: string[]
  jobType: string
  minExpYears: number
  maxExpYears: number | null
  salaryDisclosed: boolean
  salaryMin: number | null
  salaryMax: number | null
  mustSkills: string[]
  postedAt: string | null
  applicationCount?: number
  matchScore?: number
  hasApplied?: boolean
  org: { name: string; slug: string; city: string | null; state: string | null }
}

const typeLabel = (v: string) => JOB_TYPES.find((t) => t.value === v)?.label ?? v

export function JobCard({ job }: { job: JobCardData }) {
  return (
    <Link
      href={`/jobs/${job.id}`}
      className="group block rounded-xl border bg-card p-5 shadow-card transition-all hover:border-primary/30 hover:shadow-pop"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-muted-foreground">{job.org.name}</span>
            <VerifiedBadge />
          </div>
          <h3 className="mt-1 font-display text-lg font-semibold leading-snug text-ink group-hover:text-primary">
            {job.title}
          </h3>
        </div>
        {typeof job.matchScore === 'number' && <MatchRing score={job.matchScore} />}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{job.locations.slice(0, 2).join(', ')}{job.locations.length > 2 ? ` +${job.locations.length - 2}` : ''}</span>
        <span className="inline-flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" />{expRangeLabel(job.minExpYears, job.maxExpYears)}</span>
        <span className="inline-flex items-center gap-1"><IndianRupee className="h-3.5 w-3.5" />{formatSalaryRange(job.salaryMin, job.salaryMax, job.salaryDisclosed)}</span>
      </div>

      {job.mustSkills.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {job.mustSkills.slice(0, 5).map((s) => (
            <Badge key={s} variant="neutral" className="font-normal">{s}</Badge>
          ))}
          {job.mustSkills.length > 5 && <Badge variant="outline" className="font-normal">+{job.mustSkills.length - 5}</Badge>}
        </div>
      )}

      <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{job.postedAt ? timeAgo(job.postedAt) : 'Recently posted'}</span>
        <div className="flex items-center gap-2">
          <span>{typeLabel(job.jobType)}</span>
          {job.hasApplied && <Badge variant="success" className="font-medium">Applied</Badge>}
        </div>
      </div>
    </Link>
  )
}
