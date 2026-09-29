'use client'

import { useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { Mail, ArrowRight, Loader2, User } from 'lucide-react'
import { AuthLayout } from '@/components/layout/auth-layout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ConsentFields, type ConsentState } from '@/components/layout/consent-fields'
import { api, ApiClientError } from '@/lib/api'

function SeekerRegisterInner() {
  const router = useRouter()
  const params = useSearchParams()
  const [phase, setPhase] = useState<'form' | 'code'>('form')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState(params.get('email') ?? '')
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [devCode, setDevCode] = useState<string | null>(null)
  const [consents, setConsents] = useState<ConsentState>({ termsPrivacy: false, processingMatching: false, notificationsEmail: true })

  async function requestCode(e: React.FormEvent) {
    e.preventDefault()
    if (!consents.termsPrivacy || !consents.processingMatching) {
      toast.error('Please accept the required consents to continue.')
      return
    }
    setLoading(true)
    try {
      const res = await api.post<{ devCode?: string }>('/api/auth/otp/request', { email })
      setPhase('code')
      if (res.devCode) { setDevCode(res.devCode); setCode(res.devCode) }
      toast.success('Code sent', { description: `Enter the code we sent to ${email}.` })
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not send code')
    } finally {
      setLoading(false)
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      await api.post('/api/auth/otp/verify', { email, code, role: 'SEEKER', fullName, consents })
      toast.success('Welcome to BridgeHire!')
      router.push('/seeker/onboarding')
      router.refresh()
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not verify')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title="Create your seeker account" subtitle="Find roles from verified consultancies and track every application.">
      {phase === 'form' ? (
        <form onSubmit={requestCode} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Full name</Label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input id="name" placeholder="Your name" className="pl-9" value={fullName} onChange={(e) => setFullName(e.target.value)} required minLength={2} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email address</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input id="email" type="email" autoComplete="email" placeholder="you@example.com" className="pl-9" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
          </div>
          <ConsentFields value={consents} onChange={setConsents} />
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Continue <ArrowRight className="h-4 w-4" /></>}
          </Button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="code">Verify your email</Label>
            <Input id="code" inputMode="numeric" maxLength={6} autoComplete="one-time-code" placeholder="000000" className="text-center text-lg tracking-[0.4em]" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} required autoFocus />
            {devCode && <p className="text-xs text-amber-600">Dev mode: code is <span className="font-mono font-semibold">{devCode}</span></p>}
            <button type="button" onClick={() => setPhase('form')} className="text-xs text-primary hover:underline">Back</button>
          </div>
          <Button type="submit" className="w-full" disabled={loading || code.length !== 6}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create account'}
          </Button>
        </form>
      )}
      <div className="mt-6 space-y-2 text-center text-sm text-muted-foreground">
        <p>Hiring instead? <Link href="/register/consultancy" className="font-medium text-primary hover:underline">Register a consultancy</Link></p>
        <p>Already have an account? <Link href="/login" className="font-medium text-primary hover:underline">Sign in</Link></p>
      </div>
    </AuthLayout>
  )
}

export default function SeekerRegisterPage() {
  return (
    <Suspense fallback={null}>
      <SeekerRegisterInner />
    </Suspense>
  )
}
