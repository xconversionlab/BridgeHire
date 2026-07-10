'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Search, Users2, Ban, CheckCircle2, ShieldAlert } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import {
  AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction,
} from '@/components/ui/alert-dialog'
import { api, ApiClientError } from '@/lib/api'
import { initials, formatDate } from '@/lib/utils'

interface UserRow {
  id: string
  fullName: string
  email: string | null
  phone: string | null
  role: 'SEEKER' | 'CONSULTANCY' | 'ADMIN'
  isSuspended: boolean
  createdAt: string
  membership: { org: { name: string; verificationStatus: string } } | null
  seekerProfile: { completenessScore: number } | null
}

export default function AdminUsersPage() {
  const qc = useQueryClient()
  const [q, setQ] = useState('')
  const [role, setRole] = useState('all')
  const [submitted, setSubmitted] = useState({ q: '', role: 'all' })
  const [page, setPage] = useState(1)

  const qs = new URLSearchParams()
  if (submitted.q) qs.set('q', submitted.q)
  if (submitted.role !== 'all') qs.set('role', submitted.role)
  qs.set('page', String(page))

  const { data, isLoading } = useQuery({
    queryKey: ['admin-users', qs.toString()],
    queryFn: () => api.get<{ users: UserRow[]; total: number; pages: number }>(`/api/admin/users?${qs.toString()}`),
  })

  async function toggleSuspend(user: UserRow) {
    try {
      await api.post(`/api/admin/users/${user.id}/suspend`, { suspended: !user.isSuspended })
      toast.success(user.isSuspended ? 'User reinstated' : 'User suspended')
      qc.invalidateQueries({ queryKey: ['admin-users'] })
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not update')
    }
  }

  return (
    <div>
      <PageHeader title="Users" description="Search and manage all platform accounts." />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search by name, email or phone" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (setPage(1), setSubmitted({ q, role }))} />
        </div>
        <Select value={role} onValueChange={(v) => { setRole(v); setPage(1); setSubmitted({ q, role: v }) }}>
          <SelectTrigger className="w-full sm:w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All roles</SelectItem>
            <SelectItem value="SEEKER">Seekers</SelectItem>
            <SelectItem value="CONSULTANCY">Consultancies</SelectItem>
            <SelectItem value="ADMIN">Admins</SelectItem>
          </SelectContent>
        </Select>
        <Button onClick={() => { setPage(1); setSubmitted({ q, role }) }}>Search</Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
      ) : !data || data.users.length === 0 ? (
        <EmptyState icon={Users2} title="No users found" description="Try a different search or filter." />
      ) : (
        <>
          <div className="space-y-2">
            {data.users.map((user) => (
              <Card key={user.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10"><AvatarFallback>{initials(user.fullName)}</AvatarFallback></Avatar>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-foreground">{user.fullName}</p>
                        {user.isSuspended && <Badge variant="danger" className="gap-1"><Ban className="h-3 w-3" />Suspended</Badge>}
                      </div>
                      <p className="text-sm text-muted-foreground">{user.email ?? user.phone}</p>
                      {user.membership && <p className="text-xs text-muted-foreground">{user.membership.org.name} · {user.membership.org.verificationStatus}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={user.role === 'ADMIN' ? 'default' : 'neutral'} className="gap-1">
                      {user.role === 'ADMIN' && <ShieldAlert className="h-3 w-3" />}
                      {user.role === 'CONSULTANCY' ? 'Consultancy' : user.role === 'ADMIN' ? 'Admin' : 'Seeker'}
                    </Badge>
                    {user.role !== 'ADMIN' && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button size="sm" variant={user.isSuspended ? 'outline' : 'ghost'} className={user.isSuspended ? '' : 'text-destructive hover:text-destructive'}>
                            {user.isSuspended ? <><CheckCircle2 className="h-4 w-4" /> Reinstate</> : <><Ban className="h-4 w-4" /> Suspend</>}
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>{user.isSuspended ? 'Reinstate' : 'Suspend'} {user.fullName}?</AlertDialogTitle>
                            <AlertDialogDescription>
                              {user.isSuspended ? 'They’ll regain access to their account.' : 'They’ll be signed out and blocked from signing in until reinstated.'}
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => toggleSuspend(user)} className={user.isSuspended ? '' : 'bg-destructive hover:bg-destructive/90'}>
                              {user.isSuspended ? 'Reinstate' : 'Suspend'}
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          {data.pages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <span className="px-3 text-sm text-muted-foreground">Page {page} of {data.pages}</span>
              <Button variant="outline" size="sm" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
