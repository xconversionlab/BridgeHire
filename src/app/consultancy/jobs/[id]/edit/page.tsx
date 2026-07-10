"use client"

import { use } from 'react'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/layout/page-header'
import { JobForm, jobToLpa } from '@/components/jobs/job-form'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'

interface JobResp {
  title: string; description: string; mustSkills: string[]; goodSkills: string[]
  minExpYears: number; maxExpYears: number | null; education: string | null
  jobType: string; locations: string[]; salaryDisclosed: boolean
  salaryMin: number | null; salaryMax: number | null; clientContext: string | null
  expiresAt: string | null; status: string
}

export default function EditJobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { data, isLoading } = useQuery({ queryKey: ['job-edit', id], queryFn: () => api.get<JobResp & { isOwn?: boolean }>(`/api/jobs/${id}`) })

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Edit job" description="Update the role details. Changes are live immediately." />
      {isLoading || !data ? (
        <div className="space-y-4">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      ) : (
        <JobForm
          jobId={id}
          initial={{
            title: data.title,
            description: data.description,
            mustSkills: data.mustSkills,
            goodSkills: data.goodSkills,
            minExpYears: data.minExpYears,
            maxExpYears: data.maxExpYears ?? '',
            education: data.education ?? '',
            jobType: data.jobType,
            locations: data.locations,
            salaryDisclosed: data.salaryDisclosed,
            salaryMin: jobToLpa(data.salaryMin),
            salaryMax: jobToLpa(data.salaryMax),
            clientContext: data.clientContext ?? '',
            expiresAt: data.expiresAt ? data.expiresAt.slice(0, 10) : '',
          }}
        />
      )}
    </div>
  )
}
