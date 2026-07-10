"use client"

import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Logo } from '@/components/brand/logo'
import { ProfileForm } from '@/components/jobs/profile-form'
import { StageTrack } from '@/components/brand/stage-track'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import { toLpa } from '@/components/jobs/profile-form'

interface ProfileResp {
  fullName?: string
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
  user: { fullName: string | null }
}

export default function OnboardingPage() {
  const router = useRouter()
  const { data, isLoading } = useQuery({ queryKey: ['my-profile'], queryFn: () => api.get<ProfileResp>('/api/me/profile') })

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-white">
        <div className="container flex h-16 items-center justify-between">
          <Logo />
          <button onClick={() => router.push('/seeker')} className="text-sm font-medium text-muted-foreground hover:text-foreground">Skip for now</button>
        </div>
      </header>
      <div className="container max-w-2xl py-10">
        <div className="mb-8 text-center">
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink">Let’s build your profile</h1>
          <p className="mt-2 text-muted-foreground">The more complete your profile, the better your matches — and the faster consultancies can shortlist you.</p>
          <div className="mx-auto mt-6 max-w-sm">
            <StageTrack status="NEW" size="sm" />
          </div>
        </div>
        {isLoading || !data ? (
          <div className="space-y-4">
            <Skeleton className="h-40 rounded-xl" />
            <Skeleton className="h-32 rounded-xl" />
          </div>
        ) : (
          <ProfileForm
            submitLabel="Save & continue"
            onSaved={() => router.push('/seeker')}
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
    </div>
  )
}
