import { STATUS_META, type AppStatus } from '@/lib/constants'
import { cn } from '@/lib/utils'

/** Status pill using the exact PRD §10 color mapping. */
export function StatusBadge({ status, className, withDot = true }: { status: AppStatus; className?: string; withDot?: boolean }) {
  const meta = STATUS_META[status]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap',
        meta.badge,
        className,
      )}
    >
      {withDot && <span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} />}
      {meta.shortLabel}
    </span>
  )
}
