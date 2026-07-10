import { BadgeCheck } from 'lucide-react'
import { cn } from '@/lib/utils'

/** The trust signal that underpins the whole marketplace (PRD FR-3). */
export function VerifiedBadge({ className, size = 'sm', label = 'Verified' }: { className?: string; size?: 'sm' | 'md'; label?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-emerald-50 font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200',
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm',
        className,
      )}
      title="Documents verified by BridgeHire"
    >
      <BadgeCheck className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
      {label}
    </span>
  )
}
