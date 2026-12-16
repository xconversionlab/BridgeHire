import Link from 'next/link'
import { ShieldCheck, Eye, Route, ArrowRight, Search, FileCheck2, Users2, BadgeCheck } from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { StageTrack } from '@/components/brand/stage-track'
import { Button } from '@/components/ui/button'
import { TAGLINE, POWERED_BY } from '@/lib/constants'
import { getSessionUser } from '@/server/auth/session'
import { db } from '@/server/db'

export const dynamic = 'force-dynamic'

async function homeCounts() {
  try {
    const [orgs, jobs, placements] = await Promise.all([
      db.consultancyOrg.count({ where: { verificationStatus: 'VERIFIED' } }),
      db.job.count({
        where: {
          status: 'OPEN',
          org: { verificationStatus: 'VERIFIED' },
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
      }),
      db.placementConfirmation.count({
        where: { recruiterConfirmedAt: { not: null }, seekerConfirmedAt: { not: null } },
      }),
    ])
    return { orgs, jobs, placements }
  } catch {
    return { orgs: 0, jobs: 0, placements: 0 }
  }
}

export default async function HomePage() {
  const [user, counts] = await Promise.all([getSessionUser(), homeCounts()])
  const dashHref = user ? (user.role === 'ADMIN' ? '/admin' : user.role === 'CONSULTANCY' ? '/consultancy' : '/seeker') : null

  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b bg-white/80 backdrop-blur">
        <div className="container flex h-16 items-center justify-between">
          <Logo />
          <nav className="flex items-center gap-2">
            <Link href="/jobs" className="hidden px-3 py-2 text-sm font-medium text-foreground/70 hover:text-foreground sm:block">
              Browse jobs
            </Link>
            {dashHref ? (
              <Button asChild size="sm"><Link href={dashHref}>Go to dashboard</Link></Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm"><Link href="/login">Sign in</Link></Button>
                <Button asChild size="sm"><Link href="/register">Get started</Link></Button>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* Hero — the journey is the thesis */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_0%,hsl(224_72%_46%/0.08),transparent)]" />
        <div className="container relative py-16 sm:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground ring-1 ring-inset ring-primary/15">
              <ShieldCheck className="h-3.5 w-3.5" /> Every consultancy verified before it can post
            </span>
            <h1 className="mt-6 font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-ink sm:text-6xl">
              The hiring journey,<br /><span className="text-primary">finally transparent.</span>
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">{TAGLINE}</p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link href="/register">Find your next role <ArrowRight className="h-4 w-4" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
                <Link href="/register/consultancy">List your consultancy</Link>
              </Button>
            </div>
          </div>

          {/* Live StageTrack card — the signature element, front and centre */}
          <div className="mx-auto mt-14 max-w-2xl rounded-2xl border bg-white p-6 shadow-pop sm:p-8">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Application #BH-4821</p>
                <p className="font-display text-base font-semibold">Senior React Developer · Kochi</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-200">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> Interview
              </span>
            </div>
            <StageTrack status="INTERVIEW_SCHEDULED" size="lg" />
            <p className="mt-5 text-sm text-muted-foreground">
              No more silence after applying. Watch your application move across every stage — the same board the
              consultancy sees, in real time.
            </p>
          </div>

          {/* Trust stats */}
          {(counts.orgs > 0 || counts.jobs > 0) && (
            <div className="mx-auto mt-10 grid max-w-2xl grid-cols-3 gap-4 text-center">
              <Stat value={counts.orgs} label="Verified consultancies" />
              <Stat value={counts.jobs} label="Open roles" />
              <Stat value={counts.placements} label="Confirmed placements" />
            </div>
          )}
        </div>
      </section>

      {/* Value props */}
      <section className="border-t bg-white py-16 sm:py-20">
        <div className="container">
          <div className="grid gap-8 sm:grid-cols-3">
            <Feature icon={ShieldCheck} title="Verified, not vague" body="Consultancies submit GST, PAN and licence documents for admin review. Only verified firms can post jobs or contact you." />
            <Feature icon={Eye} title="See every step" body="A shared status ledger means you always know where you stand — screening, shortlisted, interview, offer — with timestamps." />
            <Feature icon={Route} title="Built to place, not park" body="A real ATS underneath: pipelines, notes, and analytics that help consultancies actually move candidates to joined." />
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-16 sm:py-20">
        <div className="container">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-3xl font-bold tracking-tight text-ink">Two sides, one honest record</h2>
            <p className="mt-3 text-muted-foreground">The consultancy runs its pipeline. You watch yours advance. Same truth, both sides.</p>
          </div>
          <div className="mt-12 grid gap-6 lg:grid-cols-2">
            <JourneyCard
              side="For job seekers"
              accent="primary"
              steps={[
                { icon: FileCheck2, t: 'Build a profile', d: 'Upload your resume — we parse it into a structured profile you can edit.' },
                { icon: Search, t: 'Apply to verified roles', d: 'Filter by skills, location and salary. Every posting is from a vetted consultancy.' },
                { icon: Eye, t: 'Track in real time', d: 'Follow each application through the pipeline with a live journey view.' },
              ]}
            />
            <JourneyCard
              side="For consultancies"
              accent="ink"
              steps={[
                { icon: BadgeCheck, t: 'Get verified', d: 'Submit your documents once. Our team reviews and unlocks posting.' },
                { icon: Users2, t: 'Post & receive', d: 'Publish roles and receive matched, resume-backed applications.' },
                { icon: Route, t: 'Run your pipeline', d: 'Drag candidates across stages, add notes, and track your funnel to placement.' },
              ]}
            />
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t bg-ink py-16 text-white sm:py-20">
        <div className="container text-center">
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Ready when you are</h2>
          <p className="mx-auto mt-3 max-w-lg text-white/70">Join BridgeHire and turn the hiring black box into a journey you can see.</p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button asChild size="lg" variant="secondary"><Link href="/register">Create your account</Link></Button>
            <Button asChild size="lg" variant="ghost" className="text-white hover:bg-white/10 hover:text-white"><Link href="/jobs">Browse open roles</Link></Button>
          </div>
        </div>
      </section>

      <footer className="border-t bg-white py-10">
        <div className="container flex flex-col items-center justify-between gap-4 sm:flex-row">
          <Logo />
          <p className="text-sm text-muted-foreground">© {new Date().getFullYear()} BridgeHire. Verified consultancies, transparent journeys.</p>
          <div className="flex flex-wrap items-center justify-center gap-4 text-sm text-muted-foreground">
            <Link href="/legal/privacy" className="hover:text-foreground">Privacy</Link>
            <Link href="/legal/terms" className="hover:text-foreground">Terms</Link>
            <a href={POWERED_BY.href} className="hover:text-foreground" rel="noopener noreferrer">{POWERED_BY.label}</a>
          </div>
        </div>
      </footer>
    </div>
  )
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-xl border bg-white p-4">
      <p className="font-display text-2xl font-extrabold text-ink tabular-nums">{value.toLocaleString('en-IN')}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{label}</p>
    </div>
  )
}

function Feature({ icon: Icon, title, body }: { icon: React.ComponentType<{ className?: string }>; title: string; body: string }) {
  return (
    <div>
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-primary">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
    </div>
  )
}

function JourneyCard({
  side, accent, steps,
}: {
  side: string
  accent: 'primary' | 'ink'
  steps: { icon: React.ComponentType<{ className?: string }>; t: string; d: string }[]
}) {
  return (
    <div className="rounded-2xl border bg-white p-6 sm:p-8">
      <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${accent === 'primary' ? 'bg-accent text-accent-foreground' : 'bg-ink text-white'}`}>
        {side}
      </span>
      <div className="mt-6 space-y-5">
        {steps.map((s, i) => (
          <div key={i} className="flex gap-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground/70">
              <s.icon className="h-[18px] w-[18px]" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">{s.t}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{s.d}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
