'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api, ApiClientError } from '@/lib/api'

export function PasswordCard({ hasPassword }: { hasPassword?: boolean }) {
  const [currentPassword, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await api.post('/api/me/password', { password, ...(hasPassword ? { currentPassword } : {}) })
      setCurrent('')
      setPassword('')
      toast.success(hasPassword ? 'Password updated' : 'Password saved. You can also sign in with it.')
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not update the password')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{hasPassword ? 'Change password' : 'Add a password'}</CardTitle>
        <CardDescription>
          {hasPassword
            ? 'Use this if you want a backup to the email code.'
            : 'Email codes stay the primary way in. A password is optional, and it can be reset by email.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-3">
          {hasPassword && (
            <div className="space-y-1.5">
              <Label htmlFor="current">Current password</Label>
              <Input id="current" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrent(e.target.value)} required />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="next">New password</Label>
            <Input id="next" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <Button type="submit" disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save password'}</Button>
        </form>
      </CardContent>
    </Card>
  )
}
