'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { UserPlus, Loader2, Trash2, Crown, Mail, Copy, Check } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { VerificationBanner } from '@/components/layout/verification-banner'
import { Card, CardContent } from '@/components/ui/card'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger,
} from '@/components/ui/dialog'
import {
  AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction,
} from '@/components/ui/alert-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { api, ApiClientError } from '@/lib/api'
import { useMe } from '@/lib/hooks'
import { initials, timeAgo } from '@/lib/utils'

interface TeamData {
  members: { id: string; orgRole: 'OWNER' | 'RECRUITER'; user: { id: string; fullName: string; email: string | null }; createdAt: string }[]
  invites: { id: string; email: string; orgRole: 'OWNER' | 'RECRUITER'; token: string | null; createdAt: string; expiresAt: string }[]
  myRole: 'OWNER' | 'RECRUITER'
}

export default function TeamPage() {
  const qc = useQueryClient()
  const { data: me } = useMe()
  const { data, isLoading } = useQuery({ queryKey: ['org-team'], queryFn: () => api.get<TeamData>('/api/org/invites') })

  const [inviteOpen, setInviteOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'OWNER' | 'RECRUITER'>('RECRUITER')
  const [inviting, setInviting] = useState(false)
  const [copiedToken, setCopiedToken] = useState<string | null>(null)

  const isOwner = data?.myRole === 'OWNER'

  async function invite() {
    setInviting(true)
    try {
      await api.post('/api/org/invites', { email, orgRole: role })
      toast.success('Invitation sent', { description: `We’ve emailed an invite to ${email}.` })
      setEmail('')
      setInviteOpen(false)
      qc.invalidateQueries({ queryKey: ['org-team'] })
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not send invite')
    } finally {
      setInviting(false)
    }
  }

  async function removeMember(userId: string) {
    try {
      await api.del(`/api/org/team/${userId}`)
      toast.success('Member removed')
      qc.invalidateQueries({ queryKey: ['org-team'] })
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not remove member')
    }
  }

  function copyInvite(token: string) {
    const url = `${window.location.origin}/invite/${token}`
    navigator.clipboard.writeText(url)
    setCopiedToken(token)
    toast.success('Invite link copied')
    setTimeout(() => setCopiedToken(null), 2000)
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Team"
        description="Manage who can access your consultancy workspace."
        action={
          isOwner && (
            <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
              <DialogTrigger asChild>
                <Button><UserPlus className="h-4 w-4" /> Invite teammate</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Invite a teammate</DialogTitle>
                  <DialogDescription>They’ll get an email link to join your consultancy on BridgeHire.</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="invite-email">Email address</Label>
                    <Input id="invite-email" type="email" placeholder="colleague@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Role</Label>
                    <Select value={role} onValueChange={(v) => setRole(v as 'OWNER' | 'RECRUITER')}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="RECRUITER">Recruiter — manage jobs & candidates</SelectItem>
                        <SelectItem value="OWNER">Owner — full access incl. team & billing</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="ghost" onClick={() => setInviteOpen(false)}>Cancel</Button>
                  <Button onClick={invite} disabled={inviting || !email}>
                    {inviting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Send invite'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )
        }
      />
      <VerificationBanner />

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
      ) : (
        <div className="space-y-6">
          {/* Members */}
          <div className="space-y-2">
            <h2 className="text-sm font-semibold text-muted-foreground">Members ({data?.members.length ?? 0})</h2>
            {data?.members.map((m) => (
              <Card key={m.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10"><AvatarFallback>{initials(m.user.fullName)}</AvatarFallback></Avatar>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-foreground">{m.user.fullName}</p>
                        {m.user.id === me?.user?.id && <Badge variant="neutral" className="font-normal">You</Badge>}
                      </div>
                      <p className="text-sm text-muted-foreground">{m.user.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={m.orgRole === 'OWNER' ? 'default' : 'neutral'} className="gap-1">
                      {m.orgRole === 'OWNER' && <Crown className="h-3 w-3" />}
                      {m.orgRole === 'OWNER' ? 'Owner' : 'Recruiter'}
                    </Badge>
                    {isOwner && m.user.id !== me?.user?.id && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Remove {m.user.fullName}?</AlertDialogTitle>
                            <AlertDialogDescription>They’ll lose access to this consultancy workspace immediately. Their past activity is retained.</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => removeMember(m.user.id)} className="bg-destructive hover:bg-destructive/90">Remove</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Pending invites */}
          {data && data.invites.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-muted-foreground">Pending invites ({data.invites.length})</h2>
              {data.invites.map((inv) => (
                <Card key={inv.id} className="border-dashed">
                  <CardContent className="flex items-center justify-between p-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <Mail className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="font-medium text-foreground">{inv.email}</p>
                        <p className="text-xs text-muted-foreground">Invited {timeAgo(inv.createdAt)} · {inv.orgRole === 'OWNER' ? 'Owner' : 'Recruiter'}</p>
                      </div>
                    </div>
                    {inv.token ? (
                      <Button size="sm" variant="outline" onClick={() => copyInvite(inv.token!)}>
                        {copiedToken === inv.token ? <><Check className="h-4 w-4" /> Copied</> : <><Copy className="h-4 w-4" /> Copy link</>}
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">Link sent by email</span>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
