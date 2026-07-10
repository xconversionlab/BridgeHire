'use client'

import { use, useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, LayoutGrid, List, Users2, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { KanbanBoard, PipelineList, type PipelineCandidate } from '@/components/pipeline/kanban-board'
import { CandidateDrawer } from '@/components/pipeline/candidate-drawer'
import { api } from '@/lib/api'

interface JobPipeline {
  job: { id: string; title: string; status: string }
  candidates: PipelineCandidate[]
}

export default function JobPipelinePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const [view, setView] = useState<'board' | 'list'>('board')
  const [openId, setOpenId] = useState<string | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['job-pipeline', id],
    queryFn: () => api.get<JobPipeline>(`/api/jobs/${id}/applications`),
  })

  return (
    <div>
      <Button asChild variant="ghost" size="sm" className="mb-4"><Link href="/consultancy/jobs"><ArrowLeft className="h-4 w-4" /> Jobs</Link></Button>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{data?.job.title ?? 'Pipeline'}</h1>
            {data?.job && (
              <Link href={`/jobs/${data.job.id}`} target="_blank" className="text-muted-foreground hover:text-primary">
                <ExternalLink className="h-4 w-4" />
              </Link>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{data?.candidates.length ?? 0} candidates · drag cards to move stages</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border p-0.5">
            <button onClick={() => setView('board')} className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${view === 'board' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>
              <LayoutGrid className="h-4 w-4" /> Board
            </button>
            <button onClick={() => setView('list')} className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${view === 'list' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>
              <List className="h-4 w-4" /> List
            </button>
          </div>
          <Button asChild variant="outline" size="sm"><Link href={`/consultancy/jobs/${id}/edit`}>Edit job</Link></Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-96 w-72 shrink-0 rounded-xl" />)}
        </div>
      ) : !data || data.candidates.length === 0 ? (
        <EmptyState icon={Users2} title="No candidates yet" description="When seekers apply to this role, they’ll appear here ready to move through your pipeline." action={<Button asChild variant="outline"><Link href={`/jobs/${id}`} target="_blank">View public posting</Link></Button>} />
      ) : view === 'board' ? (
        <KanbanBoard candidates={data.candidates} onOpenCandidate={setOpenId} />
      ) : (
        <PipelineList candidates={data.candidates} onOpenCandidate={setOpenId} />
      )}

      <CandidateDrawer applicationId={openId} open={!!openId} onClose={() => setOpenId(null)} />
    </div>
  )
}
