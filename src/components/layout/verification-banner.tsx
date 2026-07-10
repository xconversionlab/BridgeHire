'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { ShieldAlert, ShieldCheck, Clock, XCircle } from 'lucide-react'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'

interface OrgResp {
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED'
  verificationNotes: string | null
  kycDocuments: unknown[]
}

/** Persistent banner that nudges unverified consultancies toward verification. */
export function VerificationBanner() {
  const { data } = useQuery({ queryKey: ['org'], queryFn: () => api.get<OrgResp>('/api/org') })
  if (!data || data.verificationStatus === 'VERIFIED') return null

  const config = {
    PENDING: {
      icon: Clock,
      cls: 'border-amber-200 bg-amber-50 text-amber-800',
      title: 'Verification in review',
      body: data.kycDocuments.length === 0
        ? 'Upload your documents to start the verification process. You can’t post jobs until verified.'
        : 'We’re reviewing your documents. You’ll be notified once verified — usually within a business day.',
    },
    REJECTED: {
      icon: XCircle,
      cls: 'border-red-200 bg-red-50 text-red-800',
      title: 'Verification needs attention',
      body: data.verificationNotes ?? 'Your documents couldn’t be verified. Please re-upload from settings.',
    },
    SUSPENDED: {
      icon: ShieldAlert,
      cls: 'border-red-200 bg-red-50 text-red-800',
      title: 'Account suspended',
      body: 'This consultancy has been suspended. Contact support@bridgehire.in.',
    },
  }[data.verificationStatus]

  const Icon = config.icon

  return (
    <div className={cn('mb-6 flex items-start gap-3 rounded-xl border px-4 py-3', config.cls)}>
      <Icon className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="flex-1">
        <p className="text-sm font-semibold">{config.title}</p>
        <p className="mt-0.5 text-sm opacity-90">{config.body}</p>
      </div>
      {data.verificationStatus !== 'SUSPENDED' && (
        <Link href="/consultancy/settings?tab=verification" className="shrink-0 rounded-lg bg-white/60 px-3 py-1.5 text-sm font-medium hover:bg-white">
          {data.kycDocuments.length === 0 ? 'Upload documents' : 'View status'}
        </Link>
      )}
    </div>
  )
}

/** Inline gate used on pages that strictly require verification (post job, pipeline). */
export function RequireVerified({ children }: { children: React.ReactNode }) {
  const { data, isLoading } = useQuery({ queryKey: ['org'], queryFn: () => api.get<OrgResp>('/api/org') })
  if (isLoading) return null
  if (data?.verificationStatus === 'VERIFIED') return <>{children}</>
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-muted/30 px-6 py-16 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-primary">
        <ShieldCheck className="h-6 w-6" />
      </div>
      <p className="font-display text-lg font-semibold text-ink">Get verified to unlock this</p>
      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
        Posting jobs, pipelines and talent search open up once your consultancy is verified.
      </p>
      <Link href="/consultancy/settings?tab=verification" className="mt-5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
        Go to verification
      </Link>
    </div>
  )
}
