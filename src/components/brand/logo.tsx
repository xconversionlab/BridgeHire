import { cn } from '@/lib/utils'

/**
 * BridgeHire mark: two piers joined by a spanning deck — a bridge glyph that
 * literally connects two sides, echoing consultancy ↔ seeker. Set in Bricolage.
 */
export function Logo({ className, showText = true }: { className?: string; showText?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <svg width="26" height="26" viewBox="0 0 26 26" fill="none" className="shrink-0" aria-hidden>
        <rect width="26" height="26" rx="7" fill="hsl(224 72% 46%)" />
        <path d="M5 17.5c2.4 0 2.4-3 4.8-3s2.4 3 4.8 3 2.4-3 4.8-3" stroke="white" strokeWidth="1.8" strokeLinecap="round" fill="none" opacity="0.55" />
        <path d="M5 12.5V17M21 12.5V17M9 9.5V17M17 9.5V17M13 7.5V17" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M4.5 17.5h17" stroke="white" strokeWidth="2" strokeLinecap="round" />
      </svg>
      {showText && (
        <span className="font-display text-[17px] font-extrabold tracking-tight text-ink">
          Bridge<span className="text-primary">Hire</span>
        </span>
      )}
    </span>
  )
}
