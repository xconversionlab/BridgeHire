'use client'

import { Check, X } from 'lucide-react'
import { PIPELINE_STAGES, STATUS_META, type AppStatus } from '@/lib/constants'
import { cn } from '@/lib/utils'

/**
 * StageTrack — BridgeHire's signature element.
 *
 * A segmented "bridge" that spans from application to placement. Each pipeline
 * stage is a span of the bridge; completed spans are solid, the current span
 * pulses, and upcoming spans are ghosted. It embodies the product thesis —
 * a transparent journey with a consultancy on one side and a seeker on the
 * other — and is reused in seeker timelines, kanban headers, and the hero.
 *
 * Terminal off-ramp states (Rejected / Withdrawn) collapse the bridge into a
 * single honest marker rather than pretending progress continued.
 */

const STAGE_SHORT = PIPELINE_STAGES.map((s) => STATUS_META[s].shortLabel)

export function StageTrack({
  status,
  size = 'md',
  showLabels = true,
  className,
}: {
  status: AppStatus
  size?: 'sm' | 'md' | 'lg'
  showLabels?: boolean
  className?: string
}) {
  const isRejected = status === 'REJECTED'
  const isWithdrawn = status === 'WITHDRAWN'
  const terminated = isRejected || isWithdrawn

  // Index of the furthest reached pipeline stage (JOINED = last span filled).
  const currentIndex = terminated ? -1 : PIPELINE_STAGES.indexOf(status as (typeof PIPELINE_STAGES)[number])

  const spanH = size === 'sm' ? 'h-1.5' : size === 'lg' ? 'h-2.5' : 'h-2'
  const nodeSize = size === 'sm' ? 'h-3 w-3' : size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'

  if (terminated) {
    return (
      <div className={cn('flex items-center gap-2.5', className)}>
        <span
          className={cn(
            'flex items-center justify-center rounded-full',
            nodeSize,
            isRejected ? 'bg-red-500 text-white' : 'bg-slate-300 text-slate-600',
          )}
        >
          <X className={size === 'sm' ? 'h-2 w-2' : 'h-3 w-3'} />
        </span>
        <div className={cn('flex-1 rounded-full', spanH, isRejected ? 'bg-red-100' : 'bg-slate-200')} />
        {showLabels && (
          <span className={cn('text-xs font-medium', isRejected ? 'text-red-600' : 'text-slate-500')}>
            {STATUS_META[status].shortLabel}
          </span>
        )}
      </div>
    )
  }

  return (
    <div className={cn('w-full', className)}>
      <div className="flex items-center">
        {PIPELINE_STAGES.map((stage, i) => {
          const done = i < currentIndex
          const current = i === currentIndex
          const isLast = i === PIPELINE_STAGES.length - 1
          return (
            <div key={stage} className="flex flex-1 items-center last:flex-none">
              <div
                className={cn(
                  'flex shrink-0 items-center justify-center rounded-full ring-2 transition-all duration-300',
                  nodeSize,
                  done && 'bg-primary ring-primary/20 text-primary-foreground',
                  current && 'bg-primary ring-primary/30 text-primary-foreground shadow-[0_0_0_4px_hsl(var(--primary)/0.12)]',
                  !done && !current && 'bg-white ring-border text-transparent',
                )}
                aria-current={current ? 'step' : undefined}
              >
                {done ? (
                  <Check className={size === 'sm' ? 'h-2 w-2' : 'h-2.5 w-2.5'} strokeWidth={3} />
                ) : (
                  <span className={cn('rounded-full', size === 'sm' ? 'h-1 w-1' : 'h-1.5 w-1.5', current ? 'bg-white' : 'bg-border')} />
                )}
              </div>
              {!isLast && (
                <div className={cn('mx-1 flex-1 overflow-hidden rounded-full bg-border/70', spanH)}>
                  <div
                    className={cn('h-full rounded-full bg-primary transition-all duration-500', done ? 'w-full' : 'w-0')}
                  />
                </div>
              )}
            </div>
          )
        })}
      </div>
      {showLabels && (
        <div className="mt-2 flex items-center justify-between">
          {STAGE_SHORT.map((label, i) => (
            <span
              key={label}
              className={cn(
                'text-[10px] font-medium leading-tight',
                i === currentIndex ? 'text-primary' : i < currentIndex ? 'text-foreground/70' : 'text-muted-foreground/60',
                'w-12 text-center first:text-left last:text-right',
              )}
            >
              {label}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

/** Compact single-line variant for dense list rows. */
export function StageTrackMini({ status, className }: { status: AppStatus; className?: string }) {
  return <StageTrack status={status} size="sm" showLabels={false} className={className} />
}
