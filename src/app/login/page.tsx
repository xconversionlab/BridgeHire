'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { Mail, ArrowRight, KeyRound, Loader2 } from 'lucide-react'
import { AuthLayout } from '@/components/layout/auth-layout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { api, ApiClientError } from '@/lib/api'

function destFor(role: string) {
  return role === 'ADMIN' ? '/admin' : role === 'CONSULTANCY' ? '/consultancy' : '/seeker'
}

export default function LoginPage() {
  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to pick up where you left off.">
      <Tabs defaultValue="otp">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="otp">Email OTP</TabsTrigger>
          <TabsTrigger value="password">Email & password</TabsTrigger>
        </TabsList>
        <TabsContent value="otp"><OtpLogin /></TabsContent>
        <TabsContent value="password"><PasswordLogin /></TabsContent>
      </Tabs>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to BridgeHire?{' '}
        <Link href="/register" className="font-medium text-primary hover:underline">Create an account</Link>
      </p>
    </AuthLayout>
  )
}

function OtpLogin() {
  const router = useRouter()
  const [phase, setPhase] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [devCode, setDevCode] = useState<string | null>(null)

  async function requestCode(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await api.post<{ sent: boolean; devCode?: string }>('/api/auth/otp/request', { email })
      setPhase('code')
      if (res.devCode) { setDevCode(res.devCode); setCode(res.devCode) }
      toast.success('Code sent', { description: `We’ve sent a 6-digit code to ${email}.` })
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
      const res = await api.post<{ role: string; isNew: boolean }>('/api/auth/otp/verify', { email, code })
      router.push(destFor(res.role))
      router.refresh()
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'BAD_REQUEST' && (err.details as { needsRegistration?: boolean })?.needsRegistration) {
        toast.error('No account found', { description: 'Please register first — it only takes a minute.' })
        router.push(`/register?email=${encodeURIComponent(email)}`)
        return
      }
      toast.error(err instanceof ApiClientError ? err.message : 'Verification failed')
    } finally {
      setLoading(false)
    }
  }

  if (phase === 'email') {
    return (
      <form onSubmit={requestCode} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email address</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="email" type="email" autoComplete="email" placeholder="you@example.com" className="pl-9" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <p className="text-xs text-muted-foreground">We’ll email you a one-time code.</p>
        </div>
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Send code <ArrowRight className="h-4 w-4" /></>}
        </Button>
      </form>
    )
  }

  return (
    <form onSubmit={verify} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="code">Enter the 6-digit code</Label>
        <Input id="code" inputMode="numeric" maxLength={6} autoComplete="one-time-code" placeholder="000000" className="text-center text-lg tracking-[0.4em]" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} required autoFocus />
        {devCode && <p className="text-xs text-amber-600">Dev mode: code is <span className="font-mono font-semibold">{devCode}</span></p>}
        <button type="button" onClick={() => setPhase('email')} className="text-xs text-primary hover:underline">Use a different email</button>
      </div>
      <Button type="submit" className="w-full" disabled={loading || code.length !== 6}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Verify & sign in'}
      </Button>
    </form>
  )
}

function PasswordLogin() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await api.post<{ role: string }>('/api/auth/login', { email, password })
      router.push(destFor(res.role))
      router.refresh()
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Sign in failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pw">Password</Label>
        <div className="relative">
          <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input id="pw" type="password" autoComplete="current-password" placeholder="••••••••" className="pl-9" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <div className="text-right">
          <Link href="/forgot-password" className="text-xs font-medium text-primary hover:underline">Forgot password?</Link>
        </div>
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Sign in'}
      </Button>
    </form>
  )
}
