'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line,
  PieChart, Pie, Cell, Legend,
} from 'recharts'
import { Download, TrendingUp, Clock, PieChart as PieIcon, Users2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { VerificationBanner } from '@/components/layout/verification-banner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { api } from '@/lib/api'
import { STATUS_META, PIPELINE_STAGES } from '@/lib/constants'

interface Analytics {
  funnel: { stage: string; label: string; count: number }[]
  velocity: { stage: string; label: string; avgDays: number }[]
  trend: { date: string; applications: number; placements: number }[]
  rejections: { reason: string; label: string; count: number }[]
  recruiters: { id: string; name: string; moves: number; placements: number }[]
  totals: { applications: number; placements: number; avgTimeToPlace: number | null; conversionRate: number | null; rateHiddenReason?: string | null }
}

const REJECT_COLORS = ['#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#06b6d4', '#8b5cf6', '#ec4899', '#64748b']

export default function AnalyticsPage() {
  const [days, setDays] = useState('30')

  const { data, isLoading } = useQuery({
    queryKey: ['analytics', days],
    queryFn: () => api.get<Analytics>(`/api/analytics?days=${days}`),
  })

  return (
    <div>
      <PageHeader
        title="Analytics"
        description="How your hiring funnel is performing."
        action={
          <div className="flex items-center gap-2">
            <Select value={days} onValueChange={setDays}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="7">Last 7 days</SelectItem>
                <SelectItem value="30">Last 30 days</SelectItem>
                <SelectItem value="90">Last 90 days</SelectItem>
                <SelectItem value="365">Last year</SelectItem>
              </SelectContent>
            </Select>
            <Button asChild variant="outline"><a href="/api/export" download><Download className="h-4 w-4" /> Export CSV</a></Button>
          </div>
        }
      />
      <VerificationBanner />

      {isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
          <Skeleton className="h-80 rounded-xl" />
        </div>
      ) : !data || data.totals.applications === 0 ? (
        <EmptyState icon={TrendingUp} title="Not enough data yet" description="Once you start receiving and moving applications, your analytics will appear here." />
      ) : (
        <div className="space-y-6">
          {/* Totals */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard label="Applications" value={data.totals.applications} icon={Users2} />
            <MetricCard label="Placements" value={data.totals.placements} icon={TrendingUp} tone="success" />
            <MetricCard label="Conversion" value={data.totals.conversionRate == null ? '—' : `${data.totals.conversionRate}%`} icon={PieIcon} tone="primary" hint={data.totals.rateHiddenReason ?? undefined} />
            <MetricCard label="Avg. time to place" value={data.totals.avgTimeToPlace != null ? `${data.totals.avgTimeToPlace}d` : '—'} icon={Clock} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Funnel */}
            <Card>
              <CardHeader><CardTitle className="text-base">Conversion funnel</CardTitle></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={data.funnel} layout="vertical" margin={{ left: 20, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#eef2f7" />
                    <XAxis type="number" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                    <YAxis type="category" dataKey="label" tick={{ fontSize: 11 }} width={90} stroke="#94a3b8" />
                    <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13 }} />
                    <Bar dataKey="count" fill="hsl(224 72% 46%)" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Velocity */}
            <Card>
              <CardHeader><CardTitle className="text-base">Avg. days in each stage</CardTitle></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={data.velocity} margin={{ left: 0, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f7" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} stroke="#94a3b8" interval={0} angle={-20} textAnchor="end" height={50} />
                    <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" />
                    <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13 }} formatter={(v) => [`${v} days`, 'Avg']} />
                    <Bar dataKey="avgDays" fill="hsl(160 84% 34%)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Trend */}
            <Card>
              <CardHeader><CardTitle className="text-base">Applications & placements over time</CardTitle></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={data.trend} margin={{ left: 0, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="#94a3b8" />
                    <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" allowDecimals={false} />
                    <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13 }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Line type="monotone" dataKey="applications" name="Applications" stroke="hsl(224 72% 46%)" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="placements" name="Placements" stroke="hsl(160 84% 34%)" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Rejection breakdown */}
            <Card>
              <CardHeader><CardTitle className="text-base">Rejection reasons</CardTitle></CardHeader>
              <CardContent>
                {data.rejections.length === 0 ? (
                  <p className="py-16 text-center text-sm text-muted-foreground">No rejections in this period.</p>
                ) : (
                  <ResponsiveContainer width="100%" height={280}>
                    <PieChart>
                      <Pie data={data.rejections} dataKey="count" nameKey="label" cx="50%" cy="50%" outerRadius={90} innerRadius={50} paddingAngle={2}>
                        {data.rejections.map((_, i) => <Cell key={i} fill={REJECT_COLORS[i % REJECT_COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13 }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Recruiter activity */}
          {data.recruiters.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-base">Team activity</CardTitle></CardHeader>
              <CardContent>
                <div className="overflow-hidden rounded-lg border">
                  <table className="w-full text-sm">
                    <thead className="border-b bg-muted/40 text-left text-xs font-medium text-muted-foreground">
                      <tr><th className="px-4 py-2.5">Recruiter</th><th className="px-4 py-2.5">Stage moves</th><th className="px-4 py-2.5">Placements</th></tr>
                    </thead>
                    <tbody className="divide-y">
                      {data.recruiters.map((r) => (
                        <tr key={r.id}>
                          <td className="px-4 py-3 font-medium text-foreground">{r.name}</td>
                          <td className="px-4 py-3 text-muted-foreground">{r.moves}</td>
                          <td className="px-4 py-3 text-emerald-600">{r.placements}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}

function MetricCard({ label, value, icon: Icon, tone = 'default', hint }: { label: string; value: string | number; icon: React.ComponentType<{ className?: string }>; tone?: 'default' | 'primary' | 'success'; hint?: string }) {
  const toneCls = { default: 'text-foreground', primary: 'text-primary', success: 'text-emerald-600' }[tone]
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <Icon className={`h-4 w-4 ${toneCls}`} />
        </div>
        <p className={`mt-2 font-display text-3xl font-bold tabular-nums ${toneCls}`}>{value}</p>
        {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  )
}
