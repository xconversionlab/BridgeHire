import Link from 'next/link'
import { Logo } from '@/components/brand/logo'
import { StageTrack } from '@/components/brand/stage-track'
import { ShieldCheck } from 'lucide-react'
import { POWERED_BY } from '@/lib/constants'

export function AuthLayout({ children, title, subtitle }: { children: React.ReactNode; title: string; subtitle?: string }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-ink p-10 text-white lg:flex">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_40%_at_20%_10%,hsl(224_72%_46%/0.35),transparent)]" />
        <Link href="/" className="relative">
          <span className="inline-flex items-center gap-2">
            <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden>
              <rect width="26" height="26" rx="7" fill="white" />
              <path d="M5 12.5V17M21 12.5V17M9 9.5V17M17 9.5V17M13 7.5V17" stroke="hsl(224 72% 46%)" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M4.5 17.5h17" stroke="hsl(224 72% 46%)" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span className="font-display text-[17px] font-extrabold tracking-tight text-white">BridgeHire</span>
          </span>
        </Link>

        <div className="relative">
          <h2 className="font-display text-3xl font-bold leading-tight">A hiring journey you can actually see.</h2>
          <p className="mt-4 max-w-sm text-white/60">Verified consultancies. Real-time status. Every stage from application to placement, out in the open.</p>
          <div className="mt-8 rounded-xl border border-white/10 bg-white/5 p-5">
            <p className="mb-3 text-xs font-medium uppercase tracking-wide text-white/50">A candidate’s journey</p>
            <StageTrack status="SHORTLISTED" size="md" />
          </div>
        </div>

        <div className="relative flex items-center gap-2 text-sm text-white/50">
          <ShieldCheck className="h-4 w-4" /> DPDP-aligned. Your data stays yours.
        </div>
      </div>

      {/* Form area */}
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          <p className="mt-10 text-center text-xs text-muted-foreground">
            <a href={POWERED_BY.href} className="hover:text-foreground" rel="noopener noreferrer">{POWERED_BY.label}</a>
          </p>
        </div>
      </div>
    </div>
  )
}
