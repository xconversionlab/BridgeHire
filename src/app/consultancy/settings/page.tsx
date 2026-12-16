'use client'

import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Loader2, ShieldCheck, Building2, Clock, XCircle, CheckCircle2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { KycUploader } from '@/components/layout/kyc-uploader'
import { api, ApiClientError } from '@/lib/api'
import { PasswordCard } from '@/components/layout/password-card'
import { useMe } from '@/lib/hooks'

interface OrgResp {
  name: string
  city: string | null
  state: string | null
  pincode: string | null
  description: string | null
  website: string | null
  gstNumberMasked: string | null
  panNumberMasked: string | null
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED'
  verificationNotes: string | null
  kycDocuments: { id: string; type: string; fileName: string; createdAt: string }[]
  myRole: 'OWNER' | 'RECRUITER'
}

function SettingsInner() {
  const params = useSearchParams()
  const me = useMe()
  const initialTab = params.get('tab') === 'verification' ? 'verification' : params.get('tab') === 'plan' ? 'plan' : 'profile'
  const [tab, setTab] = useState(initialTab)
  const { data, isLoading, refetch } = useQuery({ queryKey: ['org'], queryFn: () => api.get<OrgResp>('/api/org') })

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Settings" description="Profile, verification, team, and plan." />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="verification" className="gap-1.5">
            Verification
            {data && data.verificationStatus === 'VERIFIED' && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
          </TabsTrigger>
          <TabsTrigger value="plan">Plan</TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          {isLoading || !data ? <Skeleton className="h-96 rounded-xl" /> : <OrgProfileForm org={data} onSaved={refetch} />}
        </TabsContent>

        <TabsContent value="verification">
          {isLoading || !data ? <Skeleton className="h-96 rounded-xl" /> : <VerificationTab org={data} onChange={refetch} />}
        </TabsContent>

        <TabsContent value="plan" className="space-y-6">
          <PlanTab />
          <PasswordCard hasPassword={me.data?.hasPassword} />
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Team</CardTitle>
              <CardDescription>Invite recruiters without leaving the hiring workflow.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline"><a href="/consultancy/team">Manage team</a></Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function OrgProfileForm({ org, onSaved }: { org: OrgResp; onSaved: () => void }) {
  const canEdit = org.myRole === 'OWNER'
  const [form, setForm] = useState({
    name: org.name,
    city: org.city ?? '',
    state: org.state ?? '',
    pincode: org.pincode ?? '',
    description: org.description ?? '',
    website: org.website ?? '',
  })
  const [saving, setSaving] = useState(false)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await api.patch('/api/org', form)
      toast.success('Profile updated')
      onSaved()
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Public profile</CardTitle>
        <CardDescription>This is what candidates see on your consultancy page.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Consultancy name</Label>
            <Input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} disabled={!canEdit} required />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="city">City</Label>
              <Input id="city" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} disabled={!canEdit} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="state">State</Label>
              <Input id="state" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} disabled={!canEdit} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pincode">Pincode</Label>
              <Input id="pincode" value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} disabled={!canEdit} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="website">Website</Label>
            <Input id="website" type="url" placeholder="https://…" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} disabled={!canEdit} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="desc">Description</Label>
            <Textarea id="desc" rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} disabled={!canEdit} />
          </div>
          {canEdit ? (
            <div className="flex justify-end"><Button type="submit" disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save changes'}</Button></div>
          ) : (
            <p className="text-sm text-muted-foreground">Only owners can edit the consultancy profile.</p>
          )}
        </form>
      </CardContent>
    </Card>
  )
}

function VerificationTab({ org, onChange }: { org: OrgResp; onChange: () => void }) {
  const statusConfig = {
    VERIFIED: { icon: CheckCircle2, cls: 'border-emerald-200 bg-emerald-50 text-emerald-800', label: 'Verified', body: 'Your consultancy is verified. You can post jobs and contact candidates.' },
    PENDING: { icon: Clock, cls: 'border-amber-200 bg-amber-50 text-amber-800', label: 'Pending review', body: org.kycDocuments.length === 0 ? 'Upload your documents below to begin verification.' : 'We’re reviewing your documents. You’ll be notified once complete.' },
    REJECTED: { icon: XCircle, cls: 'border-red-200 bg-red-50 text-red-800', label: 'Needs attention', body: org.verificationNotes ?? 'Please re-upload valid documents.' },
    SUSPENDED: { icon: XCircle, cls: 'border-red-200 bg-red-50 text-red-800', label: 'Suspended', body: 'This consultancy is suspended. Contact support.' },
  }[org.verificationStatus]
  const Icon = statusConfig.icon
  const canManage = org.myRole === 'OWNER'
  const [gst, setGst] = useState('')
  const [savingGst, setSavingGst] = useState(false)
  async function updateGst(e: React.FormEvent) {
    e.preventDefault()
    setSavingGst(true)
    try {
      await api.patch('/api/org', { gstNumber: gst.trim().toUpperCase() })
      setGst('')
      toast.success('GST updated', { description: 'Your verification will be reviewed again.' })
      onChange()
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not update GST')
    } finally { setSavingGst(false) }
  }

  return (
    <div className="space-y-6">
      {/* Status */}
      <Card>
        <CardContent className="p-5">
          <div className={`flex items-start gap-3 rounded-lg border p-4 ${statusConfig.cls}`}>
            <Icon className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <div className="flex items-center gap-2">
                <p className="font-semibold">{statusConfig.label}</p>
                <Badge variant={org.verificationStatus === 'VERIFIED' ? 'success' : org.verificationStatus === 'PENDING' ? 'warning' : 'danger'} className="font-normal">{org.verificationStatus}</Badge>
              </div>
              <p className="mt-0.5 text-sm opacity-90">{statusConfig.body}</p>
            </div>
          </div>

          {/* Masked identifiers */}
          {(org.gstNumberMasked || org.panNumberMasked) && (
            <div className="mt-4 grid grid-cols-2 gap-3">
              {org.gstNumberMasked && (
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">GST number</p>
                  <p className="mt-0.5 font-mono text-sm">{org.gstNumberMasked}</p>
                </div>
              )}
              {org.panNumberMasked && (
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">PAN</p>
                  <p className="mt-0.5 font-mono text-sm">{org.panNumberMasked}</p>
                </div>
              )}
            </div>
          )}
          {canManage && (
            <form onSubmit={updateGst} className="mt-4 space-y-2 border-t pt-4">
              <Label htmlFor="new-gst">Update GST number</Label>
              <Input id="new-gst" value={gst} onChange={(e) => setGst(e.target.value.toUpperCase())} placeholder="15-character GSTIN" minLength={15} maxLength={15} pattern="[0-9]{2}[A-Z0-9]{13}" required />
              <p className="text-xs text-muted-foreground">Changing your GST returns a verified consultancy to pending review and temporarily stops job postings.</p>
              <Button type="submit" size="sm" disabled={savingGst || gst.length !== 15}>{savingGst ? 'Saving…' : 'Update GST'}</Button>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Documents */}
      {org.verificationStatus !== 'VERIFIED' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><ShieldCheck className="h-4 w-4 text-primary" /> Verification documents</CardTitle>
            <CardDescription>Upload GST certificate, PAN, or business licence. Stored encrypted, visible only to our verification team.</CardDescription>
          </CardHeader>
          <CardContent>
            {canManage ? (
              <KycUploader documents={org.kycDocuments} onChange={onChange} />
            ) : (
              <p className="text-sm text-muted-foreground">Only owners can manage verification documents.</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function PlanTab() {
  const { data, isLoading } = useQuery({
    queryKey: ['org-plan'],
    queryFn: () => api.get<{
      tier: string
      billingEnabled: boolean
      plan: { name: string; jobLimit: number | null; seatLimit: number | null; highlights: string[] }
      plans: { tier: string; name: string; jobLimit: number | null; seatLimit: number | null; highlights: string[] }[]
    }>('/api/org/plan'),
  })
  if (isLoading || !data) return <Skeleton className="h-40 rounded-xl" />
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Plan · {data.plan.name}</CardTitle>
        <CardDescription>Billing is not active. These allowances are prepared for later and do not limit you today.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-muted-foreground">
          Open jobs: {data.plan.jobLimit ?? 'Custom'} · Seats: {data.plan.seatLimit ?? 'Custom'}
        </p>
        <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
          {data.plan.highlights.map((h) => <li key={h}>{h}</li>)}
        </ul>
      </CardContent>
    </Card>
  )
}

export default function ConsultancySettingsPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-2xl"><Skeleton className="h-96 rounded-xl" /></div>}>
      <SettingsInner />
    </Suspense>
  )
}
