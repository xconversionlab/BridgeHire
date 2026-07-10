'use client'

import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { LayoutGrid, List, Users2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { VerificationBanner } from '@/components/layout/verification-banner'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { KanbanBoard, PipelineList, type PipelineCandidate } from '@/components/pipeline/kanban-board'
import { CandidateDrawer } from '@/components/pipeline/candidate-drawer'
import { api } from '@/lib/api'

interface GlobalPipeline {
  candidates: PipelineCandidate[]
  jobs: { id: string; title: string }[]
}

export default function GlobalPipelinePage() {
  const [view, setView] = useState<'board' | 'list'>('board')
  const [jobFilter, setJobFilter] = useState('all')
  const [openId, setOpenId] = useState<string | null>(null)

  const { data, isLoading } = useQuery({ queryKey: ['pipeline'], queryFn: () => api.get<GlobalPipeline>('/api/pipeline') })

  const filtered = useMemo(() => {
    if (!data) return []
    return jobFilter === 'all' ? data.candidates : data.candidates.filter((c) => c.job?.id === jobFilter)
  }, [data, jobFilter])

  return (
    <div>
      <PageHeader title="My candidates" description="Everyone in your pipeline, across every open role." />
      <VerificationBanner />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Select value={jobFilter} onValueChange={setJobFilter}>
          <SelectTrigger className="w-full sm:w-64"><SelectValue placeholder="All roles" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All roles</SelectItem>
            {data?.jobs.map((j) => <SelectItem key={j.id} value={j.id}>{j.title}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="flex rounded-lg border p-0.5">
          <button onClick={() => setView('board')} className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${view === 'board' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>
            <LayoutGrid className="h-4 w-4" /> Board
          </button>
          <button onClick={() => setView('list')} className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${view === 'list' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>
            <List className="h-4 w-4" /> List
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-96 w-72 shrink-0 rounded-xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={Users2} title="No candidates in pipeline" description="Candidates appear here as seekers apply to your open roles." />
      ) : view === 'board' ? (
        <KanbanBoard candidates={filtered} onOpenCandidate={setOpenId} showJob={jobFilter === 'all'} />
      ) : (
        <PipelineList candidates={filtered} onOpenCandidate={setOpenId} showJob={jobFilter === 'all'} />
      )}

      <CandidateDrawer applicationId={openId} open={!!openId} onClose={() => setOpenId(null)} />
    </div>
  )
}
