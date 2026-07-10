"use client"

import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/layout/page-header'
import { ProfileForm, toLpa } from '@/components/jobs/profile-form'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import { Card, CardContent } from '@/components/ui/card'
import { Sparkles } from 'lucide-react'
import { api } from '@/lib/api'

interface ProfileResp {
  headline: string | null
  summary: string | null
  skills: string[]
  experienceYears: number
  currentLocation: string | null
  preferredLocations: string[]
  expectedCtcMin: number | null
  expectedCtcMax: number | null
  currentCtc: number | null
  noticePeriodDays: number | null
  resumeFileName: string | null
  completenessScore: number
  tips: string[]
  user: { fullName: string | null }
}

export default function ProfilePage() {
  const { data, isLoading, refetch } = useQuery({ queryKey: ['my-profile'], queryFn: () => api.get<ProfileResp>('/api/me/profile') })

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Your profile" description="Keep this current — it’s what consultancies see when you apply." />

      {data && data.completenessScore < 100 && (
        <Card className="mb-6 border-primary/20 bg-accent/30">
          <CardContent className="p-5">
            <div className="mb-2 flex items-center justify-between">
              <p className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="h-4 w-4 text-primary" /> Profile strength</p>
              <span className="text-sm font-bold text-primary">{data.completenessScore}%</span>
            </div>
            <Progress value={data.completenessScore} />
            {data.tips.length > 0 && (
              <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
                {data.tips.map((t, i) => <li key={i}>• {t}</li>)}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {isLoading || !data ? (
        <div className="space-y-4">
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
      ) : (
        <ProfileForm
          onSaved={() => refetch()}
          initial={{
            fullName: data.user.fullName ?? '',
            headline: data.headline ?? '',
            summary: data.summary ?? '',
            skills: data.skills,
            experienceYears: data.experienceYears || '',
            currentLocation: data.currentLocation ?? '',
            preferredLocations: data.preferredLocations,
            expectedCtcMin: toLpa(data.expectedCtcMin),
            expectedCtcMax: toLpa(data.expectedCtcMax),
            currentCtc: toLpa(data.currentCtc),
            noticePeriodDays: data.noticePeriodDays ?? '',
            resumeFileName: data.resumeFileName,
          }}
        />
      )}
    </div>
  )
}
