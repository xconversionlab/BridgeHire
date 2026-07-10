'use client'

import { use, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Building2, Loader2, CheckCircle2, XCircle } from 'lucide-react'
import { AuthLayout } from '@/components/layout/auth-layout'
import { Button } from '@/components/ui/button'
import { useMe } from '@/lib/hooks'
import { api, ApiClientError } from '@/lib/api'

interface InvitePreview {
  orgName: string
  orgRole: 'OWNER' | 'RECRUITER'
  email: string
}

export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params)
  const router = useRouter()
  const { data: me, isLoading: meLoading } = useMe()
  const [accepting, setAccepting] = useState(false)

  const { data: invite, isLoading, error } = useQuery({
    queryKey: ['invite', token],
    queryFn: () => api.get<InvitePreview>(`/api/invites/${token}`),
    retry: false,
  })

  async function accept() {
    setAccepting(true)
    try {
      const res = await api.post<{ orgName: string }>(`/api/invites/${token}/accept`)
      toast.success(`You’ve joined ${res.orgName}!`)
      router.push('/consultancy')
      router.refresh()
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not accept invite')
    } finally {
      setAccepting(false)
    }
  }

  const maskedEmail = invite ? invite.email.replace(/^(.{2}).*(@.*)$/, '$1•••$2') : ''

  return (
    <AuthLayout title="Team invitation" subtitle="You’ve been invited to join a consultancy on BridgeHire.">
      {isLoading || meLoading ? (
        <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : error || !invite ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
          <XCircle className="mx-auto h-8 w-8 text-red-500" />
          <p className="mt-3 font-medium text-red-800">This invite is invalid or has expired</p>
          <p className="mt-1 text-sm text-red-600">Ask the consultancy owner to send a new invitation.</p>
          <Button asChild variant="outline" className="mt-4"><Link href="/login">Go to sign in</Link></Button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 text-center shadow-card">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-primary">
              <Building2 className="h-7 w-7" />
            </div>
            <h2 className="mt-4 font-display text-xl font-semibold text-ink">{invite.orgName}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Invited as <span className="font-medium text-foreground">{invite.orgRole === 'OWNER' ? 'Co-owner' : 'Recruiter'}</span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Sent to {maskedEmail}</p>
          </div>

          {me?.user ? (
            me.user.role === 'CONSULTANCY' ? (
              <Button onClick={accept} className="w-full" size="lg" disabled={accepting}>
                {accepting ? <Loader2 className="h-4 w-4 animate-spin" /> : <><CheckCircle2 className="h-4 w-4" /> Accept &amp; join</>}
              </Button>
            ) : (
              <p className="rounded-lg border bg-muted/40 p-3 text-center text-sm text-muted-foreground">
                You’re signed in with a non-consultancy account. Sign in with the invited consultancy account to accept.
              </p>
            )
          ) : (
            <div className="space-y-2">
              <p className="text-center text-sm text-muted-foreground">Sign in with the invited email to accept this invitation.</p>
              <Button asChild className="w-full" size="lg"><Link href={`/login?next=/invite/${token}`}>Sign in to accept</Link></Button>
            </div>
          )}
        </div>
      )}
    </AuthLayout>
  )
}
