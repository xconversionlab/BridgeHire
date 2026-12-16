'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Loader2, Download, Trash2, Bell, Eye, ShieldAlert } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction,
} from '@/components/ui/alert-dialog'
import { api, ApiClientError } from '@/lib/api'
import { useMe, useLogout } from '@/lib/hooks'
import { NOTIFICATION_CATALOG } from '@/lib/constants'
import { PasswordCard } from '@/components/layout/password-card'

interface ProfileResp {
  poolOptIn: boolean
  user: { notificationPrefs: Record<string, { inApp?: boolean; email?: boolean }> }
}

const SEEKER_NOTIFS = NOTIFICATION_CATALOG.filter((c) => c.audience === 'seeker' || c.audience === 'all')

export default function SettingsPage() {
  const { data: me } = useMe()
  const { data, isLoading } = useQuery({ queryKey: ['my-profile'], queryFn: () => api.get<ProfileResp>('/api/me/profile') })
  const logout = useLogout()

  const [pool, setPool] = useState<boolean | null>(null)
  const [prefs, setPrefs] = useState<Record<string, { inApp: boolean; email: boolean }> | null>(null)
  const [savingPrefs, setSavingPrefs] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [deleting, setDeleting] = useState(false)

  const poolValue = pool ?? data?.poolOptIn ?? false
  const currentPrefs = prefs ?? buildPrefs(data?.user.notificationPrefs ?? {})

  async function togglePool(next: boolean) {
    setPool(next)
    try {
      await api.patch('/api/me/privacy', { poolOptIn: next })
      toast.success(next ? 'You’re now visible in the talent pool' : 'Removed from talent pool')
    } catch (err) {
      setPool(!next)
      toast.error(err instanceof ApiClientError ? err.message : 'Could not update')
    }
  }

  async function savePrefs(next: Record<string, { inApp: boolean; email: boolean }>) {
    setPrefs(next)
    setSavingPrefs(true)
    try {
      await api.patch('/api/notifications/preferences', next)
    } catch {
      toast.error('Could not save preferences')
    } finally {
      setSavingPrefs(false)
    }
  }

  async function deleteAccount() {
    setDeleting(true)
    try {
      await api.post('/api/me/delete')
      toast.success('Your account has been deleted')
      window.location.href = '/'
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not delete account')
      setDeleting(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Settings" description="Manage notifications, privacy, and your data." />
      <div className="mb-6"><PasswordCard hasPassword={me?.hasPassword} /></div>

      {isLoading ? (
        <div className="space-y-4">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-xl" />)}</div>
      ) : (
        <div className="space-y-6">
          {/* Notifications */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base"><Bell className="h-4 w-4 text-primary" /> Notifications {savingPrefs && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}</CardTitle>
              <CardDescription>Choose how you hear about your applications.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-6 border-b pb-2 text-xs font-medium text-muted-foreground">
                <span>Event</span><span>In-app</span><span>Email</span>
              </div>
              {SEEKER_NOTIFS.map((n) => (
                <div key={n.type} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-6">
                  <span className="text-sm text-foreground">{n.label}</span>
                  <Switch
                    checked={currentPrefs[n.type]?.inApp ?? n.defaults.inApp}
                    onCheckedChange={(v) => savePrefs({ ...currentPrefs, [n.type]: { ...currentPrefs[n.type]!, inApp: v } })}
                  />
                  <Switch
                    checked={currentPrefs[n.type]?.email ?? n.defaults.email}
                    onCheckedChange={(v) => savePrefs({ ...currentPrefs, [n.type]: { ...currentPrefs[n.type]!, email: v } })}
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Privacy / talent pool */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base"><Eye className="h-4 w-4 text-primary" /> Talent pool visibility</CardTitle>
              <CardDescription>Let verified consultancies discover your profile even for roles you haven’t applied to.</CardDescription>
            </CardHeader>
            <CardContent>
              <label className="flex items-center justify-between gap-4">
                <span className="text-sm text-foreground/80">
                  {poolValue
                    ? 'Verified consultancies can find your profile in talent search.'
                    : 'Your profile is only visible to consultancies you apply to.'}
                </span>
                <Switch checked={poolValue} onCheckedChange={togglePool} />
              </label>
            </CardContent>
          </Card>

          {/* Data & account */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base"><ShieldAlert className="h-4 w-4 text-primary" /> Your data</CardTitle>
              <CardDescription>Export or delete your personal data at any time.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-foreground">Export my data</p>
                  <p className="text-xs text-muted-foreground">Download everything we hold about you as JSON.</p>
                </div>
                <Button asChild variant="outline" size="sm">
                  <a href="/api/me/export" download><Download className="h-4 w-4" /> Export</a>
                </Button>
              </div>

              <div className="flex items-center justify-between gap-4 border-t pt-4">
                <div>
                  <p className="text-sm font-medium text-destructive">Delete my account</p>
                  <p className="text-xs text-muted-foreground">Permanently anonymise your data. This can’t be undone.</p>
                </div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="sm" className="border-destructive/40 text-destructive hover:bg-destructive/5"><Trash2 className="h-4 w-4" /> Delete</Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete your account?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This anonymises your profile and removes your resume. Your name, contact details and personal data will be erased. Type <span className="font-semibold text-foreground">DELETE</span> to confirm.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <Input value={deleteConfirm} onChange={(e) => setDeleteConfirm(e.target.value)} placeholder="Type DELETE" />
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={deleteAccount}
                        disabled={deleteConfirm !== 'DELETE' || deleting}
                        className="bg-destructive hover:bg-destructive/90"
                      >
                        {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Delete permanently'}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-center pt-2">
            <Button variant="ghost" onClick={() => logout.mutate()} className="text-muted-foreground">Sign out</Button>
          </div>
        </div>
      )}
    </div>
  )
}

function buildPrefs(stored: Record<string, { inApp?: boolean; email?: boolean }>): Record<string, { inApp: boolean; email: boolean }> {
  const out: Record<string, { inApp: boolean; email: boolean }> = {}
  for (const n of NOTIFICATION_CATALOG) {
    out[n.type] = {
      inApp: stored[n.type]?.inApp ?? n.defaults.inApp,
      email: stored[n.type]?.email ?? n.defaults.email,
    }
  }
  return out
}
