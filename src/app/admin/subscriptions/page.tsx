'use client'

import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { api, ApiClientError } from '@/lib/api'

interface Plan {
  tier: 'FREE' | 'GROWTH' | 'ENTERPRISE'
  name: string
  jobLimit: number | null
  seatLimit: number | null
  highlights: string[]
}

export default function SubscriptionsPage() {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['admin-plans'],
    queryFn: () => api.get<{ billingEnabled: false; plans: Plan[] }>('/api/admin/subscriptions'),
  })
  const [plans, setPlans] = useState<Plan[] | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (data?.plans) setPlans(data.plans)
  }, [data])

  async function save() {
    if (!plans) return
    setSaving(true)
    try {
      await api.put('/api/admin/subscriptions', { plans })
      toast.success('Plans saved. Billing stays off.')
      qc.invalidateQueries({ queryKey: ['admin-plans'] })
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not save plans')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Subscription plans" description="Configure what each plan includes. Nothing is charged, and limits are not enforced." />
      {isLoading || !plans ? <Skeleton className="h-64 rounded-xl" /> : (
        <div className="space-y-4">
          {plans.map((plan, index) => (
            <Card key={plan.tier}>
              <CardHeader>
                <CardTitle className="text-base">{plan.tier}</CardTitle>
                <CardDescription>Shown to consultancies as information only.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-3">
                <Input aria-label={`${plan.tier} plan name`} value={plan.name} onChange={(e) => setPlans(plans.map((p, i) => i === index ? { ...p, name: e.target.value } : p))} />
                <Input
                  aria-label={`${plan.tier} open job limit`}
                  type="number"
                  placeholder="Job limit"
                  value={plan.jobLimit ?? ''}
                  onChange={(e) => setPlans(plans.map((p, i) => i === index ? { ...p, jobLimit: e.target.value === '' ? null : Number(e.target.value) } : p))}
                />
                <Input
                  aria-label={`${plan.tier} team seat limit`}
                  type="number"
                  placeholder="Seat limit"
                  value={plan.seatLimit ?? ''}
                  onChange={(e) => setPlans(plans.map((p, i) => i === index ? { ...p, seatLimit: e.target.value === '' ? null : Number(e.target.value) } : p))}
                />
              </CardContent>
            </Card>
          ))}
          <Button onClick={save} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save plans'}</Button>
        </div>
      )}
    </div>
  )
}
