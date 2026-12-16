'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { api, ApiClientError } from '@/lib/api'

interface ModJob {
  id: string
  title: string
  status: string
  postedAt: string | null
  org: { name: string; verificationStatus: string }
  _count: { flags: number; applications: number }
}

export default function AdminJobsPage() {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({ queryKey: ['admin-jobs'], queryFn: () => api.get<ModJob[]>('/api/admin/jobs') })
  const [busy, setBusy] = useState<string | null>(null)

  async function act(id: string, action: 'pause' | 'reopen' | 'close') {
    setBusy(id + action)
    try {
      await api.post(`/api/admin/jobs/${id}`, { action })
      toast.success(action === 'pause' ? 'Job paused' : action === 'close' ? 'Job closed' : 'Job reopened')
      qc.invalidateQueries({ queryKey: ['admin-jobs'] })
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not update the job')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div>
      <PageHeader title="Job moderation" description="Pause or close listings that look misleading. Pausing hides them from search without deleting applications." />
      {isLoading ? <Skeleton className="h-64 rounded-xl" /> : (
        <div className="overflow-hidden rounded-xl border bg-white">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Consultancy</th>
                <th className="px-4 py-3">Reports</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {(data ?? []).map((job) => (
                <tr key={job.id}>
                  <td className="px-4 py-3 font-medium">{job.title}</td>
                  <td className="px-4 py-3 text-muted-foreground">{job.org.name}</td>
                  <td className="px-4 py-3">{job._count.flags > 0 ? <Badge variant="warning">{job._count.flags}</Badge> : '—'}</td>
                  <td className="px-4 py-3">{job.status}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      {job.status === 'OPEN' && <Button size="sm" variant="outline" disabled={!!busy} onClick={() => act(job.id, 'pause')}>Pause</Button>}
                      {job.status === 'PAUSED' && <Button size="sm" variant="outline" disabled={!!busy} onClick={() => act(job.id, 'reopen')}>Reopen</Button>}
                      <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => act(job.id, 'close')}>Close</Button>
                    </div>
                  </td>
                </tr>
              ))}
              {data?.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">No open or paused jobs.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
