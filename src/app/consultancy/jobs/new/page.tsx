"use client"

import { PageHeader } from '@/components/layout/page-header'
import { JobForm } from '@/components/jobs/job-form'
import { RequireVerified } from '@/components/layout/verification-banner'

export default function NewJobPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Post a job" description="Reach verified-marketplace candidates and manage them in your pipeline." />
      <RequireVerified>
        <JobForm />
      </RequireVerified>
    </div>
  )
}
