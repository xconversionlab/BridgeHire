import { cn } from '@/lib/utils'

/** Compact circular match-score indicator. Color scales with fit quality. */
export function MatchRing({ score, size = 40, className }: { score: number; size?: number; className?: string }) {
  const r = (size - 6) / 2
  const c = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(100, score))
  const color = pct >= 75 ? 'hsl(160 84% 34%)' : pct >= 45 ? 'hsl(32 95% 44%)' : 'hsl(220 9% 60%)'
  return (
    <div className={cn('relative inline-flex items-center justify-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="hsl(216 30% 90%)" strokeWidth="3" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (pct / 100) * c}
        />
      </svg>
      <span className="absolute text-[11px] font-bold tabular-nums" style={{ color }}>
        {pct}
      </span>
    </div>
  )
}
