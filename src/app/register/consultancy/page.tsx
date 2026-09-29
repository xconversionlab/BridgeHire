'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { Mail, ArrowRight, Loader2, User, Building2 } from 'lucide-react'
import { AuthLayout } from '@/components/layout/auth-layout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ConsentFields, type ConsentState } from '@/components/layout/consent-fields'
import { api, ApiClientError } from '@/lib/api'

type Phase = 'account' | 'code' | 'org'

export default function ConsultancyRegisterPage() {
  const router = useRouter()
  const [phase, setPhase] = useState<Phase>('account')
  const [loading, setLoading] = useState(false)
  const [devCode, setDevCode] = useState<string | null>(null)

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [consents, setConsents] = useState<ConsentState>({ termsPrivacy: false, processingMatching: false, notificationsEmail: true })

  const [org, setOrg] = useState({ name: '', city: '', state: '', description: '', website: '', gstNumber: '', panNumber: '' })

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
      toast.success('Code sent')
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not send code')
    } finally { setLoading(false) }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      await api.post('/api/auth/otp/verify', { email, code, role: 'CONSULTANCY', fullName, consents })
      setPhase('org')
      toast.success('Account created — now tell us about your consultancy.')
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not verify')
    } finally { setLoading(false) }
  }

  async function createOrg(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      await api.post('/api/org', org)
      toast.success('Consultancy created', { description: 'Next: upload documents to get verified.' })
      router.push('/consultancy/settings?tab=verification')
      router.refresh()
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not create consultancy')
    } finally { setLoading(false) }
  }

  return (
    <AuthLayout
      title={phase === 'org' ? 'About your consultancy' : 'Register your consultancy'}
      subtitle={phase === 'org' ? 'This appears on your public profile once verified.' : 'Get verified, post roles, and run your hiring pipeline.'}
    >
      {phase === 'account' && (
        <form onSubmit={requestCode} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Your name</Label>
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
      )}

      {phase === 'code' && (
        <form onSubmit={verify} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="code">Verify your email</Label>
            <Input id="code" inputMode="numeric" maxLength={6} autoComplete="one-time-code" placeholder="000000" className="text-center text-lg tracking-[0.4em]" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} required autoFocus />
            {devCode && <p className="text-xs text-amber-600">Dev mode: code is <span className="font-mono font-semibold">{devCode}</span></p>}
            <button type="button" onClick={() => setPhase('account')} className="text-xs text-primary hover:underline">Back</button>
          </div>
          <Button type="submit" className="w-full" disabled={loading || code.length !== 6}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Verify'}
          </Button>
        </form>
      )}

      {phase === 'org' && (
        <form onSubmit={createOrg} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="orgname">Consultancy name</Label>
            <div className="relative">
              <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input id="orgname" placeholder="e.g. Apex Talent Solutions" className="pl-9" value={org.name} onChange={(e) => setOrg({ ...org, name: e.target.value })} required minLength={2} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="city">City</Label>
              <Input id="city" placeholder="Coimbatore" value={org.city} onChange={(e) => setOrg({ ...org, city: e.target.value })} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="state">State</Label>
              <Input id="state" placeholder="Tamil Nadu" value={org.state} onChange={(e) => setOrg({ ...org, state: e.target.value })} required />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="desc">Short description <span className="text-muted-foreground">(optional)</span></Label>
            <Textarea id="desc" placeholder="What roles and industries do you specialise in?" value={org.description} onChange={(e) => setOrg({ ...org, description: e.target.value })} rows={3} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="gst">GST number <span className="text-muted-foreground">(optional)</span></Label>
              <Input id="gst" placeholder="22AAAAA0000A1Z5" value={org.gstNumber} onChange={(e) => setOrg({ ...org, gstNumber: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pan">PAN <span className="text-muted-foreground">(optional)</span></Label>
              <Input id="pan" placeholder="AAAAA0000A" value={org.panNumber} onChange={(e) => setOrg({ ...org, panNumber: e.target.value })} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Identifiers are encrypted and used only for verification. You’ll upload supporting documents next.</p>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create consultancy'}
          </Button>
        </form>
      )}

      {phase !== 'org' && (
        <div className="mt-6 space-y-2 text-center text-sm text-muted-foreground">
          <p>Looking for a job instead? <Link href="/register" className="font-medium text-primary hover:underline">Create a seeker account</Link></p>
          <p>Already registered? <Link href="/login" className="font-medium text-primary hover:underline">Sign in</Link></p>
        </div>
      )}
    </AuthLayout>
  )
}
