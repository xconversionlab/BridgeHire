"use client"

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search, ScrollText } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { api } from '@/lib/api'
import { formatDateTime } from '@/lib/utils'

interface AuditRow {
  id: string
  action: string
  entityType: string | null
  entityId: string | null
  metadata: Record<string, unknown> | null
  ipAddress: string | null
  createdAt: string
  actor: { fullName: string | null; role: string } | null
}

export default function AdminAuditPage() {
  const [q, setQ] = useState('')
  const [submitted, setSubmitted] = useState('')
  const [page, setPage] = useState(1)

  const qs = new URLSearchParams()
  if (submitted) qs.set('q', submitted)
  qs.set('page', String(page))

  const { data, isLoading } = useQuery({
    queryKey: ['admin-audit', qs.toString()],
    queryFn: () => api.get<{ logs: AuditRow[]; total: number; pages: number }>(`/api/admin/audit-logs?${qs.toString()}`),
  })

  return (
    <div>
      <PageHeader title="Audit log" description="A record of privileged and security-relevant actions." />

      <div className="mb-5 flex gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Filter by action (e.g. ORG_VERIFIED, USER_SUSPENDED)" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (setPage(1), setSubmitted(q))} />
        </div>
        <Button onClick={() => { setPage(1); setSubmitted(q) }}>Search</Button>
      </div>

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-lg" />)}</div>
      ) : !data || data.logs.length === 0 ? (
        <EmptyState icon={ScrollText} title="No audit entries" description="Privileged actions will be recorded here." />
      ) : (
        <>
          <div className="overflow-hidden rounded-xl border">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs font-medium text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5">Action</th>
                  <th className="px-4 py-2.5">Actor</th>
                  <th className="px-4 py-2.5">Entity</th>
                  <th className="px-4 py-2.5">When</th>
                  <th className="px-4 py-2.5">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.logs.map((log) => (
                  <tr key={log.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3"><Badge variant="neutral" className="font-mono text-[11px]">{log.action}</Badge></td>
                    <td className="px-4 py-3">
                      {log.actor ? (
                        <span className="text-foreground">{log.actor.fullName} <span className="text-xs text-muted-foreground">({log.actor.role})</span></span>
                      ) : <span className="text-muted-foreground">System</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{log.entityType ?? '—'}{log.entityId ? `:${log.entityId.slice(0, 8)}` : ''}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{formatDateTime(log.createdAt)}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{log.ipAddress ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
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
